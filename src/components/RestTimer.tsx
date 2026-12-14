import { useEffect, useRef, useState } from 'react'
import { alertaFimDescanso } from '../lib/alerta'

/** Timer de descanso fixo acima da navegação. `endsAt` em ms (Date.now()). */
export default function RestTimer({
  endsAt,
  label,
  onAdd,
  onClose,
}: {
  endsAt: number
  label: string
  onAdd: (seg: number) => void
  onClose: () => void
}) {
  const [now, setNow] = useState(() => Date.now())
  const alerted = useRef<number | null>(null)

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [])

  const restante = Math.max(0, Math.ceil((endsAt - now) / 1000))
  const acabou = restante === 0

  useEffect(() => {
    if (acabou && alerted.current !== endsAt) {
      alerted.current = endsAt
      alertaFimDescanso()
    }
  }, [acabou, endsAt])

  const mm = Math.floor(restante / 60)
  const ss = String(restante % 60).padStart(2, '0')

  return (
    <div
      role="timer"
      aria-live="polite"
      className={`fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-md items-center gap-3 border-t px-4 py-3 ${
        acabou
          ? 'border-emerald-500 bg-emerald-600 text-white'
          : 'border-neutral-200 bg-white/95 backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/95'
      }`}
    >
      <div className="flex-1">
        <div className={`text-xs ${acabou ? 'text-emerald-50' : 'text-neutral-500'}`}>
          {acabou ? 'Descanso acabou: próxima série!' : `Descanso · ${label}`}
        </div>
        <div className="text-3xl font-bold tabular-nums">
          {mm}:{ss}
        </div>
      </div>
      {!acabou && (
        <button
          type="button"
          onClick={() => onAdd(15)}
          className="h-12 rounded-xl bg-neutral-100 px-4 font-semibold active:bg-neutral-200 dark:bg-neutral-800 dark:active:bg-neutral-700"
        >
          +15 s
        </button>
      )}
      <button
        type="button"
        onClick={onClose}
        className={`h-12 rounded-xl px-4 font-semibold ${
          acabou ? 'bg-white/20 active:bg-white/30' : 'bg-neutral-100 active:bg-neutral-200 dark:bg-neutral-800'
        }`}
      >
        {acabou ? 'Fechar' : 'Pular'}
      </button>
    </div>
  )
}
