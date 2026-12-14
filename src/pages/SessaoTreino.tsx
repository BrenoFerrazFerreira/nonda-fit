import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { formatKg } from '../../shared/rules/progression'
import type { ExercicioSessao, ResumoSessao, SerieFeita, SessaoTreino as Sessao } from '../../shared/types'
import RestTimer from '../components/RestTimer'
import SerieRow, { type Draft, type RowStatus } from '../components/SerieRow'
import TrocaExercicio from '../components/TrocaExercicio'
import { fmtNum, parseNum, unlockAudio } from '../lib/alerta'
import { ApiError, api } from '../lib/api'

const key = (exercicioId: number, numero: number) => `${exercicioId}:${numero}`

function rowCount(ex: ExercicioSessao): number {
  return Math.max(ex.series, ...ex.feitas.map((f) => f.numero))
}

function initialDraft(ex: ExercicioSessao, numero: number): Draft {
  const feita = ex.feitas.find((f) => f.numero === numero)
  if (feita) return { carga: fmtNum(feita.carga_kg), reps: String(feita.reps), rir: feita.rir == null ? '' : String(feita.rir) }
  const p = ex.prefill[numero - 1] ?? null
  if (p) return { carga: fmtNum(p.carga_kg), reps: String(p.reps), rir: '' }
  return { carga: fmtNum(ex.sugestao.carga_kg), reps: String(ex.reps_min), rir: '' }
}

/** Fim do descanso (ms). Fora do componente: chamado só em handlers de clique. */
const restEndsAt = (seg: number) => Date.now() + seg * 1000

const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : 'Sem conexão. Tente de novo.')

