// Queries do login (D1). Toda escrita múltipla usa DB.batch para evitar N+1.
import type { AttemptState } from '../auth'

export interface SessionUser {
  id: number
  casa_id: number
  email: string
  nome: string
  sexo: 'M' | 'F' | null
  onboarding_completo: number
}

export interface UserWithHash extends SessionUser {
  senha_hash: string | null
}

const USER_COLS = 'u.id, u.casa_id, u.email, u.nome, u.sexo, u.onboarding_completo'

export async function findUserByEmail(db: D1Database, email: string): Promise<UserWithHash | null> {
  return db
    .prepare(`SELECT ${USER_COLS}, u.senha_hash FROM usuarios u WHERE u.email = ?`)
    .bind(email)
    .first<UserWithHash>()
}

export async function findUserById(db: D1Database, id: number): Promise<UserWithHash | null> {
  return db
    .prepare(`SELECT ${USER_COLS}, u.senha_hash FROM usuarios u WHERE u.id = ?`)
    .bind(id)
    .first<UserWithHash>()
}

export async function findSessionUser(
  db: D1Database,
  tokenHash: string,
): Promise<{ user: SessionUser; sessao: { expira_em: string; ultimo_uso: string | null } } | null> {
  const row = await db
    .prepare(
      `SELECT ${USER_COLS}, s.expira_em, s.ultimo_uso
         FROM sessoes_login s JOIN usuarios u ON u.id = s.usuario_id
        WHERE s.token_hash = ?`,
    )
    .bind(tokenHash)
    .first<SessionUser & { expira_em: string; ultimo_uso: string | null }>()
  if (!row) return null
  const { expira_em, ultimo_uso, ...user } = row
  return { user, sessao: { expira_em, ultimo_uso } }
}

/** Atualiza ultimo_uso e, se renewTo vier, estende expira_em, numa única escrita. */
export async function touchSession(db: D1Database, tokenHash: string, now: string, renewTo: string | null) {
  await db
    .prepare('UPDATE sessoes_login SET ultimo_uso = ?, expira_em = COALESCE(?, expira_em) WHERE token_hash = ?')
    .bind(now, renewTo, tokenHash)
    .run()
}

export async function createSession(
  db: D1Database,
  s: { tokenHash: string; usuarioId: number; expiraEm: string; dispositivo: string; now: string },
) {
  await db
    .prepare(
      'INSERT INTO sessoes_login (token_hash, usuario_id, criado_em, expira_em, ultimo_uso, dispositivo) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .bind(s.tokenHash, s.usuarioId, s.now, s.expiraEm, s.now, s.dispositivo)
    .run()
}

export async function deleteSession(db: D1Database, tokenHash: string) {
  await db.prepare('DELETE FROM sessoes_login WHERE token_hash = ?').bind(tokenHash).run()
}

export async function listSessions(db: D1Database, usuarioId: number, now: string) {
  const { results } = await db
    .prepare(
      `SELECT rowid AS id, token_hash, dispositivo, criado_em, ultimo_uso, expira_em
         FROM sessoes_login WHERE usuario_id = ? AND expira_em > ?
        ORDER BY COALESCE(ultimo_uso, criado_em) DESC`,
    )
    .bind(usuarioId, now)
    .all<{
      id: number
      token_hash: string
      dispositivo: string | null
      criado_em: string
      ultimo_uso: string | null
      expira_em: string
    }>()
  return results
}

/** Apaga uma sessão do próprio usuário pelo id (rowid). Retorna true se apagou. */
export async function deleteSessionById(db: D1Database, usuarioId: number, id: number): Promise<boolean> {
  const r = await db
    .prepare('DELETE FROM sessoes_login WHERE rowid = ? AND usuario_id = ?')
    .bind(id, usuarioId)
    .run()
  return (r.meta.changes ?? 0) > 0
}

/** Troca a senha e derruba as outras sessões do usuário (mantém a atual). */
export async function updatePasswordKeepingSession(
  db: D1Database,
  usuarioId: number,
  senhaHash: string,
  keepTokenHash: string,
) {
  await db.batch([
    db.prepare('UPDATE usuarios SET senha_hash = ? WHERE id = ?').bind(senhaHash, usuarioId),
    db.prepare('DELETE FROM sessoes_login WHERE usuario_id = ? AND token_hash <> ?').bind(usuarioId, keepTokenHash),
  ])
}

// ===== Tentativas de login =====

export async function getAttempts(db: D1Database, keys: string[]): Promise<Map<string, AttemptState>> {
  const placeholders = keys.map(() => '?').join(', ')
  const { results } = await db
    .prepare(`SELECT chave, falhas, bloqueado_ate FROM tentativas_login WHERE chave IN (${placeholders})`)
    .bind(...keys)
    .all<{ chave: string; falhas: number; bloqueado_ate: string | null }>()
  return new Map(results.map((r) => [r.chave, { falhas: r.falhas, bloqueado_ate: r.bloqueado_ate }]))
}

export async function saveAttempts(db: D1Database, entries: [string, AttemptState][], now: string) {
  await db.batch(
    entries.map(([chave, s]) =>
      db
        .prepare(
          `INSERT INTO tentativas_login (chave, falhas, bloqueado_ate, atualizado_em) VALUES (?, ?, ?, ?)
           ON CONFLICT (chave) DO UPDATE SET falhas = excluded.falhas, bloqueado_ate = excluded.bloqueado_ate,
             atualizado_em = excluded.atualizado_em`,
        )
        .bind(chave, s.falhas, s.bloqueado_ate, now),
    ),
  )
}

export async function clearAttempts(db: D1Database, keys: string[]) {
  const placeholders = keys.map(() => '?').join(', ')
  await db.prepare(`DELETE FROM tentativas_login WHERE chave IN (${placeholders})`).bind(...keys).run()
}

/** Limpeza do cron: sessões expiradas e tentativas paradas há mais de 1 dia. */
export async function cleanupAuth(db: D1Database, now: Date) {
  const nowIso = now.toISOString()
  const dayAgo = new Date(now.getTime() - 86_400_000).toISOString()
  await db.batch([
    db.prepare('DELETE FROM sessoes_login WHERE expira_em <= ?').bind(nowIso),
    db
      .prepare('DELETE FROM tentativas_login WHERE atualizado_em < ? AND (bloqueado_ate IS NULL OR bloqueado_ate < ?)')
      .bind(dayAgo, nowIso),
  ])
}
