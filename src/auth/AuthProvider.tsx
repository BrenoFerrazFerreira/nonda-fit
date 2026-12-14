import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { ApiError, api, setUnauthorizedHandler } from '../lib/api'
import { AuthContext, useAuth, type AuthState } from './context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null })

  const loadMe = useCallback(async () => {
    try {
      setState({ status: 'authed', user: await api.me() })
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setState({ status: 'anon', user: null })
      else throw e
    }
  }, [])

  useEffect(() => {
    let alive = true
    setUnauthorizedHandler(() => setState({ status: 'anon', user: null }))
    api
      .me()
      .then((user) => alive && setState({ status: 'authed', user }))
      .catch(() => alive && setState({ status: 'anon', user: null }))
    return () => {
      alive = false
      setUnauthorizedHandler(null)
    }
  }, [])

  const login = useCallback(
    async (email: string, senha: string) => {
      await api.login(email, senha)
      await loadMe()
    },
    [loadMe],
  )

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } finally {
      setState({ status: 'anon', user: null })
    }
  }, [])

  const value = useMemo(() => ({ state, login, logout }), [state, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/** Rotas privadas: espera carregar a sessão e manda para /login sem ela. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { state } = useAuth()
  const location = useLocation()
  if (state.status === 'loading') return <FullScreenMessage>Carregando…</FullScreenMessage>
  if (state.status === 'anon') return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

export function FullScreenMessage({ children }: { children: ReactNode }) {
  return <div className="flex min-h-dvh items-center justify-center p-6 text-neutral-500">{children}</div>
}
