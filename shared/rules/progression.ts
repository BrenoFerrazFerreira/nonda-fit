// Dupla progressão (docs/02 §2). Função pura: recebe o histórico já filtrado.
// O chamador NÃO deve incluir sessões de deload no histórico (elas não servem de referência).

export interface SetLog {
  carga_kg: number
  reps: number
}

/** Uma sessão em que o exercício foi feito: séries de trabalho, na ordem. */
export interface SessionLog {
  data: string
  sets: SetLog[]
}

export interface ExerciseSpec {
  tipo: 'composto' | 'isolador'
  membro: 'superior' | 'inferior' | 'core'
  reps_min: number
  reps_max: number
}

export type ProgressionAction = 'sem_historico' | 'subir_carga' | 'mais_reps' | 'manter_deload'

export interface Suggestion {
  acao: ProgressionAction
  /** carga sugerida (null sem histórico) */
  carga_kg: number | null
  /** repetições a mirar em cada série */
  reps_alvo: number
  /** no caso "mais_reps": índice (0-based) da série mais fraca, que deve ganhar +1 rep */
  serie_alvo: number | null
  mensagem: string
  /** carga ou reps caíram 2 sessões seguidas */
  fadiga: boolean
}

export const INCREMENT_UPPER_COMPOUND_KG = 2.5
export const INCREMENT_LOWER_COMPOUND_MIN_KG = 5
export const INCREMENT_LOWER_COMPOUND_PCT = 0.05
export const INCREMENT_ISOLATION_KG = 1

const roundHalf = (n: number) => Math.round(n * 2) / 2

export function formatKg(n: number): string {
  return `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg`
}

/** Incremento de carga quando todas as séries bateram reps_max. */
export function loadIncrement(spec: Pick<ExerciseSpec, 'tipo' | 'membro'>, carga: number): number {
  if (spec.tipo === 'isolador') return INCREMENT_ISOLATION_KG
  if (spec.membro === 'inferior') {
    return Math.max(INCREMENT_LOWER_COMPOUND_MIN_KG, roundHalf(carga * INCREMENT_LOWER_COMPOUND_PCT))
  }
  return INCREMENT_UPPER_COMPOUND_KG
}

const maxLoad = (s: SessionLog) => Math.max(...s.sets.map((x) => x.carga_kg))
const meanReps = (s: SessionLog) => s.sets.reduce((n, x) => n + x.reps, 0) / s.sets.length

/** A sessão mais nova caiu em relação à mais antiga? (carga máxima menor, ou mesma carga e menos reps por série) */
export function dropped(newer: SessionLog, older: SessionLog): boolean {
  const a = maxLoad(newer)
  const b = maxLoad(older)
  if (a < b) return true
  return a === b && meanReps(newer) < meanReps(older)
}

/** Fadiga: caiu 2 sessões seguidas (precisa de 3 sessões, da mais recente para a mais antiga). */
export function fatigue(history: readonly SessionLog[]): boolean {
  const [s0, s1, s2] = history.filter((s) => s.sets.length > 0)
  return !!(s0 && s1 && s2 && dropped(s0, s1) && dropped(s1, s2))
}

function describe(s: SessionLog): string {
  const loads = new Set(s.sets.map((x) => x.carga_kg))
  const reps = s.sets.map((x) => x.reps).join('/')
  if (loads.size === 1) return `${formatKg(s.sets[0].carga_kg)} · ${reps}`
  return s.sets.map((x) => `${formatKg(x.carga_kg)}×${x.reps}`).join(', ')
}

/**
 * Sugestão para a próxima sessão.
 * @param history sessões normais (sem deload), da mais recente para a mais antiga
 * @param opts.deload a sessão atual é de deload: sugere manter a carga
 * @param opts.rirAlvo RIR alvo da fase, para a mensagem de "primeira vez"
 */
export function suggestProgression(
  spec: ExerciseSpec,
  history: readonly SessionLog[],
  opts: { deload?: boolean; rirAlvo?: string } = {},
): Suggestion {
  const sessions = history.filter((s) => s.sets.length > 0)
  const last = sessions[0]

  if (!last) {
    return {
      acao: 'sem_historico',
      carga_kg: null,
      reps_alvo: spec.reps_min,
      serie_alvo: null,
      mensagem: `Primeira vez: escolha uma carga que deixe ${opts.rirAlvo ?? '1-2'} reps na reserva.`,
      fadiga: false,
    }
  }

  const top = maxLoad(last)
  const prefix = `Última vez: ${describe(last)}`

  if (opts.deload) {
    return {
      acao: 'manter_deload',
      carga_kg: top,
      reps_alvo: spec.reps_min,
      serie_alvo: null,
      mensagem: `${prefix} → deload: mantenha ${formatKg(top)} (ou até 10% menos), RIR 3.`,
      fadiga: false,
    }
  }

  const fadiga = fatigue(sessions)
  const sameLoad = last.sets.every((x) => x.carga_kg === last.sets[0].carga_kg)
  const allAtTop = last.sets.every((x) => x.reps >= spec.reps_max)

  if (sameLoad && allAtTop) {
    const nova = roundHalf(top + loadIncrement(spec, top))
    return {
      acao: 'subir_carga',
      carga_kg: nova,
      reps_alvo: spec.reps_min,
      serie_alvo: null,
      mensagem: `${prefix} → suba para ${formatKg(nova)} e mire ${spec.reps_min} reps.`,
      fadiga,
    }
  }

  // Mesma carga, +1 rep na série mais fraca.
  let weakest = 0
  last.sets.forEach((x, i) => {
    if (x.reps < last.sets[weakest].reps) weakest = i
  })
  const alvo = Math.min(spec.reps_max, last.sets[weakest].reps + 1)
  return {
    acao: 'mais_reps',
    carga_kg: top,
    reps_alvo: alvo,
    serie_alvo: weakest,
    mensagem: `${prefix} → mantenha ${formatKg(top)} e busque ${alvo} reps na ${weakest + 1}ª série.`,
    fadiga,
  }
}
