import { lazy } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from '@/app/layouts/AppLayout'
import { RouteErrorPage } from '@/features/errors/RouteErrorPage'

const LandingPage = lazy(() =>
  import('@/features/landing/LandingPage').then((module) => ({ default: module.LandingPage })),
)
const DashboardPage = lazy(() =>
  import('@/features/dashboard/DashboardPage').then((module) => ({ default: module.DashboardPage })),
)
const CalendarPage = lazy(() =>
  import('@/features/calendar/CalendarPage').then((module) => ({ default: module.CalendarPage })),
)
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((module) => ({ default: module.SettingsPage })),
)
const NotFoundPage = lazy(() =>
  import('@/features/not-found/NotFoundPage').then((module) => ({ default: module.NotFoundPage })),
)

export const router = createBrowserRouter([
  { path: '/', element: <LandingPage />, errorElement: <RouteErrorPage /> },
  {
    element: <AppLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { path: 'dashboard', element: <DashboardPage />, errorElement: <RouteErrorPage /> },
      { path: 'applications', element: <Navigate to="/dashboard" replace /> },
      { path: 'applications/:id', element: <Navigate to="/dashboard" replace /> },
      { path: 'contacts', element: <Navigate to="/dashboard" replace /> },
      { path: 'interviews', element: <Navigate to="/dashboard" replace /> },
      { path: 'calendar', element: <CalendarPage />, errorElement: <RouteErrorPage /> },
      { path: 'settings', element: <SettingsPage />, errorElement: <RouteErrorPage /> },
      { path: 'backup', element: <Navigate to="/settings#backup" replace /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
