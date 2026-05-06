import { useState, type FormEvent } from 'react'
import { UserPlus } from 'lucide-react'
import { useAuth } from '@/components/auth/auth-context'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getAuthErrorMessage } from '@/lib/app-errors'

export function SignUpForm() {
  const { signUp } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsSubmitting(true)
    setMessage(null)

    const { error } = await signUp({ email, password })
    setIsSubmitting(false)

    if (error) {
      setMessage(getAuthErrorMessage(error))
      return
    }

    setMessage('Account created. Check your inbox if email confirmation is enabled.')
  }

  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle>Sign up</CardTitle>
        <CardDescription>Create an account before saving study logs.</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="grid gap-4" onSubmit={handleSubmit}>
          <div className="grid gap-2">
            <Label htmlFor="signup-email">Email</Label>
            <Input
              id="signup-email"
              autoComplete="email"
              inputMode="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="signup-password">Password</Label>
            <Input
              id="signup-password"
              autoComplete="new-password"
              minLength={6}
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>
          {message ? (
            <p className={message.startsWith('Account') ? 'text-sm text-muted-foreground' : 'text-sm text-destructive'}>
              {message}
            </p>
          ) : null}
          <Button type="submit" disabled={isSubmitting}>
            <UserPlus className="size-4" aria-hidden="true" />
            {isSubmitting ? 'Creating account...' : 'Sign up'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
