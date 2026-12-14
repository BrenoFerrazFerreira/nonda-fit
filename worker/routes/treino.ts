// Rotas /api/treino/* — sessão de treino (docs/01 §2.1, docs/02 §2).
import { Hono } from 'hono'
import {
  adjustedSeries,
  DEFAULT_TZ,
  findPhase,
  isDeload,
  localDate,
  planWeek,
  weekdayOf,
  type Phase,
} from '../../shared/rules/plan'
import { findPr } from '../../shared/rules/pr'
import { suggestProgression, type SessionLog } from '../../shared/rules/progression'
import type { ExercicioSessao, ResumoSessao, SerieFeita, SessaoTreino, TemplateResumo } from '../../shared/types'
import type { AppEnv } from '../auth'
import {
  baselineQuery,
  exerciseNamesQuery,
  getPlanContext,
  getSession,
  historyQuery,
  itemsQuery,
  phasesQuery,
  pickSessionOfDay,
  sessionsOfDayQuery,
  setsQuery,
  templatesQuery,
  type BaselineRow,
  type HistoryRow,
  type ItemRow,
  type SessaoHojeRow,
  type SessionRow,
  type SetRow,
  type TemplateRow,
} from '../db/treino'

export const treino = new Hono<AppEnv>()

/** Sessões com treino planejado ≥ 70% das séries contam como concluídas (docs/04 §1). */
const CONCLUIDA_MIN_PCT = 0.7

function parseIds(json: string | null): number[] {
  if (!json) return []
  try {
    const v = JSON.parse(json) as unknown
    return Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x)) : []
  } catch {
    return []
  }
}

