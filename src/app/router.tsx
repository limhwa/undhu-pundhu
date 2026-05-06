import { createBrowserRouter, Navigate } from 'react-router-dom'
import { ProtectedRoute } from '@/components/auth/protected-route'
import { AppLayout } from '@/components/layout/app-layout'
import { AuthPage } from '@/routes/auth-page'
import { DashboardPage } from '@/routes/dashboard-page'
import { LogPage } from '@/routes/log-page'
import { ReflectionsPage } from '@/routes/reflections-page'
import { SettingsPage } from '@/routes/settings-page'

export const router = createBrowserRouter([
  {
    path: '/auth',
    element: <AuthPage />,
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: <LogPage />,
      },
      {
        path: 'log',
        element: <Navigate to="/" replace />,
      },
      {
        path: 'dashboard',
        element: <DashboardPage />,
      },
      {
        path: 'reflections',
        element: <ReflectionsPage />,
      },
      {
        path: 'settings',
        element: <SettingsPage />,
      },
    ],
  },
])
