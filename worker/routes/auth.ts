// Rotas /api/auth/* e /api/me.
import { Hono } from 'hono'
import type { Me, SessaoAtiva } from '../../shared/types'
import {
  clearSessionCookie,
  deviceLabel,
  isBlocked,
  newSessionToken,
  registerFailure,
  SESSION_TTL_MS,
  setSessionCookie,
  sha256Hex,
  type AppEnv,
} from '../auth'
import {
  clearAttempts,
  createSession,
  deleteSession,
  deleteSessionById,
  findUserByEmail,
  findUserById,
  getAttempts,
  listSessions,
  saveAttempts,
  updatePasswordKeepingSession,
} from '../db/auth'
import { hashPassword, verifyPassword } from '../password'

const INVALID = 'E-mail ou senha inválidos'
const MIN_PASSWORD = 8
// Hash fictício (senha aleatória) para gastar o mesmo tempo quando o e-mail não existe.
const DUMMY_HASH =
  'pbkdf2-sha256$100000$c2VtLXVzdWFyaW8tLS0tLQ==$ZHVtbXlkdW1teWR1bW15ZHVtbXlkdW1teWR1bW15ZHU='

async function readJson(c: { req: { json: () => Promise<unknown> } }): Promise<Record<string, unknown>> {
  try {
    const body = await c.req.json()
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/** Rotas públicas (sem sessão). */
export const publicAuth = new Hono<AppEnv>()

publicAuth.post('/login', async (c) => {
  const body = await readJson(c)
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const senha = typeof body.senha === 'string' ? body.senha : ''
  if (!email || !senha) return c.json({ error: INVALID }, 401)

  const now = new Date()
  const ip = c.req.header('CF-Connecting-IP') ?? 'desconhecido'
  const keys = [`email:${email}`, `ip:${ip}`]
  const attempts = await getAttempts(c.env.DB, keys)
  if (keys.some((k) => isBlocked(attempts.get(k), now))) {
    return c.json({ error: 'Muitas tentativas. Tente de novo em alguns minutos.' }, 429)
  }

  const user = await findUserByEmail(c.env.DB, email)
  const ok = await verifyPassword(senha, user?.senha_hash ?? DUMMY_HASH)
  if (!user || !user.senha_hash || !ok) {
    await saveAttempts(
      c.env.DB,
      keys.map((k) => [k, registerFailure(attempts.get(k), now)]),
      now.toISOString(),
    )
    return c.json({ error: INVALID }, 401)
  }

  const token = newSessionToken()
  const expiraEm = new Date(now.getTime() + SESSION_TTL_MS).toISOString()
  await Promise.all([
    createSession(c.env.DB, {
      tokenHash: await sha256Hex(token),
      usuarioId: user.id,
      expiraEm,
      dispositivo: deviceLabel(c.req.header('User-Agent')),
      now: now.toISOString(),
    }),
    attempts.size > 0 ? clearAttempts(c.env.DB, keys) : Promise.resolve(),
  ])
  setSessionCookie(c, token, expiraEm)
  return c.json({ ok: true })
})

/** Rotas que exigem sessão (o middleware é aplicado em index.ts). */
export const privateAuth = new Hono<AppEnv>()

privateAuth.post('/logout', async (c) => {
  await deleteSession(c.env.DB, c.get('tokenHash'))
  clearSessionCookie(c)
  return c.json({ ok: true })
})

privateAuth.post('/trocar-senha', async (c) => {
  const body = await readJson(c)
  const atual = typeof body.senha_atual === 'string' ? body.senha_atual : ''
  const nova = typeof body.nova_senha === 'string' ? body.nova_senha : ''
  if (nova.length < MIN_PASSWORD) {
    return c.json({ error: `A nova senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.` }, 400)
  }
  const user = await findUserById(c.env.DB, c.get('user').id)
  if (!user?.senha_hash || !(await verifyPassword(atual, user.senha_hash))) {
    return c.json({ error: 'Senha atual incorreta.' }, 400)
  }
  await updatePasswordKeepingSession(c.env.DB, user.id, await hashPassword(nova), c.get('tokenHash'))
  return c.json({ ok: true })
})

privateAuth.get('/sessoes', async (c) => {
  const rows = await listSessions(c.env.DB, c.get('user').id, new Date().toISOString())
  const current = c.get('tokenHash')
  const sessoes: SessaoAtiva[] = rows.map(({ token_hash, ...s }) => ({ ...s, atual: token_hash === current }))
  return c.json(sessoes)
})

privateAuth.delete('/sessoes/:id', async (c) => {
  const id = Number(c.req.param('id'))
  if (!Number.isInteger(id)) return c.json({ error: 'Sessão inválida' }, 400)
  const ok = await deleteSessionById(c.env.DB, c.get('user').id, id)
  return ok ? c.json({ ok: true }) : c.json({ error: 'Sessão não encontrada' }, 404)
})

export const me = new Hono<AppEnv>()

me.get('/', (c) => {
  const u = c.get('user')
  const body: Me = {
    id: u.id,
    nome: u.nome,
    email: u.email,
    sexo: u.sexo,
    casa_id: u.casa_id,
    onboarding_completo: u.onboarding_completo === 1,
  }
  return c.json(body)
})
