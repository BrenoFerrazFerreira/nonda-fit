import { createContext, useContext } from 'react'
import type { Me } from '../../shared/types'

export type AuthState =
  | { status: 'loading'; user: null }
  | { status: 'anon'; user: null }
  | { status: 'authed'; user: Me }

export interface AuthContextValue {
  state: AuthState
  login: (email: string, senha: string) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>')
  return ctx
}
