// Hash de senha com PBKDF2-SHA256 (crypto.subtle). Sem dependências: usado pelo Worker
// e pelo script scripts/set-password.ts (Node 22).
// Formato salvo: pbkdf2-sha256$<iteracoes>$<salt_b64>$<hash_b64>

export const PBKDF2_ITERATIONS = 100_000 // máximo aceito pelo Workers
const SALT_BYTES = 16
const HASH_BITS = 256
const PREFIX = 'pbkdf2-sha256'

export function toBase64(bytes: Uint8Array): string {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin)
}

export function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function derive(senha: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, HASH_BITS)
  return new Uint8Array(bits)
}

/** Comparação em tempo constante (não sai cedo no primeiro byte diferente). */
export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  let diff = a.length ^ b.length
  const n = Math.max(a.length, b.length)
  for (let i = 0; i < n; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0)
  return diff === 0
}

export async function hashPassword(senha: string, iterations: number = PBKDF2_ITERATIONS): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const hash = await derive(senha, salt, iterations)
  return `${PREFIX}$${iterations}$${toBase64(salt)}$${toBase64(hash)}`
}

/**
 * Verifica a senha contra o hash salvo. Usa as iterações gravadas no próprio hash,
 * então hashes antigos continuam válidos se PBKDF2_ITERATIONS mudar.
 */
export async function verifyPassword(senha: string, stored: string): Promise<boolean> {
  const parts = stored.split('$')
  if (parts.length !== 4 || parts[0] !== PREFIX) return false
  const iterations = Number(parts[1])
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > PBKDF2_ITERATIONS) return false
  let salt: Uint8Array<ArrayBuffer>, expected: Uint8Array
  try {
    salt = fromBase64(parts[2])
    expected = fromBase64(parts[3])
  } catch {
    return false
  }
  const actual = await derive(senha, salt, iterations)
  return timingSafeEqual(actual, expected)
}
