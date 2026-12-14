// GET /api/hoje — semana do plano, fase atual, treino do dia e metas (docs/01 §1).
import { Hono } from 'hono'
import {
  DEFAULT_TZ,
  findPhase,
  isDeload,
  isMiniCut,
  localDate,
  macroTargets,
  phaseLabel,
  planWeek,
  totalWeeks,
  weekdayOf,
  type Phase,
} from '../../shared/rules/plan'
import type { DayType, Hoje } from '../../shared/types'
import type { AppEnv } from '../auth'
import { pickSessionOfDay, sessionsOfDayQuery, type SessaoHojeRow } from '../db/treino'

export const hoje = new Hono<AppEnv>()

interface UserPlanRow {
  fuso: string | null
  ajuste_kcal: number | null
  meta_agua_ml: number | null
  meta_sono_h: number | null
  meta_passos: number | null
  plano_id: number | null
  plano_nome: string | null
  data_inicio: string | null
}

interface DayRow {
  tipo: DayType
  template_id: number | null
  codigo: string | null
  nome: string | null
  foco: string | null
  opcional: number | null
  exercicios: number
}

hoje.get('/', async (c) => {
  const db = c.env.DB
  const userId = c.get('user').id

  // 1ª ida ao banco: configurações + plano ativo.
  const up = await db
    .prepare(
      `SELECT cfg.fuso, cfg.ajuste_kcal, cfg.meta_agua_ml, cfg.meta_sono_h, cfg.meta_passos,
              p.id AS plano_id, p.nome AS plano_nome, p.data_inicio
         FROM usuarios u
         LEFT JOIN configuracoes_usuario cfg ON cfg.usuario_id = u.id
         LEFT JOIN planos p ON p.usuario_id = u.id AND p.ativo = 1
        WHERE u.id = ?
        ORDER BY p.id DESC LIMIT 1`,
    )
    .bind(userId)
    .first<UserPlanRow>()

  const tz = up?.fuso || c.env.TIMEZONE || DEFAULT_TZ
  const data = localDate(new Date(), tz)
  const diaSemana = weekdayOf(data)

  const base: Hoje = {
    data,
    dia_semana: diaSemana,
    plano: null,
    semana: 0,
    total_semanas: 0,
    situacao: 'sem_plano',
    fase: null,
    dia: null,
    metas: null,
    sessao: null,
  }
  if (!up?.plano_id || !up.data_inicio) return c.json(base)

  // 2ª ida ao banco (batch): fases do plano + dia da semana-padrão com o template.
  const [fasesRes, diaRes, sessRes] = await db.batch([
    db
      .prepare(
        `SELECT tipo, bloco, semana_inicio, semana_fim, kcal, proteina_g, gordura_g, carbo_g, series_modo,
                rir_alvo, cardio_sessoes_min, cardio_sessoes_max, cardio_minutos, meta_passos, observacao
           FROM fases WHERE plano_id = ? ORDER BY semana_inicio`,
      )
      .bind(up.plano_id),
    db
      .prepare(
        `SELECT sp.tipo, sp.template_id, t.codigo, t.nome, t.foco, t.opcional,
                (SELECT COUNT(*) FROM itens_template it WHERE it.template_id = t.id) AS exercicios
           FROM semana_padrao sp
           LEFT JOIN templates_treino t ON t.id = sp.template_id
          WHERE sp.plano_id = ? AND sp.dia_semana = ?`,
      )
      .bind(up.plano_id, diaSemana),
    sessionsOfDayQuery(db, userId, data),
  ])
  const fases = (fasesRes.results ?? []) as Phase[]
  const diaRow = ((diaRes.results ?? []) as DayRow[])[0] ?? null
  const sess = pickSessionOfDay((sessRes.results ?? []) as SessaoHojeRow[], diaRow?.template_id ?? undefined)

  const semana = planWeek(up.data_inicio, data)
  const total = totalWeeks(fases)
  const fase = findPhase(fases, semana)
  const situacao: Hoje['situacao'] = fase ? 'em_andamento' : semana < 1 ? 'antes' : 'encerrado'

  const body: Hoje = {
    ...base,
    plano: { nome: up.plano_nome ?? '', data_inicio: up.data_inicio },
    semana,
    total_semanas: total,
    situacao,
    sessao: sess
      ? { id: sess.id, template_id: sess.template_id, finalizada: sess.fim != null, concluida: sess.concluida === 1 }
      : null,
  }

  if (fase) {
    const ajuste = up.ajuste_kcal ?? 0
    body.fase = {
      tipo: fase.tipo,
      bloco: fase.bloco,
      rotulo: phaseLabel(fase),
      deload: isDeload(fase),
      minicut: isMiniCut(fase),
      rir_alvo: fase.rir_alvo,
      cardio_sessoes_min: fase.cardio_sessoes_min,
      cardio_sessoes_max: fase.cardio_sessoes_max,
      cardio_minutos: fase.cardio_minutos,
      observacao: fase.observacao,
    }
    body.metas = {
      ...macroTargets(fase, ajuste),
      ajuste_kcal: ajuste,
      passos: fase.meta_passos ?? up.meta_passos ?? 7000,
      agua_ml: up.meta_agua_ml ?? 3500,
      sono_h: up.meta_sono_h ?? 7,
    }
    if (diaRow) {
      body.dia = {
        tipo: diaRow.tipo,
        template:
          diaRow.template_id != null
            ? {
                id: diaRow.template_id,
                codigo: diaRow.codigo ?? '',
                nome: diaRow.nome ?? '',
                foco: diaRow.foco,
                opcional: diaRow.opcional === 1,
                exercicios: diaRow.exercicios,
              }
            : null,
      }
    }
  }

  return c.json(body)
})
