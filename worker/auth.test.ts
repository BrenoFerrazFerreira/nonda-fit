import { describe, expect, it } from 'vitest'
import {
  BLOCK_MS,
  deviceLabel,
  isBlocked,
  newSessionToken,
  registerFailure,
  sessionRefresh,
  sha256Hex,
  SESSION_TTL_MS,
  type AttemptState,
} from './auth'
import { hashPassword, PBKDF2_ITERATIONS, verifyPassword } from './password'

const DAY = 86_400_000
const NOW = new Date('2027-01-10T12:00:00.000Z')
const at = (ms: number) => new Date(NOW.getTime() + ms)
const iso = (ms: number) => at(ms).toISOString()

describe('hash e verificação de senha', () => {
  it('gera o formato pbkdf2-sha256$100000$salt$hash', async () => {
    const h = await hashPassword('senha-forte-123')
    const parts = h.split('$')
    expect(parts[0]).toBe('pbkdf2-sha256')
    expect(Number(parts[1])).toBe(PBKDF2_ITERATIONS)
    expect(atob(parts[2])).toHaveLength(16)
    expect(atob(parts[3])).toHaveLength(32)
  })

  it('aceita a senha certa e recusa a errada', async () => {
    const h = await hashPassword('senha-forte-123')
    expect(await verifyPassword('senha-forte-123', h)).toBe(true)
    expect(await verifyPassword('senha-forte-124', h)).toBe(false)
    expect(await verifyPassword('', h)).toBe(false)
  })

  it('dois hashes da mesma senha são diferentes (salt aleatório)', async () => {
    expect(await hashPassword('mesma-senha')).not.toBe(await hashPassword('mesma-senha'))
  })

  it('hash salvo com menos iterações continua valendo', async () => {
    const h = await hashPassword('senha-antiga', 1_000)
    expect(h.startsWith('pbkdf2-sha256$1000$')).toBe(true)
    expect(await verifyPassword('senha-antiga', h)).toBe(true)
  })

  it('recusa formatos inválidos sem lançar erro', async () => {
    for (const bad of ['', 'abc', 'md5$1$a$b', 'pbkdf2-sha256$0$AAAA$AAAA', 'pbkdf2-sha256$xyz$AAAA$AAAA', 'pbkdf2-sha256$1000$!!$!!']) {
      expect(await verifyPassword('x', bad)).toBe(false)
    }
  })
})

describe('token de sessão', () => {
  it('é aleatório, base64url, e o hash é SHA-256 em hex', async () => {
    const a = newSessionToken()
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(newSessionToken()).not.toBe(a)
    expect(await sha256Hex(a)).toMatch(/^[0-9a-f]{64}$/)
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
})

describe('expiração e renovação de sessão', () => {
  it('sessão expirada (ou expirando agora) é recusada', () => {
    expect(sessionRefresh({ expira_em: iso(-1), ultimo_uso: null }, NOW).expired).toBe(true)
    expect(sessionRefresh({ expira_em: iso(0), ultimo_uso: null }, NOW).expired).toBe(true)
  })

  it('não renova quando faltam 30 dias ou mais', () => {
    const r = sessionRefresh({ expira_em: iso(60 * DAY), ultimo_uso: iso(-5 * 60_000) }, NOW)
    expect(r).toEqual({ expired: false, renewTo: null, touch: false })
    expect(sessionRefresh({ expira_em: iso(30 * DAY), ultimo_uso: iso(-1) }, NOW).renewTo).toBeNull()
  })

  it('renova para agora + 90 dias quando faltam menos de 30', () => {
    const r = sessionRefresh({ expira_em: iso(29 * DAY), ultimo_uso: iso(-60_000) }, NOW)
    expect(r.expired).toBe(false)
    expect(r.renewTo).toBe(iso(SESSION_TTL_MS))
    expect(r.touch).toBe(true) // a renovação grava junto com ultimo_uso
  })

  it('atualiza ultimo_uso no máximo 1×/hora', () => {
    const exp = iso(60 * DAY)
    expect(sessionRefresh({ expira_em: exp, ultimo_uso: null }, NOW).touch).toBe(true)
    expect(sessionRefresh({ expira_em: exp, ultimo_uso: iso(-59 * 60_000) }, NOW).touch).toBe(false)
    expect(sessionRefresh({ expira_em: exp, ultimo_uso: iso(-60 * 60_000) }, NOW).touch).toBe(true)
  })
})

describe('bloqueio por força bruta', () => {
  function fail(times: number, start: AttemptState | null = null, now = NOW): AttemptState {
    let s = start
    for (let i = 0; i < times; i++) s = registerFailure(s, now)
    return s!
  }

  it('4 falhas não bloqueiam', () => {
    const s = fail(4)
    expect(s.falhas).toBe(4)
    expect(isBlocked(s, NOW)).toBe(false)
  })

  it('a 5ª falha bloqueia por 15 minutos', () => {
    const s = fail(5)
    expect(s.bloqueado_ate).toBe(iso(BLOCK_MS))
    expect(isBlocked(s, NOW)).toBe(true)
    expect(isBlocked(s, at(BLOCK_MS - 1))).toBe(true)
    expect(isBlocked(s, at(BLOCK_MS))).toBe(false)
  })

  it('depois do bloqueio, a contagem recomeça do zero', () => {
    const blocked = fail(5)
    const after = registerFailure(blocked, at(BLOCK_MS + 1))
    expect(after).toEqual({ falhas: 1, bloqueado_ate: null })
    expect(isBlocked(fail(3, after, at(BLOCK_MS + 2)), at(BLOCK_MS + 2))).toBe(false)
  })

  it('sem registro não está bloqueado', () => {
    expect(isBlocked(null, NOW)).toBe(false)
    expect(isBlocked(undefined, NOW)).toBe(false)
  })
})

describe('deviceLabel', () => {
  it('resume o user-agent', () => {
    expect(
      deviceLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'),
    ).toBe('Safari · iPhone')
    expect(
      deviceLabel('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'),
    ).toBe('Chrome · Windows')
    expect(deviceLabel(null)).toBe('Desconhecido')
  })
})
