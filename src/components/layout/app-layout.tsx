import { Outlet } from 'react-router-dom'
import { TopNavigation } from '@/components/layout/top-navigation'

export function AppLayout() {
  return (
    <div className="min-h-svh bg-background text-foreground">
      <TopNavigation />
      <main className="mx-auto box-border flex w-full max-w-6xl min-w-0 flex-col gap-6 overflow-x-hidden px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  )
}
