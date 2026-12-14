import { describe, expect, it } from 'vitest'
import { dropped, fatigue, loadIncrement, suggestProgression, type ExerciseSpec, type SessionLog } from './progression'

const supino: ExerciseSpec = { tipo: 'composto', membro: 'superior', reps_min: 6, reps_max: 10 }
const hack: ExerciseSpec = { tipo: 'composto', membro: 'inferior', reps_min: 6, reps_max: 10 }
const lateral: ExerciseSpec = { tipo: 'isolador', membro: 'superior', reps_min: 12, reps_max: 20 }

function sess(data: string, carga: number | number[], reps: number[]): SessionLog {
  return {
    data,
    sets: reps.map((r, i) => ({ carga_kg: Array.isArray(carga) ? carga[i] : carga, reps: r })),
  }
}

describe('caso 1: todas as séries em reps_max com a mesma carga → subir carga', () => {
  it('composto superior sobe 2,5 kg e volta a mirar reps_min', () => {
    const s = suggestProgression(supino, [sess('2027-01-04', 30, [10, 10, 10])])
    expect(s.acao).toBe('subir_carga')
    expect(s.carga_kg).toBe(32.5)
    expect(s.reps_alvo).toBe(6)
    expect(s.mensagem).toBe('Última vez: 30 kg · 10/10/10 → suba para 32,5 kg e mire 6 reps.')
  })

  it('composto inferior sobe 5 kg, ou 5% quando for maior', () => {
    expect(suggestProgression(hack, [sess('d', 80, [10, 10, 10])]).carga_kg).toBe(85)
    expect(suggestProgression(hack, [sess('d', 140, [10, 10, 10])]).carga_kg).toBe(147)
  })

  it('isolador sobe 1 kg', () => {
    expect(suggestProgression(lateral, [sess('d', 10, [20, 20, 21])]).carga_kg).toBe(11)
  })

  it('não sobe se as cargas foram diferentes entre as séries', () => {
    const s = suggestProgression(supino, [sess('d', [30, 30, 27.5], [10, 10, 10])])
    expect(s.acao).toBe('mais_reps')
  })
})

describe('caso 2/3: senão → mesma carga, +1 rep na série mais fraca', () => {
  it('mira +1 rep na série mais fraca', () => {
    const s = suggestProgression(supino, [sess('d', 30, [10, 9, 8])])
    expect(s.acao).toBe('mais_reps')
    expect(s.carga_kg).toBe(30)
    expect(s.serie_alvo).toBe(2)
    expect(s.reps_alvo).toBe(9)
    expect(s.mensagem).toBe('Última vez: 30 kg · 10/9/8 → mantenha 30 kg e busque 9 reps na 3ª série.')
  })

  it('primeira série mais fraca em caso de empate', () => {
    expect(suggestProgression(supino, [sess('d', 30, [7, 7, 9])]).serie_alvo).toBe(0)
  })

  it('sem histórico: sugere escolher a carga pelo RIR', () => {
    const s = suggestProgression(supino, [], { rirAlvo: '3' })
    expect(s.acao).toBe('sem_historico')
    expect(s.carga_kg).toBeNull()
    expect(s.reps_alvo).toBe(6)
    expect(s.mensagem).toContain('3 reps na reserva')
  })
})

describe('caso 4: carga ou reps caíram 2 sessões seguidas → alerta de fadiga', () => {
  it('reps caindo em duas sessões seguidas com a mesma carga', () => {
    const h = [sess('c', 30, [8, 7, 7]), sess('b', 30, [9, 8, 8]), sess('a', 30, [10, 9, 9])]
    expect(fatigue(h)).toBe(true)
    expect(suggestProgression(supino, h).fadiga).toBe(true)
  })

  it('carga caindo em duas sessões seguidas', () => {
    const h = [sess('c', 25, [10, 10, 10]), sess('b', 27.5, [10, 10, 10]), sess('a', 30, [10, 10, 10])]
    expect(fatigue(h)).toBe(true)
  })

  it('uma queda só não é fadiga', () => {
    const h = [sess('c', 30, [8, 8, 8]), sess('b', 30, [9, 9, 9]), sess('a', 30, [8, 8, 8])]
    expect(fatigue(h)).toBe(false)
  })

  it('subir carga com menos reps não conta como queda', () => {
    expect(dropped(sess('b', 32.5, [6, 6, 6]), sess('a', 30, [10, 10, 10]))).toBe(false)
  })

  it('menos de 3 sessões nunca é fadiga', () => {
    expect(fatigue([sess('b', 30, [8, 8]), sess('a', 30, [9, 9])])).toBe(false)
  })
})

describe('deload', () => {
  it('sugere manter a carga da última sessão normal, sem alerta de fadiga', () => {
    const h = [sess('c', 30, [8, 7, 7]), sess('b', 30, [9, 8, 8]), sess('a', 30, [10, 9, 9])]
    const s = suggestProgression(supino, h, { deload: true })
    expect(s.acao).toBe('manter_deload')
    expect(s.carga_kg).toBe(30)
    expect(s.fadiga).toBe(false)
    expect(s.mensagem).toContain('deload: mantenha 30 kg')
  })
})

describe('loadIncrement', () => {
  it('arredonda os 5% para 0,5 kg', () => {
    expect(loadIncrement(hack, 125)).toBe(6.5) // 6,25 → 6,5
    expect(loadIncrement(hack, 50)).toBe(5)
    expect(loadIncrement({ tipo: 'isolador', membro: 'inferior' }, 100)).toBe(1)
  })
})
