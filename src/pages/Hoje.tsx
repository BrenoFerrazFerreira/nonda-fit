import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { useEffect, useState, type ReactNode } from 'react'
import type { Hoje as HojeData } from '../../shared/types'
import { useNavigate } from 'react-router'
import { ApiError, api } from '../lib/api'

function parseLocal(date: string): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const fmt = (n: number) => n.toLocaleString('pt-BR')

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
      <h2 className="text-sm font-semibold tracking-wide text-neutral-500 uppercase">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  )
}

function Badge({ tone, children }: { tone: 'amber' | 'sky'; children: ReactNode }) {
  const cls =
    tone === 'amber'
      ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
      : 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200'
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{children}</span>
}

function Meta({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="rounded-xl bg-neutral-50 p-3 dark:bg-neutral-800/60">
      <div className="text-xs text-neutral-500">{label}</div>
      <div className="mt-0.5 text-xl font-bold tabular-nums">
        {value}
        {unit && <span className="ml-0.5 text-sm font-medium text-neutral-500">{unit}</span>}
      </div>
    </div>
  )
}

function TreinoDoDia({ data }: { data: HojeData }) {
  const dia = data.dia
  const fase = data.fase
  if (!dia || !fase) return <p className="text-neutral-500">Nada planejado para hoje.</p>

  if (dia.tipo === 'descanso') {
    return <p className="text-2xl font-bold">Descanso 😴</p>
  }

  if (dia.tipo === 'cardio') {
    return (
      <div>
        <p className="text-2xl font-bold">Cardio</p>
        <p className="mt-1 text-neutral-500">
          {fase.cardio_minutos.replace('-', '–')} min leve (caminhada inclinada, bike ou corrida leve)
        </p>
      </div>
    )
  }

  const t = dia.template
  return (
    <div>
      {t ? (
        <>
          <p className="text-2xl font-bold">
            {t.nome}
            {t.opcional && <span className="ml-2 align-middle text-sm font-medium text-neutral-500">(opcional)</span>}
          </p>
          <p className="mt-1 text-neutral-500">
            {t.foco} · {t.exercicios} exercícios · RIR {fase.rir_alvo}
          </p>
        </>
      ) : (
        <p className="text-2xl font-bold">Treino</p>
      )}
      {dia.tipo === 'treino_ou_esporte' && (
        <p className="mt-2 text-sm text-neutral-500">Ou troque por futebol/vôlei: esporte conta como cardio.</p>
      )}
      {t && <BotaoComecar templateId={t.id} sessao={data.sessao} />}
    </div>
  )
}

function BotaoComecar({ templateId, sessao }: { templateId: number; sessao: HojeData['sessao'] }) {
  const navigate = useNavigate()
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const daqui = sessao && sessao.template_id === templateId ? sessao : null

  async function comecar() {
    if (daqui) return navigate(`/treino/sessao/${daqui.id}`)
    setOcupado(true)
    try {
      const { id } = await api.comecarTreino(templateId)
      navigate(`/treino/sessao/${id}`)
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Sem conexão. Tente de novo.')
      setOcupado(false)
    }
  }

  const label = daqui?.finalizada ? (daqui.concluida ? 'Concluído ✓ (ver)' : 'Registrado (ver)') : daqui ? 'Continuar' : 'Começar'
  return (
    <>
      <button
        type="button"
        disabled={ocupado}
        onClick={() => void comecar()}
        className={`mt-4 h-12 w-full rounded-xl text-base font-semibold disabled:opacity-50 ${
          daqui?.finalizada
            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
            : 'bg-emerald-600 text-white active:bg-emerald-700'
        }`}
      >
        {ocupado ? 'Abrindo…' : label}
      </button>
      {erro && <p className="mt-1.5 text-center text-sm text-red-600">{erro}</p>}
    </>
  )
}

export default function Hoje() {
  const [data, setData] = useState<HojeData | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    api
      .hoje()
      .then(setData)
      .catch((e: unknown) => setErro(e instanceof Error ? e.message : 'Erro ao carregar'))
  }, [])

  if (erro) return <p className="text-red-600">Não foi possível carregar: {erro}</p>
  if (!data) return <p className="text-neutral-500">Carregando…</p>

  const semCaixa = format(parseLocal(data.data), "EEEE, d 'de' MMMM", { locale: ptBR })
  const dataLonga = semCaixa.charAt(0).toUpperCase() + semCaixa.slice(1)
  const fase = data.fase

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-sm text-neutral-500">{dataLonga}</p>
        {data.situacao === 'em_andamento' && fase && (
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold">
              Semana {data.semana} de {data.total_semanas} · {fase.rotulo}
            </h1>
            {fase.deload && <Badge tone="amber">Semana de deload</Badge>}
            {fase.minicut && <Badge tone="sky">Mini-cut</Badge>}
          </div>
        )}
        {data.situacao === 'antes' && data.plano && (
          <h1 className="mt-1 text-xl font-bold">
            O plano começa em {format(parseLocal(data.plano.data_inicio), 'dd/MM')}
          </h1>
        )}
        {data.situacao === 'encerrado' && <h1 className="mt-1 text-xl font-bold">Plano encerrado 🎉</h1>}
        {data.situacao === 'sem_plano' && <h1 className="mt-1 text-xl font-bold">Nenhum plano ativo</h1>}
        {fase?.observacao && <p className="mt-1 text-sm text-neutral-500">{fase.observacao}</p>}
      </div>

      {fase && (
        <Card title="Treino de hoje">
          <TreinoDoDia data={data} />
        </Card>
      )}

      {data.metas && (
        <Card title="Metas de hoje">
          <div className="grid grid-cols-2 gap-2">
            <Meta label="Calorias" value={fmt(data.metas.kcal)} unit="kcal" />
            <Meta label="Proteína" value={fmt(data.metas.proteina_g)} unit="g" />
            <Meta label="Carboidrato" value={fmt(data.metas.carbo_g)} unit="g" />
            <Meta label="Gordura" value={fmt(data.metas.gordura_g)} unit="g" />
            <Meta label="Passos" value={fmt(data.metas.passos)} />
            <Meta label="Água" value={fmt(data.metas.agua_ml / 1000)} unit="L" />
          </div>
          {data.metas.ajuste_kcal !== 0 && (
            <p className="mt-2 text-xs text-neutral-500">
              Inclui ajuste de {data.metas.ajuste_kcal > 0 ? '+' : ''}
              {fmt(data.metas.ajuste_kcal)} kcal (no carboidrato).
            </p>
          )}
          <p className="mt-3 text-xs text-neutral-400">Valores aproximados, ajuste com um profissional.</p>
        </Card>
      )}
    </div>
  )
}
