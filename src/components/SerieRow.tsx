import { fmtNum, parseNum } from '../lib/alerta'

export interface Draft {
  carga: string
  reps: string
  rir: string
}

export type RowStatus = 'idle' | 'salvando' | 'erro'

function Stepper({
  value,
  onChange,
  step,
  label,
  inputMode,
  disabled,
}: {
  value: string
  onChange: (v: string) => void
  step: number
  label: string
  inputMode: 'decimal' | 'numeric'
  disabled?: boolean
}) {
  const bump = (d: number) => {
    const n = parseNum(value) ?? 0
    onChange(fmtNum(Math.max(0, Math.round((n + d) * 100) / 100)))
  }
  const btn =
    'h-11 w-8 shrink-0 rounded-lg bg-neutral-100 text-lg font-bold active:bg-neutral-200 disabled:opacity-40 dark:bg-neutral-800 dark:active:bg-neutral-700'
  return (
    <div className="flex items-center gap-0.5">
      <button type="button" className={btn} onClick={() => bump(-step)} disabled={disabled} aria-label={`Menos ${label}`}>
        −
      </button>
      <input
        aria-label={label}
        inputMode={inputMode}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9.,]/g, ''))}
        onFocus={(e) => e.target.select()}
        className="h-11 w-11 min-w-0 rounded-lg border border-neutral-300 bg-white text-center text-lg font-semibold tabular-nums outline-none focus:border-emerald-500 disabled:bg-transparent dark:border-neutral-700 dark:bg-neutral-950"
      />
      <button type="button" className={btn} onClick={() => bump(step)} disabled={disabled} aria-label={`Mais ${label}`}>
        +
      </button>
    </div>
  )
}

/** Uma série: carga e reps pré-preenchidas, RIR opcional e ✓ para registrar com 1 toque. */
export default function SerieRow({
  numero,
  draft,
  onDraft,
  passoCarga,
  feita,
  pr,
  status,
  bloqueada,
  onConfirm,
  onUndo,
}: {
  numero: number
  draft: Draft
  onDraft: (d: Draft) => void
  passoCarga: number
  feita: boolean
  pr: boolean
  status: RowStatus
  bloqueada: boolean
  onConfirm: () => void
  onUndo: () => void
}) {
  const valido = parseNum(draft.carga) != null && (parseNum(draft.reps) ?? 0) > 0
  return (
    <li
      className={`flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-xl px-1 py-2 ${
        feita ? 'bg-emerald-50 dark:bg-emerald-950/40' : ''
      }`}
    >
      <span className="w-4 text-center text-sm font-semibold text-neutral-500">{numero}</span>
      <Stepper
        label={`carga da série ${numero} (kg)`}
        value={draft.carga}
        onChange={(carga) => onDraft({ ...draft, carga })}
        step={passoCarga}
        inputMode="decimal"
        disabled={bloqueada}
      />
      <Stepper
        label={`repetições da série ${numero}`}
        value={draft.reps}
        onChange={(reps) => onDraft({ ...draft, reps })}
        step={1}
        inputMode="numeric"
        disabled={bloqueada}
      />
      <button
        type="button"
        onClick={onConfirm}
        disabled={!valido || bloqueada || status === 'salvando'}
        aria-label={feita ? `Atualizar série ${numero}` : `Registrar série ${numero}`}
        className={`ml-auto h-11 w-11 rounded-xl text-2xl font-bold text-white disabled:opacity-40 ${
          feita ? 'bg-emerald-600 active:bg-emerald-700' : 'bg-neutral-800 active:bg-neutral-900 dark:bg-neutral-700'
        }`}
      >
        ✓
      </button>
      <div className="flex w-full items-center gap-3 pl-6 text-xs text-neutral-500">
        <label className="flex items-center gap-1">
          RIR
          <select
            value={draft.rir}
            disabled={bloqueada}
            onChange={(e) => onDraft({ ...draft, rir: e.target.value })}
            className="rounded-md border border-neutral-300 bg-transparent px-1 py-0.5 dark:border-neutral-700"
          >
            <option value="">—</option>
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        {pr && <span className="font-semibold text-amber-600">🏆 PR</span>}
        {status === 'salvando' && <span>salvando…</span>}
        {status === 'erro' && <span className="font-semibold text-red-600">não salvou: toque ✓ de novo</span>}
        {feita && !bloqueada && status !== 'salvando' && (
          <button type="button" onClick={onUndo} className="ml-auto underline">
            desfazer
          </button>
        )}
      </div>
    </li>
  )
}
