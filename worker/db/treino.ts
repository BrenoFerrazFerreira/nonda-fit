// Queries da sessão de treino (D1). Todas filtram por usuario_id; sem N+1 (batch + agregação em SQL).
import type { Phase } from '../../shared/rules/plan'

export const DELOAD_PHASES = ['deload', 'transicao'] as const

export interface PlanContext {
  fuso: string | null
  plano_id: number
  data_inicio: string
}

/** Plano ativo do usuário (com o fuso das configurações). */
export async function getPlanContext(db: D1Database, userId: number): Promise<PlanContext | null> {
  return db
    .prepare(
      `SELECT cfg.fuso, p.id AS plano_id, p.data_inicio
         FROM planos p LEFT JOIN configuracoes_usuario cfg ON cfg.usuario_id = p.usuario_id
        WHERE p.usuario_id = ? AND p.ativo = 1
        ORDER BY p.id DESC LIMIT 1`,
    )
    .bind(userId)
    .first<PlanContext>()
}

export function phasesQuery(db: D1Database, planoId: number) {
  return db
    .prepare(
      `SELECT tipo, bloco, semana_inicio, semana_fim, kcal, proteina_g, gordura_g, carbo_g, series_modo,
              rir_alvo, cardio_sessoes_min, cardio_sessoes_max, cardio_minutos, meta_passos, observacao
         FROM fases WHERE plano_id = ? ORDER BY semana_inicio`,
    )
    .bind(planoId)
}

export interface TemplateRow {
  id: number
  codigo: string
  nome: string
  foco: string | null
  opcional: number
  exercicios: number
  series_total: number
}

/** Templates do plano com nº de exercícios e total de séries (para series_planejadas). */
export function templatesQuery(db: D1Database, planoId: number) {
  return db
    .prepare(
      `SELECT t.id, t.codigo, t.nome, t.foco, t.opcional,
              COUNT(it.id) AS exercicios, COALESCE(SUM(it.series), 0) AS series_total
         FROM templates_treino t LEFT JOIN itens_template it ON it.template_id = t.id
        WHERE t.plano_id = ?
        GROUP BY t.id ORDER BY t.id`,
    )
    .bind(planoId)
}

export interface SessaoHojeRow {
  id: number
  template_id: number | null
  fim: string | null
  concluida: number
}

/**
 * Escolhe a sessão do dia a mostrar: a aberta (para continuar), senão a concluída, senão a mais recente.
 * `rows` vem de sessionsOfDayQuery (mais recente primeiro).
 */
export function pickSessionOfDay(rows: SessaoHojeRow[], templateId?: number): SessaoHojeRow | null {
  const list = templateId == null ? rows : rows.filter((r) => r.template_id === templateId)
  return list.find((r) => r.fim == null) ?? list.find((r) => r.concluida === 1) ?? list[0] ?? null
}

/** Sessões de um dia do usuário (mais recente primeiro). */
export function sessionsOfDayQuery(db: D1Database, userId: number, data: string) {
  return db
    .prepare('SELECT id, template_id, fim, concluida FROM sessoes_treino WHERE usuario_id = ? AND data = ? ORDER BY id DESC')
    .bind(userId, data)
}

// ===== Sessão =====

export interface SessionRow {
  id: number
  usuario_id: number
  template_id: number | null
  data: string
  semana_plano: number | null
  fase_tipo: Phase['tipo'] | null
  inicio: string | null
  fim: string | null
  series_planejadas: number | null
  concluida: number
  template_nome: string | null
  template_foco: string | null
  series_modo: Phase['series_modo'] | null
  rir_alvo: string | null
}

/** Sessão do usuário com template e a fase da semana em que foi criada. */
export async function getSession(db: D1Database, userId: number, id: number): Promise<SessionRow | null> {
  return db
    .prepare(
      `SELECT s.id, s.usuario_id, s.template_id, s.data, s.semana_plano, s.fase_tipo, s.inicio, s.fim,
              s.series_planejadas, s.concluida, t.nome AS template_nome, t.foco AS template_foco,
              f.series_modo, f.rir_alvo
         FROM sessoes_treino s
         LEFT JOIN templates_treino t ON t.id = s.template_id
         LEFT JOIN fases f ON f.plano_id = t.plano_id AND s.semana_plano BETWEEN f.semana_inicio AND f.semana_fim
        WHERE s.id = ? AND s.usuario_id = ?`,
    )
    .bind(id, userId)
    .first<SessionRow>()
}

export interface ItemRow {
  item_id: number
  ordem: number
  series: number
  reps_min: number
  reps_max: number
  descanso_seg: number
  por_lado: number
  observacao: string | null
  orig_id: number
  orig_nome: string
  alternativas: string | null
  exercicio_id: number
  nome: string
  tipo: 'composto' | 'isolador'
  membro: 'superior' | 'inferior' | 'core'
  equipamento: string | null
  dica: string | null
}

