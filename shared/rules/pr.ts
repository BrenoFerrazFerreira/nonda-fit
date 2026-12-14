// Recordes pessoais (docs/02 §2): maior carga com ≥ reps_min reps OU maior 1RM estimado (Epley).

/** 1RM estimado pela fórmula de Epley. */
export function epley(carga: number, reps: number): number {
  return carga * (1 + reps / 30)
}

/** Melhores marcas anteriores do exercício (séries de trabalho de sessões passadas). */
export interface PrBaseline {
  /** existe alguma série anterior deste exercício? Sem histórico não há PR (é a referência inicial). */
  has_history: boolean
  /** maior carga anterior com reps ≥ reps_min (null se nunca bateu reps_min) */
  max_carga: number | null
  /** maior 1RM estimado anterior */
  max_1rm: number | null
}

export interface PrSet {
  id: number
  carga_kg: number
  reps: number
}

export interface PrResult {
  serie_id: number
  tipo: 'carga' | '1rm' | 'ambos'
  carga_kg: number
  reps: number
  e1rm: number
}

const EPS = 1e-9

/** Retorna no máximo 1 PR por exercício por sessão: a melhor série que bateu alguma marca. */
export function findPr(sets: readonly PrSet[], baseline: PrBaseline, repsMin: number): PrResult | null {
  if (!baseline.has_history) return null
  let best: PrResult | null = null
  for (const s of sets) {
    const e1rm = epley(s.carga_kg, s.reps)
    const byLoad = s.reps >= repsMin && s.carga_kg > (baseline.max_carga ?? -Infinity) + EPS
    const by1rm = e1rm > (baseline.max_1rm ?? -Infinity) + EPS
    if (!byLoad && !by1rm) continue
    const tipo = byLoad && by1rm ? 'ambos' : byLoad ? 'carga' : '1rm'
    if (!best || e1rm > best.e1rm || (e1rm === best.e1rm && s.carga_kg > best.carga_kg)) {
      best = { serie_id: s.id, tipo, carga_kg: s.carga_kg, reps: s.reps, e1rm }
    }
  }
  return best
}
