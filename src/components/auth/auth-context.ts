import type { AuthError, Session, User } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'

export type Credentials = {
  email: string
  password: string
}

export type AuthContextValue = {
  session: Session | null
  user: User | null
  isLoading: boolean
  signIn: (credentials: Credentials) => Promise<{ error: AuthError | null }>
  signUp: (credentials: Credentials) => Promise<{ error: AuthError | null }>
  signOut: () => Promise<{ error: AuthError | null }>
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }

  return context
}