/** Itens do template com o exercício efetivo (trocado nesta sessão ou o original). */
export function itemsQuery(db: D1Database, sessionId: number, templateId: number) {
  return db
    .prepare(
      `SELECT it.id AS item_id, it.ordem, it.series, it.reps_min, it.reps_max, it.descanso_seg, it.por_lado, it.observacao,
              o.id AS orig_id, o.nome AS orig_nome, o.alternativas,
              e.id AS exercicio_id, e.nome, e.tipo, e.membro, e.equipamento, e.dica
         FROM itens_template it
         JOIN exercicios o ON o.id = it.exercicio_id
         LEFT JOIN trocas_sessao ts ON ts.sessao_id = ? AND ts.item_template_id = it.id
         JOIN exercicios e ON e.id = COALESCE(ts.exercicio_id, it.exercicio_id)
        WHERE it.template_id = ?
        ORDER BY it.ordem`,
    )
    .bind(sessionId, templateId)
}

export interface SetRow {
  id: number
  exercicio_id: number
  numero: number
  carga_kg: number
  reps: number
  rir: number | null
  pr: number
}

export function setsQuery(db: D1Database, sessionId: number) {
  return db
    .prepare(
      `SELECT id, exercicio_id, numero, carga_kg, reps, rir, pr
         FROM series_registradas WHERE sessao_id = ? AND aquecimento = 0 ORDER BY exercicio_id, numero`,
    )
    .bind(sessionId)
}

export interface HistoryRow {
  exercicio_id: number
  sessao_id: number
  data: string
  rk: number
  numero: number
  carga_kg: number
  reps: number
}

/**
 * Últimas 3 sessões NÃO-deload de cada exercício (séries de trabalho), numa única query.
 * Deload não serve de referência para progressão nem para pré-preenchimento.
 */
export function historyQuery(db: D1Database, userId: number, excludeSessionId: number, exerciseIds: number[]) {
  const ph = exerciseIds.map(() => '?').join(', ')
  return db
    .prepare(
      `WITH h AS (
         SELECT sr.exercicio_id, st.id AS sessao_id, st.data, sr.numero, sr.carga_kg, sr.reps,
                DENSE_RANK() OVER (PARTITION BY sr.exercicio_id ORDER BY st.data DESC, st.id DESC) AS rk
           FROM series_registradas sr JOIN sessoes_treino st ON st.id = sr.sessao_id
          WHERE st.usuario_id = ? AND st.id <> ? AND sr.aquecimento = 0
            AND COALESCE(st.fase_tipo, '') NOT IN ('deload', 'transicao')
            AND sr.exercicio_id IN (${ph})
       )
       SELECT exercicio_id, sessao_id, data, rk, numero, carga_kg, reps FROM h WHERE rk <= 3
        ORDER BY exercicio_id, rk, numero`,
    )
    .bind(userId, excludeSessionId, ...exerciseIds)
}

export function exerciseNamesQuery(db: D1Database, ids: number[]) {
  const ph = ids.map(() => '?').join(', ')
  return db.prepare(`SELECT id, nome FROM exercicios WHERE id IN (${ph}) ORDER BY nome`).bind(...ids)
}

export interface BaselineRow {
  exercicio_id: number
  n: number
  max_carga: number | null
  max_1rm: number | null
}

/**
 * Melhores marcas anteriores por exercício (todas as sessões passadas, inclusive deload):
 * maior carga com reps ≥ reps_min do item e maior 1RM de Epley.
 */
export function baselineQuery(
  db: D1Database,
  userId: number,
  sessionId: number,
  minReps: { exercicio_id: number; reps_min: number }[],
) {
  const values = minReps.map(() => '(?, ?)').join(', ')
  return db
    .prepare(
      `WITH m(exercicio_id, reps_min) AS (VALUES ${values})
       SELECT m.exercicio_id,
              COUNT(sr.id) AS n,
              MAX(CASE WHEN sr.reps >= m.reps_min THEN sr.carga_kg END) AS max_carga,
              MAX(sr.carga_kg * (1 + sr.reps / 30.0)) AS max_1rm
         FROM m
         LEFT JOIN series_registradas sr ON sr.exercicio_id = m.exercicio_id AND sr.aquecimento = 0
              AND sr.sessao_id IN (SELECT id FROM sessoes_treino WHERE usuario_id = ? AND id <> ?)
        GROUP BY m.exercicio_id`,
    )
    .bind(...minReps.flatMap((m) => [m.exercicio_id, m.reps_min]), userId, sessionId)
}
