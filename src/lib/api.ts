// Cliente tipado da API (rotas sob /api/*).
export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`/api${path}`, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new ApiError(res.status, `Erro ${res.status} em ${path}`)
  return (await res.json()) as T
}

export type Health = { ok: boolean; environment: string }

export const api = {
  health: () => apiGet<Health>('/health'),
}
