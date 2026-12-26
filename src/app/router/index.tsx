import { lazy } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from '@/app/layouts/AppLayout'

const LandingPage = lazy(() =>
  import('@/features/landing/LandingPage').then((module) => ({ default: module.LandingPage })),
)
const DashboardPage = lazy(() =>
  import('@/features/dashboard/DashboardPage').then((module) => ({ default: module.DashboardPage })),
)
const ApplicationsPage = lazy(() =>
  import('@/features/applications/ApplicationsPage').then((module) => ({
    default: module.ApplicationsPage,
  })),
)
const ApplicationDetailPage = lazy(() =>
  import('@/features/applications/ApplicationDetailPage').then((module) => ({
    default: module.ApplicationDetailPage,
  })),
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
  { path: '/', element: <LandingPage /> },
  {
    element: <AppLayout />,
    children: [
      { path: 'dashboard', element: <DashboardPage /> },
      { path: 'applications', element: <ApplicationsPage /> },
      { path: 'applications/:id', element: <ApplicationDetailPage /> },
      { path: 'contacts', element: <Navigate to="/dashboard?tab=contacts" replace /> },
      { path: 'interviews', element: <Navigate to="/dashboard?tab=interviews" replace /> },
      { path: 'calendar', element: <CalendarPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'backup', element: <Navigate to="/settings#backup" replace /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