export default function SessaoTreino() {
  const { id } = useParams()
  const sessaoId = Number(id)
  const navigate = useNavigate()

  const [sessao, setSessao] = useState<Sessao | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [status, setStatus] = useState<Record<string, RowStatus>>({})
  const [timer, setTimer] = useState<{ endsAt: number; label: string } | null>(null)
  const [troca, setTroca] = useState<{ ex: ExercicioSessao; erro: string | null; salvando: boolean } | null>(null)
  const [confirmar, setConfirmar] = useState<'finalizar' | 'descartar' | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [resumo, setResumo] = useState<ResumoSessao | null>(null)
  const [dicaAberta, setDicaAberta] = useState<Record<number, boolean>>({})

  function applySession(s: Sessao) {
    setSessao(s)
    setDrafts((prev) => {
      const next = { ...prev }
      for (const ex of s.exercicios) {
        for (let n = 1; n <= rowCount(ex); n++) {
          const k = key(ex.exercicio_id, n)
          if (!next[k]) next[k] = initialDraft(ex, n)
        }
      }
      return next
    })
  }

  useEffect(() => {
    let alive = true
    api
      .sessaoTreino(sessaoId)
      .then((s) => alive && applySession(s))
      .catch((e: unknown) => alive && setErro(errMsg(e)))
    return () => {
      alive = false
    }
  }, [sessaoId])

  function updateFeitas(exercicioId: number, fn: (f: SerieFeita[]) => SerieFeita[]) {
    setSessao((s) =>
      s && {
        ...s,
        exercicios: s.exercicios.map((ex) => (ex.exercicio_id === exercicioId ? { ...ex, feitas: fn(ex.feitas) } : ex)),
      },
    )
  }

  async function confirmarSerie(ex: ExercicioSessao, numero: number) {
    unlockAudio()
    const k = key(ex.exercicio_id, numero)
    const d = drafts[k]
    const carga = parseNum(d.carga)
    const reps = parseNum(d.reps)
    if (carga == null || reps == null) return
    const nova = !ex.feitas.some((f) => f.numero === numero)
    setStatus((st) => ({ ...st, [k]: 'salvando' }))
    // Primeira vez no exercício: leva carga/reps para a próxima série ainda vazia.
    const kNext = key(ex.exercicio_id, numero + 1)
    if (nova && drafts[kNext] && drafts[kNext].carga === '') {
      setDrafts((prev) => ({ ...prev, [kNext]: { ...prev[kNext], carga: d.carga, reps: d.reps } }))
    }
    if (nova && ex.descanso_seg > 0) setTimer({ endsAt: restEndsAt(ex.descanso_seg), label: ex.nome })
    try {
      const salva = await api.salvarSerie(sessaoId, {
        exercicio_id: ex.exercicio_id,
        numero,
        carga_kg: carga,
        reps: Math.round(reps),
        rir: d.rir === '' ? null : Number(d.rir),
      })
      updateFeitas(ex.exercicio_id, (fs) => [...fs.filter((f) => f.numero !== numero), salva].sort((a, b) => a.numero - b.numero))
      setStatus((st) => ({ ...st, [k]: 'idle' }))
    } catch (e) {
      setStatus((st) => ({ ...st, [k]: 'erro' }))
      if (e instanceof ApiError) setErro(e.message)
    }
  }

  async function desfazer(ex: ExercicioSessao, numero: number) {
    const feita = ex.feitas.find((f) => f.numero === numero)
    if (!feita) return
    const k = key(ex.exercicio_id, numero)
    setStatus((st) => ({ ...st, [k]: 'salvando' }))
    try {
      await api.apagarSerie(sessaoId, feita.id)
      updateFeitas(ex.exercicio_id, (fs) => fs.filter((f) => f.numero !== numero))
      setStatus((st) => ({ ...st, [k]: 'idle' }))
    } catch (e) {
      setStatus((st) => ({ ...st, [k]: 'erro' }))
      setErro(errMsg(e))
    }
  }

  function usarSugestao(ex: ExercicioSessao) {
    const sg = ex.sugestao
    if (sg.carga_kg == null) return
    setDrafts((prev) => {
      const next = { ...prev }
      for (let n = 1; n <= ex.series; n++) {
        if (ex.feitas.some((f) => f.numero === n)) continue
        const k = key(ex.exercicio_id, n)
        const anterior = ex.prefill[n - 1]?.reps ?? sg.reps_alvo
        const reps =
          sg.acao === 'subir_carga' ? sg.reps_alvo : sg.acao === 'mais_reps' && sg.serie_alvo === n - 1 ? sg.reps_alvo : anterior
        next[k] = { ...next[k], carga: fmtNum(sg.carga_kg), reps: String(reps) }
      }
      return next
    })
  }

  async function trocar(exercicioId: number) {
    if (!troca) return
    setTroca({ ...troca, salvando: true, erro: null })
    try {
      await api.trocarExercicio(sessaoId, troca.ex.item_id, exercicioId)
      applySession(await api.sessaoTreino(sessaoId))
      setTroca(null)
    } catch (e) {
      setTroca({ ...troca, salvando: false, erro: errMsg(e) })
    }
  }

  async function finalizar() {
    setOcupado(true)
    try {
      setResumo(await api.finalizarTreino(sessaoId))
      setTimer(null)
      setConfirmar(null)
    } catch (e) {
      setErro(errMsg(e))
    } finally {
      setOcupado(false)
    }
  }

  async function descartar() {
    setOcupado(true)
    try {
      await api.descartarTreino(sessaoId)
      navigate('/treino', { replace: true })
    } catch (e) {
      setErro(errMsg(e))
      setOcupado(false)
    }
  }

  if (resumo) return <Resumo resumo={resumo} />
  if (!sessao) return <p className="text-neutral-500">{erro ? `Não foi possível carregar: ${erro}` : 'Carregando…'}</p>

  const finalizada = sessao.fim != null
  const feitas = sessao.exercicios.reduce((n, ex) => n + ex.feitas.length, 0)

  return (
    <div className={`flex flex-col gap-4 ${timer ? 'pb-24' : ''}`}>
      <div>
        <Link to="/treino" className="text-sm text-emerald-600 dark:text-emerald-400">
          ‹ Treinos
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">{sessao.template?.nome ?? 'Treino'}</h1>
          {sessao.deload && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
              Deload
            </span>
          )}
        </div>
        <p className="text-sm text-neutral-500">
          {feitas} de {sessao.series_planejadas} séries · RIR {sessao.rir_alvo}
          {sessao.series_modo === 'fixo_2' && ' · readaptação: 2 séries por exercício'}
          {sessao.series_modo === 'metade' && ' · deload: metade das séries'}
        </p>
        {finalizada && <p className="mt-2 font-semibold text-emerald-600">Treino finalizado ✓</p>}
      </div>

      {erro && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {erro}{' '}
          <button type="button" className="underline" onClick={() => setErro(null)}>
            ok
          </button>
        </p>
      )}

      {sessao.exercicios.map((ex) => {
        const sg = ex.sugestao
        return (
          <section
            key={ex.item_id}
            className="rounded-2xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg leading-tight font-bold">{ex.nome}</h2>
                {ex.trocado_de && <p className="text-xs text-neutral-500">no lugar de {ex.trocado_de.nome}</p>}
                <p className="mt-0.5 text-sm text-neutral-500">
                  {ex.series} × {ex.reps_min}–{ex.reps_max}
                  {ex.por_lado && ' por lado'}
                  {ex.descanso_seg > 0 ? ` · descanso ${ex.descanso_seg} s` : ' · sem descanso (superset)'}
                </p>
              </div>
              {!finalizada && (ex.alternativas.length > 0 || ex.trocado_de) && (
                <button
                  type="button"
                  onClick={() => setTroca({ ex, erro: null, salvando: false })}
                  className="shrink-0 rounded-lg px-2 py-1 text-sm font-medium text-emerald-600 active:bg-neutral-100 dark:text-emerald-400 dark:active:bg-neutral-800"
                >
                  Trocar
                </button>
              )}
            </div>

            {(ex.dica || ex.observacao) && (
              <button
                type="button"
                onClick={() => setDicaAberta((d) => ({ ...d, [ex.item_id]: !d[ex.item_id] }))}
                className="mt-1 text-left text-sm text-neutral-500"
              >
                {dicaAberta[ex.item_id] ? (
                  <>
                    {ex.observacao && <span className="block font-medium">{ex.observacao}</span>}
                    {ex.dica}
                  </>
                ) : (
                  <span className="underline">ver dica</span>
                )}
              </button>
            )}

            {!finalizada && (
              <div
                className={`mt-2 rounded-xl px-3 py-2 text-sm ${
                  sg.acao === 'subir_carga'
                    ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                    : 'bg-neutral-50 text-neutral-700 dark:bg-neutral-800/60 dark:text-neutral-300'
                }`}
              >
                <p>{sg.mensagem}</p>
                {sg.carga_kg != null && (
                  <button type="button" onClick={() => usarSugestao(ex)} className="mt-1 font-semibold underline">
                    Usar sugestão ({formatKg(sg.carga_kg)})
                  </button>
                )}
                {sg.fadiga && (
                  <p className="mt-1 font-semibold text-amber-700 dark:text-amber-300">
                    ⚠️ Carga ou reps caíram 2 sessões seguidas: fadiga? Considere um deload.
                  </p>
                )}
              </div>
            )}

            <div className="mt-2 flex items-center gap-1.5 px-1 text-[11px] text-neutral-400">
              <span className="w-4" />
              <span className="w-[124px] text-center">carga (kg)</span>
              <span className="w-[124px] text-center">reps</span>
            </div>
            <ul className="flex flex-col">
              {Array.from({ length: rowCount(ex) }, (_, i) => i + 1).map((n) => {
                const k = key(ex.exercicio_id, n)
                const feita = ex.feitas.find((f) => f.numero === n)
                return (
                  <SerieRow
                    key={k}
                    numero={n}
                    draft={drafts[k] ?? initialDraft(ex, n)}
                    onDraft={(d) => setDrafts((prev) => ({ ...prev, [k]: d }))}
                    passoCarga={ex.tipo === 'composto' ? 2.5 : 1}
                    feita={!!feita}
                    pr={!!feita?.pr}
                    status={status[k] ?? 'idle'}
                    bloqueada={finalizada}
                    onConfirm={() => void confirmarSerie(ex, n)}
                    onUndo={() => void desfazer(ex, n)}
                  />
                )
              })}
            </ul>
          </section>
        )
      })}

      {!finalizada && (
        <div className="flex flex-col gap-2">
          {confirmar === 'finalizar' ? (
            <div className="rounded-2xl border border-neutral-200 p-3 dark:border-neutral-800">
              <p className="font-medium">
                Finalizar com {feitas} de {sessao.series_planejadas} séries?
              </p>
              {feitas < sessao.series_planejadas * 0.7 && (
                <p className="mt-1 text-sm text-neutral-500">Abaixo de 70% das séries o treino não conta como concluído.</p>
              )}
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => void finalizar()}
                  className="h-12 flex-1 rounded-xl bg-emerald-600 font-semibold text-white disabled:opacity-50"
                >
                  {ocupado ? 'Finalizando…' : 'Finalizar'}
                </button>
                <button type="button" onClick={() => setConfirmar(null)} className="h-12 flex-1 rounded-xl bg-neutral-100 font-semibold dark:bg-neutral-800">
                  Voltar
                </button>
              </div>
            </div>
          ) : confirmar === 'descartar' ? (
            <div className="rounded-2xl border border-red-200 p-3 dark:border-red-900">
              <p className="font-medium">Descartar este treino e as {feitas} séries registradas?</p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => void descartar()}
                  className="h-12 flex-1 rounded-xl bg-red-600 font-semibold text-white disabled:opacity-50"
                >
                  Descartar
                </button>
                <button type="button" onClick={() => setConfirmar(null)} className="h-12 flex-1 rounded-xl bg-neutral-100 font-semibold dark:bg-neutral-800">
                  Voltar
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setConfirmar('finalizar')}
                className="h-14 rounded-xl bg-emerald-600 text-lg font-semibold text-white active:bg-emerald-700"
              >
                Finalizar treino
              </button>
              <button type="button" onClick={() => setConfirmar('descartar')} className="h-10 text-sm text-neutral-500 underline">
                Descartar treino
              </button>
            </>
          )}
        </div>
      )}

      {timer && (
        <RestTimer
          endsAt={timer.endsAt}
          label={timer.label}
          onAdd={(seg) => setTimer((t) => t && { ...t, endsAt: t.endsAt + seg * 1000 })}
          onClose={() => setTimer(null)}
        />
      )}

      {troca && (
        <TrocaExercicio
          exercicio={troca.ex}
          emUso={sessao.exercicios.filter((e) => e.item_id !== troca.ex.item_id).map((e) => e.exercicio_id)}
          erro={troca.erro}
          salvando={troca.salvando}
          onPick={(exId) => void trocar(exId)}
          onClose={() => setTroca(null)}
        />
      )}
    </div>
  )
}

