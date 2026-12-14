import { describe, expect, it } from 'vitest'
import { epley, findPr, type PrBaseline } from './pr'

const base: PrBaseline = { has_history: true, max_carga: 30, max_1rm: epley(30, 10) } // 40

describe('epley', () => {
  it('carga × (1 + reps/30)', () => {
    expect(epley(30, 10)).toBeCloseTo(40)
    expect(epley(100, 0)).toBe(100)
  })
})

describe('findPr', () => {
  it('sem histórico não há PR (primeira sessão é a referência)', () => {
    expect(findPr([{ id: 1, carga_kg: 50, reps: 10 }], { has_history: false, max_carga: null, max_1rm: null }, 6)).toBeNull()
  })

  it('maior carga com ≥ reps_min reps', () => {
    const pr = findPr([{ id: 1, carga_kg: 32.5, reps: 6 }], base, 6)
    expect(pr?.serie_id).toBe(1)
    expect(pr?.tipo).toBe('carga') // 32,5 × 1,2 = 39 < 40
  })

  it('carga maior com menos que reps_min não é PR de carga', () => {
    expect(findPr([{ id: 1, carga_kg: 35, reps: 3 }], base, 6)).toBeNull() // 1RM 38,5
  })

  it('maior 1RM estimado com a mesma carga', () => {
    const pr = findPr([{ id: 1, carga_kg: 30, reps: 12 }], base, 6)
    expect(pr?.tipo).toBe('1rm')
  })

  it('bate as duas marcas', () => {
    expect(findPr([{ id: 1, carga_kg: 35, reps: 8 }], base, 6)?.tipo).toBe('ambos')
  })

  it('igualar a marca não é PR', () => {
    expect(findPr([{ id: 1, carga_kg: 30, reps: 10 }], base, 6)).toBeNull()
  })

  it('só 1 PR por exercício: a série com maior 1RM', () => {
    const pr = findPr(
      [
        { id: 1, carga_kg: 32.5, reps: 8 },
        { id: 2, carga_kg: 32.5, reps: 10 },
        { id: 3, carga_kg: 32.5, reps: 7 },
      ],
      base,
      6,
    )
    expect(pr?.serie_id).toBe(2)
  })

  it('histórico sem nenhuma série ≥ reps_min: qualquer série válida é PR de carga', () => {
    const pr = findPr([{ id: 1, carga_kg: 20, reps: 6 }], { has_history: true, max_carga: null, max_1rm: 100 }, 6)
    expect(pr?.tipo).toBe('carga')
  })
})