async function readJson(c: { req: { json: () => Promise<unknown> } }): Promise<Record<string, unknown>> {
  try {
    const body = await c.req.json()
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

// ===== GET /templates =====

treino.get('/templates', async (c) => {
  const db = c.env.DB
  const userId = c.get('user').id
  const ctx = await getPlanContext(db, userId)
  if (!ctx) return c.json([] as TemplateResumo[])

  const data = localDate(new Date(), ctx.fuso || c.env.TIMEZONE || DEFAULT_TZ)
  const [tplRes, diaRes, sessRes] = await db.batch([
    templatesQuery(db, ctx.plano_id),
    db
      .prepare('SELECT template_id FROM semana_padrao WHERE plano_id = ? AND dia_semana = ?')
      .bind(ctx.plano_id, weekdayOf(data)),
    sessionsOfDayQuery(db, userId, data),
  ])
  const hojeId = ((diaRes.results ?? []) as { template_id: number | null }[])[0]?.template_id ?? null
  const sessoes = (sessRes.results ?? []) as SessaoHojeRow[]

  const body: TemplateResumo[] = ((tplRes.results ?? []) as TemplateRow[]).map((t) => {
    const s = pickSessionOfDay(sessoes, t.id)
    return {
      id: t.id,
      codigo: t.codigo,
      nome: t.nome,
      foco: t.foco,
      opcional: t.opcional === 1,
      exercicios: t.exercicios,
      hoje: t.id === hojeId,
      sessao_hoje: s ? { id: s.id, template_id: s.template_id, finalizada: s.fim != null, concluida: s.concluida === 1 } : null,
    }
  })
  return c.json(body)
})

// ===== POST /sessoes =====

treino.post('/sessoes', async (c) => {
  const db = c.env.DB
  const userId = c.get('user').id
  const templateId = num((await readJson(c)).template_id)
  if (templateId == null) return c.json({ error: 'Escolha um treino.' }, 400)

  const ctx = await getPlanContext(db, userId)
  if (!ctx) return c.json({ error: 'Nenhum plano ativo.' }, 400)

  const now = new Date()
  const data = localDate(now, ctx.fuso || c.env.TIMEZONE || DEFAULT_TZ)
  const [tplRes, fasesRes, sessRes] = await db.batch([
    templatesQuery(db, ctx.plano_id),
    phasesQuery(db, ctx.plano_id),
    sessionsOfDayQuery(db, userId, data),
  ])
  const tpl = ((tplRes.results ?? []) as TemplateRow[]).find((t) => t.id === templateId)
  if (!tpl) return c.json({ error: 'Treino não encontrado.' }, 404)

  // Retoma a sessão aberta de hoje com este treino, se existir.
  const aberta = ((sessRes.results ?? []) as SessaoHojeRow[]).find((s) => s.template_id === templateId && s.fim == null)
  if (aberta) return c.json({ id: aberta.id })

  const semana = planWeek(ctx.data_inicio, data)
  const fase = findPhase((fasesRes.results ?? []) as Phase[], semana)
  // Séries planejadas já ajustadas pela fase: precisa dos itens (soma por item com o modo da fase).
  const { results: itens } = await db
    .prepare('SELECT series FROM itens_template WHERE template_id = ?')
    .bind(templateId)
    .all<{ series: number }>()
  const planejadas = itens.reduce((n, it) => n + adjustedSeries(it.series, fase?.series_modo ?? 'normal'), 0)

  const row = await db
    .prepare(
      `INSERT INTO sessoes_treino (usuario_id, template_id, data, semana_plano, fase_tipo, inicio, series_planejadas)
       VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    )
    .bind(userId, templateId, data, fase ? semana : null, fase?.tipo ?? null, now.toISOString(), planejadas)
    .first<{ id: number }>()
  return c.json({ id: row!.id }, 201)
})

// ===== GET /sessoes/:id =====

function groupHistory(rows: HistoryRow[]): Map<number, SessionLog[]> {
  const map = new Map<number, SessionLog[]>()
  for (const r of rows) {
    const list = map.get(r.exercicio_id) ?? []
    let s = list[r.rk - 1]
    if (!s) {
      s = { data: r.data, sets: [] }
      list[r.rk - 1] = s
    }
    s.sets.push({ carga_kg: r.carga_kg, reps: r.reps })
    map.set(r.exercicio_id, list)
  }
  return map
}

function toSerie(r: SetRow): SerieFeita {
  return { id: r.id, numero: r.numero, carga_kg: r.carga_kg, reps: r.reps, rir: r.rir, pr: r.pr === 1 }
}

async function buildSession(db: D1Database, userId: number, s: SessionRow): Promise<SessaoTreino> {
  const modo = s.series_modo ?? 'normal'
  const deload = s.fase_tipo != null && isDeload({ tipo: s.fase_tipo })
  const base: SessaoTreino = {
    id: s.id,
    data: s.data,
    template: s.template_id != null ? { id: s.template_id, nome: s.template_nome ?? '', foco: s.template_foco } : null,
    semana: s.semana_plano,
    fase_tipo: s.fase_tipo,
    deload,
    series_modo: modo,
    rir_alvo: s.rir_alvo ?? '1-2',
    inicio: s.inicio,
    fim: s.fim,
    concluida: s.concluida === 1,
    series_planejadas: s.series_planejadas ?? 0,
    exercicios: [],
  }
  if (s.template_id == null) return base

  // 1ª ida: itens + séries desta sessão.
  const [itemsRes, setsRes] = await db.batch([itemsQuery(db, s.id, s.template_id), setsQuery(db, s.id)])
  const items = (itemsRes.results ?? []) as ItemRow[]
  const sets = (setsRes.results ?? []) as SetRow[]
  if (items.length === 0) return base

  // 2ª ida: histórico dos exercícios efetivos + nomes das alternativas.
  const exerciseIds = [...new Set(items.map((i) => i.exercicio_id))]
  const altIds = [...new Set(items.flatMap((i) => parseIds(i.alternativas)))]
  const [histRes, altRes] = await db.batch([
    historyQuery(db, userId, s.id, exerciseIds),
    exerciseNamesQuery(db, altIds.length ? altIds : [0]),
  ])
  const history = groupHistory((histRes.results ?? []) as HistoryRow[])
  const altNames = new Map(((altRes.results ?? []) as { id: number; nome: string }[]).map((a) => [a.id, a.nome]))

  base.exercicios = items.map((it): ExercicioSessao => {
    const series = adjustedSeries(it.series, modo)
    const hist = (history.get(it.exercicio_id) ?? []).filter(Boolean)
    const last = hist[0]
    return {
      item_id: it.item_id,
      ordem: it.ordem,
      exercicio_id: it.exercicio_id,
      nome: it.nome,
      tipo: it.tipo,
      membro: it.membro,
      equipamento: it.equipamento,
      dica: it.dica,
      observacao: it.observacao,
      trocado_de: it.exercicio_id !== it.orig_id ? { exercicio_id: it.orig_id, nome: it.orig_nome } : null,
      series,
      series_template: it.series,
      reps_min: it.reps_min,
      reps_max: it.reps_max,
      descanso_seg: it.descanso_seg,
      por_lado: it.por_lado === 1,
      prefill: Array.from({ length: series }, (_, i) =>
        last ? (last.sets[i] ?? last.sets[last.sets.length - 1]) : null,
      ),
      sugestao: suggestProgression(
        { tipo: it.tipo, membro: it.membro, reps_min: it.reps_min, reps_max: it.reps_max },
        hist,
        { deload, rirAlvo: base.rir_alvo },
      ),
      feitas: sets.filter((x) => x.exercicio_id === it.exercicio_id).map(toSerie),
      alternativas: parseIds(it.alternativas)
        .filter((id) => altNames.has(id))
        .map((id) => ({ id, nome: altNames.get(id)! })),
    }
  })
  return base
}

treino.get('/sessoes/:id', async (c) => {
  const s = await getSession(c.env.DB, c.get('user').id, Number(c.req.param('id')))
  if (!s) return c.json({ error: 'Sessão não encontrada.' }, 404)
  return c.json(await buildSession(c.env.DB, c.get('user').id, s))
})

// ===== Séries =====

/** Exercícios válidos na sessão (efetivos após trocas) → item. */
async function effectiveExercises(db: D1Database, s: SessionRow): Promise<ItemRow[]> {
  if (s.template_id == null) return []
  const { results } = await itemsQuery(db, s.id, s.template_id).all<ItemRow>()
  return results
}

treino.put('/sessoes/:id/series', async (c) => {
  const db = c.env.DB
  const userId = c.get('user').id
  const s = await getSession(db, userId, Number(c.req.param('id')))
  if (!s) return c.json({ error: 'Sessão não encontrada.' }, 404)
  if (s.fim) return c.json({ error: 'Treino já finalizado.' }, 409)

  const body = await readJson(c)
  const exercicioId = num(body.exercicio_id)
  const numero = num(body.numero)
  const carga = num(body.carga_kg)
  const reps = num(body.reps)
  const rir = body.rir == null ? null : num(body.rir)
  if (
    exercicioId == null ||
    numero == null || !Number.isInteger(numero) || numero < 1 || numero > 20 ||
    carga == null || carga < 0 || carga > 1000 ||
    reps == null || !Number.isInteger(reps) || reps < 0 || reps > 300 ||
    (rir != null && (!Number.isInteger(rir) || rir < 0 || rir > 10))
  ) {
    return c.json({ error: 'Série inválida.' }, 400)
  }
  const items = await effectiveExercises(db, s)
  if (!items.some((i) => i.exercicio_id === exercicioId)) return c.json({ error: 'Exercício fora deste treino.' }, 400)

  const updated = await db
    .prepare(
      `UPDATE series_registradas SET carga_kg = ?, reps = ?, rir = ?
        WHERE sessao_id = ? AND exercicio_id = ? AND numero = ? AND aquecimento = 0
        RETURNING id, exercicio_id, numero, carga_kg, reps, rir, pr`,
    )
    .bind(carga, reps, rir, s.id, exercicioId, numero)
    .first<SetRow>()
  const row =
    updated ??
    (await db
      .prepare(
        `INSERT INTO series_registradas (sessao_id, exercicio_id, numero, carga_kg, reps, rir)
         VALUES (?, ?, ?, ?, ?, ?) RETURNING id, exercicio_id, numero, carga_kg, reps, rir, pr`,
      )
      .bind(s.id, exercicioId, numero, carga, reps, rir)
      .first<SetRow>())
  return c.json(toSerie(row!))
})

treino.delete('/sessoes/:id/series/:serieId', async (c) => {
  const db = c.env.DB
  const s = await getSession(db, c.get('user').id, Number(c.req.param('id')))
  if (!s) return c.json({ error: 'Sessão não encontrada.' }, 404)
  if (s.fim) return c.json({ error: 'Treino já finalizado.' }, 409)
  const r = await db
    .prepare('DELETE FROM series_registradas WHERE id = ? AND sessao_id = ?')
    .bind(Number(c.req.param('serieId')), s.id)
    .run()
  return (r.meta.changes ?? 0) > 0 ? c.json({ ok: true }) : c.json({ error: 'Série não encontrada.' }, 404)
})

// ===== Troca de exercício (só nesta sessão) =====

treino.post('/sessoes/:id/trocar', async (c) => {
  const db = c.env.DB
  const s = await getSession(db, c.get('user').id, Number(c.req.param('id')))
  if (!s) return c.json({ error: 'Sessão não encontrada.' }, 404)
  if (s.fim) return c.json({ error: 'Treino já finalizado.' }, 409)

  const body = await readJson(c)
  const itemId = num(body.item_id)
  const exercicioId = num(body.exercicio_id)
  const items = await effectiveExercises(db, s)
  const item = items.find((i) => i.item_id === itemId)
  if (!item || exercicioId == null) return c.json({ error: 'Troca inválida.' }, 400)

  const voltando = exercicioId === item.orig_id
  if (!voltando && !parseIds(item.alternativas).includes(exercicioId)) {
    return c.json({ error: 'Escolha uma alternativa do catálogo.' }, 400)
  }
  if (!voltando && items.some((i) => i.item_id !== item.item_id && i.exercicio_id === exercicioId)) {
    return c.json({ error: 'Esse exercício já está neste treino.' }, 409)
  }
  const { results: feitas } = await db
    .prepare('SELECT id FROM series_registradas WHERE sessao_id = ? AND exercicio_id = ? LIMIT 1')
    .bind(s.id, item.exercicio_id)
    .all()
  if (feitas.length > 0) return c.json({ error: 'Desfaça as séries deste exercício antes de trocar.' }, 409)

  await (voltando
    ? db.prepare('DELETE FROM trocas_sessao WHERE sessao_id = ? AND item_template_id = ?').bind(s.id, item.item_id)
    : db
        .prepare(
          `INSERT INTO trocas_sessao (sessao_id, item_template_id, exercicio_id) VALUES (?, ?, ?)
           ON CONFLICT (sessao_id, item_template_id) DO UPDATE SET exercicio_id = excluded.exercicio_id`,
        )
        .bind(s.id, item.item_id, exercicioId)
  ).run()
  return c.json({ ok: true })
})

// ===== Finalizar =====

treino.post('/sessoes/:id/finalizar', async (c) => {
  const db = c.env.DB
  const user = c.get('user')
  const s = await getSession(db, user.id, Number(c.req.param('id')))
  if (!s) return c.json({ error: 'Sessão não encontrada.' }, 404)
  if (s.fim) return c.json({ error: 'Treino já finalizado.' }, 409)

  const [items, setsAll] = await Promise.all([
    effectiveExercises(db, s),
    setsQuery(db, s.id).all<SetRow>().then((r) => r.results),
  ])
  const minReps = items.map((i) => ({ exercicio_id: i.exercicio_id, reps_min: i.reps_min }))
  const baselines = minReps.length
    ? ((await baselineQuery(db, user.id, s.id, minReps).all<BaselineRow>()).results ?? [])
    : []

  const prs: ResumoSessao['prs'] = []
  const prSetIds: number[] = []
  for (const it of items) {
    const b = baselines.find((x) => x.exercicio_id === it.exercicio_id)
    const pr = findPr(
      setsAll.filter((x) => x.exercicio_id === it.exercicio_id),
      { has_history: (b?.n ?? 0) > 0, max_carga: b?.max_carga ?? null, max_1rm: b?.max_1rm ?? null },
      it.reps_min,
    )
    if (pr) {
      prSetIds.push(pr.serie_id)
      prs.push({ exercicio: it.nome, carga_kg: pr.carga_kg, reps: pr.reps, tipo: pr.tipo })
    }
  }

  const now = new Date()
  const feitas = setsAll.length
  const planejadas = s.series_planejadas ?? 0
  const concluida = planejadas > 0 && feitas / planejadas >= CONCLUIDA_MIN_PCT
  const volume = setsAll.reduce((n, x) => n + x.carga_kg * x.reps, 0)
  const duracao = s.inicio ? Math.max(0, Math.round((now.getTime() - Date.parse(s.inicio)) / 60_000)) : 0

  const stmts: D1PreparedStatement[] = [
    db
      .prepare('UPDATE sessoes_treino SET fim = ?, series_feitas = ?, concluida = ? WHERE id = ? AND usuario_id = ?')
      .bind(now.toISOString(), feitas, concluida ? 1 : 0, s.id, user.id),
  ]
  if (prSetIds.length) {
    stmts.push(
      db
        .prepare(`UPDATE series_registradas SET pr = 1 WHERE sessao_id = ? AND id IN (${prSetIds.map(() => '?').join(', ')})`)
        .bind(s.id, ...prSetIds),
    )
  }
  if (concluida) {
    stmts.push(
      db
        .prepare('INSERT INTO eventos_feed (casa_id, usuario_id, tipo, payload) VALUES (?, ?, ?, ?)')
        .bind(
          user.casa_id,
          user.id,
          'treino_concluido',
          JSON.stringify({ sessao_id: s.id, treino: s.template_nome, volume_kg: Math.round(volume), series: feitas, prs: prs.length }),
        ),
    )
  }
  for (const pr of prs) {
    stmts.push(
      db
        .prepare('INSERT INTO eventos_feed (casa_id, usuario_id, tipo, payload) VALUES (?, ?, ?, ?)')
        .bind(user.casa_id, user.id, 'pr', JSON.stringify({ sessao_id: s.id, ...pr })),
    )
  }
  await db.batch(stmts)

  const resumo: ResumoSessao = {
    duracao_min: duracao,
    volume_kg: Math.round(volume),
    series_feitas: feitas,
    series_planejadas: planejadas,
    concluida,
    prs,
  }
  return c.json(resumo)
})

// ===== Descartar =====

treino.delete('/sessoes/:id', async (c) => {
  const db = c.env.DB
  const s = await getSession(db, c.get('user').id, Number(c.req.param('id')))
  if (!s) return c.json({ error: 'Sessão não encontrada.' }, 404)
  if (s.fim) return c.json({ error: 'Treino finalizado não pode ser descartado.' }, 409)
  await db.prepare('DELETE FROM sessoes_treino WHERE id = ? AND usuario_id = ?').bind(s.id, c.get('user').id).run()
  return c.json({ ok: true })
})
