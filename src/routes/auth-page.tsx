import { Navigate, useLocation } from 'react-router-dom'
import { Clock3 } from 'lucide-react'
import { SignInForm } from '@/components/auth/sign-in-form'
import { SignUpForm } from '@/components/auth/sign-up-form'
import { useAuth } from '@/components/auth/auth-context'
import { ThemeToggle } from '@/components/theme/theme-toggle'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { isSupabaseConfigured } from '@/lib/env'

export function AuthPage() {
  const { session, isLoading } = useAuth()
  const location = useLocation()
  const from = getRedirectPath((location.state as AuthLocationState | null)?.from?.pathname)

  if (isLoading) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background p-4">
        <Card className="w-full max-w-sm rounded-lg">
          <CardContent className="py-6 text-center text-sm text-muted-foreground">Loading authentication...</CardContent>
        </Card>
      </div>
    )
  }

  if (session) {
    return <Navigate to={from} replace />
  }

  return (
    <main className="box-border min-h-svh overflow-x-hidden bg-background px-4 py-6 text-foreground sm:px-6">
      <div className="mx-auto box-border flex w-[calc(100vw-2rem)] max-w-md flex-col gap-6 sm:w-full">
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Clock3 className="size-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold">School Study Logger</h1>
              <Badge variant="outline" className="mt-1 rounded-md font-normal">
                Asia/Singapore
              </Badge>
            </div>
          </div>
          <div className="shrink-0 pe-1">
            <ThemeToggle />
          </div>
        </div>

        {!isSupabaseConfigured ? (
          <Card className="rounded-lg border-destructive/30">
            <CardContent className="py-4 text-sm text-destructive">
              Supabase environment variables are missing. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY before signing in.
            </CardContent>
          </Card>
        ) : null}

        <Tabs defaultValue="signin" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="signin">Sign in</TabsTrigger>
            <TabsTrigger value="signup">Sign up</TabsTrigger>
          </TabsList>
          <TabsContent value="signin" className="mt-4">
            <SignInForm />
          </TabsContent>
          <TabsContent value="signup" className="mt-4">
            <SignUpForm />
          </TabsContent>
        </Tabs>
      </div>
    </main>
  )
}

type AuthLocationState = {
  from?: {
    pathname?: string
  }
}

function getRedirectPath(pathname: string | undefined) {
  return pathname && pathname !== '/auth' ? pathname : '/'
}
