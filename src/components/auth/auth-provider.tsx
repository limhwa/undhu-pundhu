import type { AuthError, Session } from '@supabase/supabase-js'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { AuthContext, type AuthContextValue } from '@/components/auth/auth-context'
import { supabase } from '@/lib/supabase'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(Boolean(supabase))

  useEffect(() => {
    if (!supabase) {
      return
    }

    let isMounted = true

    supabase.auth.getSession().then(({ data }) => {
      if (isMounted) {
        setSession(data.session)
        setIsLoading(false)
      }
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setIsLoading(false)
    })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      isLoading,
      signIn: async ({ email, password }) => {
        if (!supabase) {
          return { error: { name: 'AuthError', message: 'Supabase is not configured' } as AuthError }
        }

        const { error } = await supabase.auth.signInWithPassword({ email, password })
        return { error }
      },
      signUp: async ({ email, password }) => {
        if (!supabase) {
          return { error: { name: 'AuthError', message: 'Supabase is not configured' } as AuthError }
        }

        const { error } = await supabase.auth.signUp({ email, password })
        return { error }
      },
      signOut: async () => {
        if (!supabase) {
          return { error: null }
        }

        const { error } = await supabase.auth.signOut()
        return { error }
      },
    }),
    [isLoading, session],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
