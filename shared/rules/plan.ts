// Regras de semana do plano, fase atual e metas de macros (docs/02 §4, docs/03 §2).
// Funções puras: sem acesso a banco, relógio ou fuso implícito.
import { formatInTimeZone } from 'date-fns-tz'

export const DEFAULT_TZ = 'America/Sao_Paulo'

export type PhaseType =
  | 'readaptacao'
  | 'manutencao'
  | 'bulking'
  | 'minicut'
  | 'deload'
  | 'transicao'
  | 'reavaliacao'

export type SeriesMode = 'normal' | 'fixo_2' | 'metade'

export interface Phase {
  tipo: PhaseType
  bloco: number | null
  semana_inicio: number
  semana_fim: number
  kcal: number
  proteina_g: number
  gordura_g: number
  carbo_g: number
  series_modo: SeriesMode
  rir_alvo: string
  cardio_sessoes_min: number
  cardio_sessoes_max: number
  cardio_minutos: string
  meta_passos: number | null
  observacao: string | null
}

export interface MacroTargets {
  kcal: number
  proteina_g: number
  carbo_g: number
  gordura_g: number
}

const PHASE_NAMES: Record<PhaseType, string> = {
  readaptacao: 'Readaptação',
  manutencao: 'Manutenção',
  bulking: 'Bulking',
  minicut: 'Mini-cut',
  deload: 'Deload',
  transicao: 'Deload + transição',
  reavaliacao: 'Reavaliação',
}

const DAY_MS = 86_400_000

/** Dia local ('YYYY-MM-DD') de um instante, no fuso informado. */
export function localDate(now: Date, tz: string = DEFAULT_TZ): string {
  return formatInTimeZone(now, tz, 'yyyy-MM-dd')
}

/** Converte 'YYYY-MM-DD' em número de dias desde a época (sem fuso nem horário de verão). */
function dayNumber(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS)
}

/** Dia da semana de uma data local: 0 = domingo … 6 = sábado (igual a semana_padrao.dia_semana). */
export function weekdayOf(date: string): number {
  // 01/01/1970 foi uma quinta-feira (4).
  return (((dayNumber(date) + 4) % 7) + 7) % 7
}

/** Soma dias a uma data local. */
export function addDays(date: string, days: number): string {
  return new Date((dayNumber(date) + days) * DAY_MS).toISOString().slice(0, 10)
}

/**
 * Semana do plano (1 = semana que começa em dataInicio, uma segunda-feira).
 * Antes do início retorna valores ≤ 0.
 */
export function planWeek(dataInicio: string, date: string): number {
  return Math.floor((dayNumber(date) - dayNumber(dataInicio)) / 7) + 1
}

/** Fase que contém a semana, ou null fora do calendário. */
export function findPhase<T extends Pick<Phase, 'semana_inicio' | 'semana_fim'>>(
  phases: readonly T[],
  week: number,
): T | null {
  return phases.find((p) => week >= p.semana_inicio && week <= p.semana_fim) ?? null
}

/** Última semana do plano (maior semana_fim), ou 0 sem fases. */
export function totalWeeks(phases: readonly Pick<Phase, 'semana_fim'>[]): number {
  return phases.reduce((max, p) => Math.max(max, p.semana_fim), 0)
}

export function isDeload(phase: Pick<Phase, 'tipo'>): boolean {
  return phase.tipo === 'deload' || phase.tipo === 'transicao'
}

export function isMiniCut(phase: Pick<Phase, 'tipo'>): boolean {
  return phase.tipo === 'minicut'
}

/** Ex.: "Bloco 1 · Manutenção" ou "Deload". */
export function phaseLabel(phase: Pick<Phase, 'tipo' | 'bloco'>): string {
  const name = PHASE_NAMES[phase.tipo]
  return phase.bloco != null && !isDeload(phase) ? `Bloco ${phase.bloco} · ${name}` : name
}

/**
 * Séries a fazer de um exercício conforme o modo da fase (docs/01 §2.1, docs/02 §4):
 * readaptação = 2 séries; deload = metade arredondando para cima, mínimo 1.
 */
export function adjustedSeries(series: number, mode: SeriesMode): number {
  if (mode === 'fixo_2') return Math.min(series, 2)
  if (mode === 'metade') return Math.max(1, Math.ceil(series / 2))
  return series
}

/**
 * Metas do dia = valores da fase + ajuste_kcal. O ajuste entra/sai só do carboidrato
 * (4 kcal por grama), docs/03 §2.
 */
export function macroTargets(
  phase: Pick<Phase, 'kcal' | 'proteina_g' | 'gordura_g' | 'carbo_g'>,
  ajusteKcal: number,
): MacroTargets {
  return {
    kcal: phase.kcal + ajusteKcal,
    proteina_g: phase.proteina_g,
    gordura_g: phase.gordura_g,
    carbo_g: Math.max(0, phase.carbo_g + Math.round(ajusteKcal / 4)),
  }
}
