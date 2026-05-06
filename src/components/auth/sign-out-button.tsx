import { LogOut } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/components/auth/auth-context'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

type SignOutButtonProps = {
  showLabel?: boolean
}

export function SignOutButton({ showLabel = false }: SignOutButtonProps) {
  const { signOut } = useAuth()
  const navigate = useNavigate()

  async function handleSignOut() {
    await signOut()
    navigate('/auth', { replace: true })
  }

  if (showLabel) {
    return (
      <Button type="button" variant="outline" className="shrink-0" onClick={handleSignOut}>
        <LogOut className="size-4" aria-hidden="true" />
        Sign out
      </Button>
    )
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="outline" size="icon" className="shrink-0" aria-label="Sign out" onClick={handleSignOut}>
          <LogOut className="size-4" aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>Sign out</TooltipContent>
    </Tooltip>
  )
}
