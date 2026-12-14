// Cliente tipado da API (rotas sob /api/*). A sessão vai no cookie HttpOnly; nada de token no JS.
import type { Hoje, Me, SessaoAtiva } from '../../shared/types'

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

let onUnauthorized: (() => void) | null = null

/** Chamado quando uma rota autenticada responde 401 (sessão expirou ou foi encerrada). */
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  })
  const data = (await res.json().catch(() => ({}))) as { error?: string }
  if (!res.ok) {
    if (res.status === 401 && path !== '/auth/login') onUnauthorized?.()
    throw new ApiError(res.status, data.error ?? `Erro ${res.status}`)
  }
  return data as T
}

export const api = {
  me: () => request<Me>('GET', '/me'),
  hoje: () => request<Hoje>('GET', '/hoje'),
  login: (email: string, senha: string) => request<{ ok: true }>('POST', '/auth/login', { email, senha }),
  logout: () => request<{ ok: true }>('POST', '/auth/logout'),
  trocarSenha: (senha_atual: string, nova_senha: string) =>
    request<{ ok: true }>('POST', '/auth/trocar-senha', { senha_atual, nova_senha }),
  sessoes: () => request<SessaoAtiva[]>('GET', '/auth/sessoes'),
  encerrarSessao: (id: number) => request<{ ok: true }>('DELETE', `/auth/sessoes/${id}`),
}
