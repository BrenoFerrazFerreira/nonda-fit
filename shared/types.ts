// Tipos das respostas da API, usados pelo worker e pelo front.
import type { MacroTargets, PhaseType, SeriesMode } from './rules/plan'
import type { Suggestion } from './rules/progression'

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
  /** sessão de treino de hoje (a mais recente), se houver */
  sessao: SessaoHoje | null
}

// ===== Treino (Etapa 2) =====

/** Sessão de treino de hoje, para o card da tela Hoje e a aba Treino. */
export interface SessaoHoje {
  id: number
  template_id: number | null
  finalizada: boolean
  concluida: boolean
}

export interface TemplateResumo {
  id: number
  codigo: string
  nome: string
  foco: string | null
  opcional: boolean
  exercicios: number
  /** é o treino planejado para hoje na semana-padrão */
  hoje: boolean
  /** sessão de hoje com este template (aberta ou finalizada) */
  sessao_hoje: SessaoHoje | null
}

export interface SerieFeita {
  id: number
  numero: number
  carga_kg: number
  reps: number
  rir: number | null
  pr: boolean
}

export interface ExercicioSessao {
  item_id: number
  ordem: number
  exercicio_id: number
  nome: string
  tipo: 'composto' | 'isolador'
  membro: 'superior' | 'inferior' | 'core'
  equipamento: string | null
  dica: string | null
  observacao: string | null
  /** exercício original do template, quando trocado só nesta sessão */
  trocado_de: { exercicio_id: number; nome: string } | null
  series: number
  series_template: number
  reps_min: number
  reps_max: number
  descanso_seg: number
  por_lado: boolean
  /** carga/reps da última sessão normal, uma entrada por série (null se nunca feito) */
  prefill: ({ carga_kg: number; reps: number } | null)[]
  sugestao: Suggestion
  feitas: SerieFeita[]
  /** alternativas do catálogo para o exercício original */
  alternativas: { id: number; nome: string }[]
}

export interface SessaoTreino {
  id: number
  data: string
  template: { id: number; nome: string; foco: string | null } | null
  semana: number | null
  fase_tipo: PhaseType | null
  deload: boolean
  series_modo: SeriesMode
  rir_alvo: string
  inicio: string | null
  fim: string | null
  concluida: boolean
  series_planejadas: number
  exercicios: ExercicioSessao[]
}

export interface ResumoSessao {
  duracao_min: number
  volume_kg: number
  series_feitas: number
  series_planejadas: number
  concluida: boolean
  prs: { exercicio: string; carga_kg: number; reps: number; tipo: 'carga' | '1rm' | 'ambos' }[]
}

export interface SessaoAtiva {
  id: number
  dispositivo: string | null
  criado_em: string
  ultimo_uso: string | null
  expira_em: string
  atual: boolean
}
