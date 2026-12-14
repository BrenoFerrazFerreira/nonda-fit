// Login próprio: sessões, cookie, bloqueio por força bruta, CSRF e middleware.
// As regras de decisão são funções puras (testadas em auth.test.ts); o acesso ao D1 fica em db/auth.ts.
import type { Context, MiddlewareHandler } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { findSessionUser, touchSession, type SessionUser } from './db/auth'
import { toBase64 } from './password'

export const SESSION_COOKIE = 'sessao'
export const SESSION_TTL_MS = 90 * 86_400_000 // 90 dias
export const RENEW_BELOW_MS = 30 * 86_400_000 // renova se faltar menos de 30 dias
export const TOUCH_EVERY_MS = 3_600_000 // ultimo_uso no máximo 1×/hora
export const MAX_FAILURES = 5
export const BLOCK_MS = 15 * 60_000

export type AppEnv = {
  Bindings: Env
  Variables: { user: SessionUser; tokenHash: string }
}

// ===== Tokens =====

export function newSessionToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// ===== Sessão (puro) =====

export interface SessionTimes {
  expira_em: string
  ultimo_uso: string | null
}

export interface SessionRefresh {
  expired: boolean
  /** nova data de expiração (ISO) se a sessão deve ser renovada */
  renewTo: string | null
  /** true se ultimo_uso deve ser atualizado */
  touch: boolean
}

export function sessionRefresh(s: SessionTimes, now: Date): SessionRefresh {
  const nowMs = now.getTime()
  const expMs = Date.parse(s.expira_em)
  if (!(expMs > nowMs)) return { expired: true, renewTo: null, touch: false }
  const renewTo = expMs - nowMs < RENEW_BELOW_MS ? new Date(nowMs + SESSION_TTL_MS).toISOString() : null
  const touch = s.ultimo_uso == null || nowMs - Date.parse(s.ultimo_uso) >= TOUCH_EVERY_MS
  return { expired: false, renewTo, touch: touch || renewTo != null }
}

// ===== Força bruta (puro) =====

export interface AttemptState {
  falhas: number
  bloqueado_ate: string | null
}

export const EMPTY_ATTEMPT: AttemptState = { falhas: 0, bloqueado_ate: null }

export function isBlocked(s: AttemptState | null | undefined, now: Date): boolean {
  return !!s?.bloqueado_ate && Date.parse(s.bloqueado_ate) > now.getTime()
}

/** Registra uma falha. Na 5ª falha seguida, bloqueia por 15 min e zera a contagem. */
export function registerFailure(s: AttemptState | null | undefined, now: Date): AttemptState {
  const prev = s ?? EMPTY_ATTEMPT
  // Bloqueio anterior já expirado: recomeça do zero.
  const base = prev.bloqueado_ate && !isBlocked(prev, now) ? EMPTY_ATTEMPT : prev
  const falhas = base.falhas + 1
  if (falhas >= MAX_FAILURES) {
    return { falhas: 0, bloqueado_ate: new Date(now.getTime() + BLOCK_MS).toISOString() }
  }
  return { falhas, bloqueado_ate: base.bloqueado_ate }
}

// ===== Dispositivo =====

export function deviceLabel(ua: string | null | undefined): string {
  if (!ua) return 'Desconhecido'
  const os = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Mac OS X|Macintosh/.test(ua)
            ? 'Mac'
            : /Linux/.test(ua)
              ? 'Linux'
              : 'Outro'
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /(CriOS|Chrome)\//.test(ua)
      ? 'Chrome'
      : /(FxiOS|Firefox)\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : /curl\//.test(ua)
            ? 'curl'
            : 'Navegador'
  return `${browser} · ${os}`
}

// ===== Cookie =====

export function setSessionCookie(c: Context<AppEnv>, token: string, expiresAt: string): void {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    // Em dev o Secure é omitido para funcionar via http no IP da rede local (iPhone).
    secure: c.env.ENVIRONMENT !== 'development',
    sameSite: 'Lax',
    path: '/',
    maxAge: Math.max(0, Math.floor((Date.parse(expiresAt) - Date.now()) / 1000)),
  })
}

export function clearSessionCookie(c: Context<AppEnv>): void {
  deleteCookie(c, SESSION_COOKIE, { path: '/', secure: c.env.ENVIRONMENT !== 'development' })
}

// ===== Middlewares =====

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/** CSRF: métodos que alteram dados exigem JSON e Origin igual ao do próprio site. */
export const csrf: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (UNSAFE_METHODS.has(c.req.method)) {
    const contentType = c.req.header('Content-Type') ?? ''
    const origin = c.req.header('Origin')
    if (!contentType.toLowerCase().startsWith('application/json') || origin !== new URL(c.req.url).origin) {
      return c.json({ error: 'Requisição recusada' }, 403)
    }
  }
  await next()
}

/** Exige sessão válida. Renova o cookie (deslizante) e atualiza ultimo_uso quando preciso. */
export const requireSession: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE)
  if (!token) return c.json({ error: 'Não autenticado' }, 401)

  const tokenHash = await sha256Hex(token)
  const found = await findSessionUser(c.env.DB, tokenHash)
  const now = new Date()
  const refresh = found ? sessionRefresh(found.sessao, now) : null
  if (!found || !refresh || refresh.expired) {
    clearSessionCookie(c)
    return c.json({ error: 'Não autenticado' }, 401)
  }

  if (refresh.touch) {
    await touchSession(c.env.DB, tokenHash, now.toISOString(), refresh.renewTo)
  }
  if (refresh.renewTo) setSessionCookie(c, token, refresh.renewTo)

  c.set('user', found.user)
  c.set('tokenHash', tokenHash)
  await next()
}
