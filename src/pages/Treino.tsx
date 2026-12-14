import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import type { TemplateResumo } from '../../shared/types'
import { ApiError, api } from '../lib/api'

function BotaoTreino({ t, onStart, ocupado }: { t: TemplateResumo; onStart: () => void; ocupado: boolean }) {
  const navigate = useNavigate()
  const s = t.sessao_hoje
  if (s?.finalizada) {
    return (
      <button
        type="button"
        onClick={() => navigate(`/treino/sessao/${s.id}`)}
        className="h-11 rounded-xl bg-emerald-50 px-4 font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
      >
        {s.concluida ? 'Concluído ✓' : 'Registrado'}
      </button>
    )
  }
  return (
    <button
      type="button"
      disabled={ocupado}
      onClick={() => (s ? navigate(`/treino/sessao/${s.id}`) : onStart())}
      className="h-11 rounded-xl bg-emerald-600 px-4 font-semibold text-white active:bg-emerald-700 disabled:opacity-50"
    >
      {s ? 'Continuar' : 'Começar'}
    </button>
  )
}

export default function Treino() {
  const navigate = useNavigate()
  const [templates, setTemplates] = useState<TemplateResumo[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    api
      .templates()
      .then(setTemplates)
      .catch((e: unknown) => setErro(e instanceof ApiError ? e.message : 'Erro ao carregar'))
  }, [])

  async function comecar(id: number) {
    setOcupado(true)
    try {
      const { id: sessaoId } = await api.comecarTreino(id)
      navigate(`/treino/sessao/${sessaoId}`)
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Sem conexão. Tente de novo.')
      setOcupado(false)
    }
  }

  if (erro && !templates) return <p className="text-red-600">Não foi possível carregar: {erro}</p>
  if (!templates) return <p className="text-neutral-500">Carregando…</p>

  const hoje = templates.filter((t) => t.hoje)
  const outros = templates.filter((t) => !t.hoje)

  const item = (t: TemplateResumo, destaque: boolean) => (
    <li
      key={t.id}
      className={`flex items-center gap-3 rounded-2xl border p-4 ${
        destaque
          ? 'border-emerald-300 bg-white dark:border-emerald-800 dark:bg-neutral-900'
          : 'border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900'
      }`}
    >
      <div className="flex-1">
        <p className="text-lg font-bold">
          {t.nome}
          {t.opcional && <span className="ml-2 text-sm font-medium text-neutral-500">(opcional)</span>}
        </p>
        <p className="text-sm text-neutral-500">
          {t.foco} · {t.exercicios} exercícios
        </p>
      </div>
      <BotaoTreino t={t} ocupado={ocupado} onStart={() => void comecar(t.id)} />
    </li>
  )

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">Treino</h1>
      {erro && <p className="text-sm text-red-600">{erro}</p>}
      {hoje.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold tracking-wide text-neutral-500 uppercase">Treino de hoje</h2>
          <ul className="flex flex-col gap-2">{hoje.map((t) => item(t, true))}</ul>
        </section>
      )}
      <section>
        <h2 className="mb-2 text-sm font-semibold tracking-wide text-neutral-500 uppercase">
          {hoje.length > 0 ? 'Outros treinos do programa' : 'Treinos do programa'}
        </h2>
        <ul className="flex flex-col gap-2">{outros.map((t) => item(t, false))}</ul>
      </section>
      <p className="text-xs text-neutral-400">Calendário, editor do programa e histórico chegam na Etapa 3.</p>
    </div>
  )
}