function Resumo({ resumo }: { resumo: ResumoSessao }) {
  const fmt = (n: number) => n.toLocaleString('pt-BR')
  return (
    <div className="flex flex-col gap-4 pt-4">
      <h1 className="text-3xl font-bold">{resumo.concluida ? 'Treino concluído 💪' : 'Treino registrado'}</h1>
      <div className="grid grid-cols-3 gap-2">
        {[
          ['Duração', `${resumo.duracao_min} min`],
          ['Volume', `${fmt(resumo.volume_kg)} kg`],
          ['Séries', `${resumo.series_feitas}/${resumo.series_planejadas}`],
        ].map(([l, v]) => (
          <div key={l} className="rounded-xl bg-neutral-50 p-3 dark:bg-neutral-800/60">
            <div className="text-xs text-neutral-500">{l}</div>
            <div className="mt-0.5 text-lg font-bold tabular-nums">{v}</div>
          </div>
        ))}
      </div>
      {!resumo.concluida && (
        <p className="text-sm text-neutral-500">Menos de 70% das séries planejadas: não conta como treino concluído.</p>
      )}
      <section className="rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800">
        <h2 className="text-sm font-semibold tracking-wide text-neutral-500 uppercase">Recordes</h2>
        {resumo.prs.length === 0 ? (
          <p className="mt-2 text-neutral-500">Nenhum PR desta vez. Constância também conta!</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {resumo.prs.map((p) => (
              <li key={p.exercicio} className="flex items-center gap-2">
                <span>🏆</span>
                <span className="font-medium">{p.exercicio}</span>
                <span className="ml-auto text-neutral-500 tabular-nums">
                  {formatKg(p.carga_kg)} × {p.reps}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Link to="/" className="flex h-12 items-center justify-center rounded-xl bg-emerald-600 font-semibold text-white">
        Voltar para Hoje
      </Link>
    </div>
  )
}
