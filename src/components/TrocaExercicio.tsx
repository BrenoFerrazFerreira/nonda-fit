import type { ExercicioSessao } from '../../shared/types'

/** Folha inferior para trocar o exercício por uma alternativa do catálogo (só nesta sessão). */
export default function TrocaExercicio({
  exercicio,
  emUso,
  onPick,
  onClose,
  erro,
  salvando,
}: {
  exercicio: ExercicioSessao
  /** exercícios já usados por outros itens deste treino (não podem ser escolhidos) */
  emUso: number[]
  onPick: (exercicioId: number) => void
  onClose: () => void
  erro: string | null
  salvando: boolean
}) {
  const original = exercicio.trocado_de
  const opcoes = [
    ...(original ? [{ id: original.exercicio_id, nome: `${original.nome} (original)` }] : []),
    ...exercicio.alternativas.filter((a) => a.id !== exercicio.exercicio_id && !emUso.includes(a.id)),
  ]
  return (
    <div className="fixed inset-0 z-30 flex items-end bg-black/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Trocar exercício"
        onClick={(e) => e.stopPropagation()}
        className="mx-auto w-full max-w-md rounded-t-2xl bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] dark:bg-neutral-900"
      >
        <h2 className="text-lg font-bold">Trocar {exercicio.nome}</h2>
        <p className="mt-1 text-sm text-neutral-500">Vale só para este treino.</p>
        {opcoes.length === 0 ? (
          <p className="mt-4 text-neutral-500">Sem alternativas cadastradas para este exercício.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {opcoes.map((o) => (
              <li key={o.id}>
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => onPick(o.id)}
                  className="h-12 w-full rounded-xl bg-neutral-100 px-4 text-left font-medium active:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800 dark:active:bg-neutral-700"
                >
                  {o.nome}
                </button>
              </li>
            ))}
          </ul>
        )}
        {erro && <p className="mt-3 text-sm text-red-600">{erro}</p>}
        <button type="button" onClick={onClose} className="mt-4 h-12 w-full rounded-xl font-semibold text-neutral-500">
          Cancelar
        </button>
      </div>
    </div>
  )
}
