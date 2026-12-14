// Aviso de fim do descanso: bipe (Web Audio) + vibração (Android; o Safari do iPhone não vibra).
// O iOS só libera áudio depois de um toque: chame unlockAudio() no handler do botão ✓.

let ctx: AudioContext | null = null

export function unlockAudio(): void {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    ctx = null
  }
}

export function alertaFimDescanso(): void {
  navigator.vibrate?.([200, 100, 200])
  if (!ctx) return
  const now = ctx.currentTime
  for (const [i, freq] of [880, 880, 1320].entries()) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, now + i * 0.25)
    gain.gain.exponentialRampToValueAtTime(0.4, now + i * 0.25 + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.25 + 0.2)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now + i * 0.25)
    osc.stop(now + i * 0.25 + 0.22)
  }
}

/** Lê número digitado em pt-BR ("32,5" ou "32.5"). */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

/** Formata número para campo de texto em pt-BR. */
export function fmtNum(n: number | null | undefined): string {
  return n == null ? '' : n.toLocaleString('pt-BR', { maximumFractionDigits: 2, useGrouping: false })
}
