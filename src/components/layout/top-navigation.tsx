import { BarChart3, BookOpenText, Clock3, PenLine, Settings } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { SignOutButton } from '@/components/auth/sign-out-button'
import { useAuth } from '@/components/auth/auth-context'
import { ThemeToggle } from '@/components/theme/theme-toggle'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

const navItems = [
  { to: '/', label: 'Log', icon: PenLine },
  { to: '/dashboard', label: 'Dashboard', icon: BarChart3 },
  { to: '/reflections', label: 'Reflections', icon: BookOpenText },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function TopNavigation() {
  const { user } = useAuth()

  return (
    <header className="sticky top-0 z-40 overflow-x-clip border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className="mx-auto box-border flex w-full max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Clock3 className="size-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">School Study Logger</p>
            <Badge variant="outline" className="mt-1 h-5 rounded-md font-normal">
              Asia/Singapore
            </Badge>
          </div>
        </div>

        <nav className="order-3 grid w-full min-w-0 basis-full grid-cols-2 gap-1 overflow-hidden rounded-lg border bg-card p-1 min-[480px]:grid-cols-4 sm:order-none sm:flex sm:w-auto sm:basis-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'inline-flex h-8 min-w-0 items-center justify-center gap-1 rounded-md px-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:shrink-0 sm:gap-1.5 sm:px-2.5 sm:text-sm',
                  isActive && 'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground',
                )
              }
            >
              <item.icon className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {user?.email ? <span className="hidden max-w-44 truncate text-xs text-muted-foreground lg:inline">{user.email}</span> : null}
          <ThemeToggle />
          <SignOutButton />
        </div>
      </div>
    </header>
  )
}
