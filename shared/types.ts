// Tipos das respostas da API, usados pelo worker e pelo front.
import type { MacroTargets, PhaseType } from './rules/plan'

export interface Me {
  id: number
  nome: string
  email: string
  sexo: 'M' | 'F' | null
  casa_id: number
  onboarding_completo: boolean
}

export type DayType = 'treino' | 'cardio' | 'descanso' | 'treino_ou_esporte'

export interface HojeFase {
  tipo: PhaseType
  bloco: number | null
  rotulo: string
  deload: boolean
  minicut: boolean
  rir_alvo: string
  cardio_sessoes_min: number
  cardio_sessoes_max: number
  cardio_minutos: string
  observacao: string | null
}

export interface HojeTemplate {
  id: number
  codigo: string
  nome: string
  foco: string | null
  opcional: boolean
  exercicios: number
}

export interface HojeMetas extends MacroTargets {
  ajuste_kcal: number
  passos: number
  agua_ml: number
  sono_h: number
}

export interface Hoje {
  data: string // YYYY-MM-DD (fuso do usuário)
  dia_semana: number // 0 = domingo
  plano: { nome: string; data_inicio: string } | null
  semana: number
  total_semanas: number
  /** antes do início do plano, depois da última fase, ou dentro dele */
  situacao: 'sem_plano' | 'antes' | 'em_andamento' | 'encerrado'
  fase: HojeFase | null
  dia: { tipo: DayType; template: HojeTemplate | null } | null
  metas: HojeMetas | null
}

export interface SessaoAtiva {
  id: number
  dispositivo: string | null
  criado_em: string
  ultimo_uso: string | null
  expira_em: string
  atual: boolean
}
