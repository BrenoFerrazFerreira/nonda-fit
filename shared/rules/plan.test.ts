import { describe, expect, it } from 'vitest'
import {
  addDays,
  adjustedSeries,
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
} from './plan'

const INICIO = '2026-12-14' // segunda-feira, semana 1

function fase(tipo: Phase['tipo'], bloco: number | null, ini: number, fim: number, kcal = 3000): Phase {
  return {
    tipo, bloco, semana_inicio: ini, semana_fim: fim,
    kcal, proteina_g: 175, gordura_g: 80, carbo_g: 395,
    series_modo: tipo === 'deload' ? 'metade' : 'normal', rir_alvo: '1-2',
    cardio_sessoes_min: 2, cardio_sessoes_max: 3, cardio_minutos: '20-30',
    meta_passos: null, observacao: null,
  }
}

// Recorte do calendário do usuário 1 (migrations/0003).
const FASES: Phase[] = [
  fase('readaptacao', 1, 1, 2),
  fase('manutencao', 1, 3, 7),
  fase('deload', null, 8, 8),
  fase('bulking', 2, 9, 14, 3300),
  fase('minicut', 4, 23, 28, 2700),
  fase('reavaliacao', null, 51, 52, 3100),
]

describe('localDate (fuso America/Sao_Paulo)', () => {
  it('segunda às 6h em SP é segunda', () => {
    expect(localDate(new Date('2026-12-14T09:00:00Z'))).toBe('2026-12-14')
  })
  it('domingo às 23h59 em SP ainda é domingo, embora já seja segunda em UTC', () => {
    const d = localDate(new Date('2026-12-21T02:59:00Z'))
    expect(d).toBe('2026-12-20')
    expect(weekdayOf(d)).toBe(0)
  })
  it('meia-noite em SP vira o dia', () => {
    expect(localDate(new Date('2026-12-21T03:00:00Z'))).toBe('2026-12-21')
  })
})

describe('weekdayOf / addDays', () => {
  it('reconhece os dias da semana', () => {
    expect(weekdayOf('2026-12-14')).toBe(1) // segunda
    expect(weekdayOf('2026-12-19')).toBe(6) // sábado
    expect(weekdayOf('2026-12-20')).toBe(0) // domingo
  })
  it('soma dias atravessando mês e ano', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-12-14', -1)).toBe('2026-12-13')
  })
})

describe('planWeek', () => {
  it('dia de início é a semana 1', () => {
    expect(planWeek(INICIO, INICIO)).toBe(1)
  })
  it('domingo ainda é a semana 1 e a segunda seguinte é a semana 2', () => {
    expect(planWeek(INICIO, '2026-12-20')).toBe(1)
    expect(planWeek(INICIO, '2026-12-21')).toBe(2)
  })
  it('antes do início retorna ≤ 0', () => {
    expect(planWeek(INICIO, '2026-12-13')).toBe(0)
    expect(planWeek(INICIO, '2026-12-01')).toBeLessThan(1)
  })
  it('semana 52 e depois do fim', () => {
    expect(planWeek(INICIO, addDays(INICIO, 51 * 7))).toBe(52)
    expect(planWeek(INICIO, addDays(INICIO, 52 * 7))).toBe(53)
  })
})

describe('findPhase / totalWeeks', () => {
  it('acha a fase da semana', () => {
    expect(findPhase(FASES, 1)?.tipo).toBe('readaptacao')
    expect(findPhase(FASES, 7)?.tipo).toBe('manutencao')
    expect(findPhase(FASES, 9)?.tipo).toBe('bulking')
  })
  it('semana 8 é deload', () => {
    const f = findPhase(FASES, 8)!
    expect(isDeload(f)).toBe(true)
    expect(phaseLabel(f)).toBe('Deload')
  })
  it('fora do calendário retorna null', () => {
    expect(findPhase(FASES, 0)).toBeNull()
    expect(findPhase(FASES, 53)).toBeNull()
  })
  it('total de semanas é a maior semana_fim', () => {
    expect(totalWeeks(FASES)).toBe(52)
    expect(totalWeeks([])).toBe(0)
  })
})

describe('phaseLabel / isMiniCut', () => {
  it('monta o rótulo com o bloco', () => {
    expect(phaseLabel(FASES[1])).toBe('Bloco 1 · Manutenção')
    expect(phaseLabel(FASES[4])).toBe('Bloco 4 · Mini-cut')
    expect(phaseLabel(FASES[5])).toBe('Reavaliação')
  })
  it('identifica mini-cut', () => {
    expect(isMiniCut(FASES[4])).toBe(true)
    expect(isMiniCut(FASES[3])).toBe(false)
  })
})

describe('adjustedSeries', () => {
  it('normal mantém as séries do template', () => {
    expect(adjustedSeries(4, 'normal')).toBe(4)
  })
  it('readaptação faz 2 séries (ou menos, se o template tiver menos)', () => {
    expect(adjustedSeries(4, 'fixo_2')).toBe(2)
    expect(adjustedSeries(3, 'fixo_2')).toBe(2)
    expect(adjustedSeries(1, 'fixo_2')).toBe(1)
  })
  it('deload faz metade, arredondando para cima, mínimo 1', () => {
    expect(adjustedSeries(4, 'metade')).toBe(2)
    expect(adjustedSeries(3, 'metade')).toBe(2)
    expect(adjustedSeries(2, 'metade')).toBe(1)
    expect(adjustedSeries(1, 'metade')).toBe(1)
  })
})

describe('macroTargets', () => {
  const f = FASES[0]
  it('sem ajuste devolve os valores da fase', () => {
    expect(macroTargets(f, 0)).toEqual({ kcal: 3000, proteina_g: 175, gordura_g: 80, carbo_g: 395 })
  })
  it('ajuste positivo entra só no carboidrato', () => {
    expect(macroTargets(f, 200)).toEqual({ kcal: 3200, proteina_g: 175, gordura_g: 80, carbo_g: 445 })
  })
  it('ajuste negativo sai só do carboidrato', () => {
    expect(macroTargets(f, -200)).toEqual({ kcal: 2800, proteina_g: 175, gordura_g: 80, carbo_g: 345 })
  })
})
