import { lazy } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { AppLayout } from '@/app/layouts/AppLayout'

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
const OutreachPage = lazy(() =>
  import('@/features/outreach/OutreachPage').then((module) => ({ default: module.OutreachPage })),
)
const ContactsPage = lazy(() =>
  import('@/features/contacts/ContactsPage').then((module) => ({ default: module.ContactsPage })),
)
const InterviewsPage = lazy(() =>
  import('@/features/interviews/InterviewsPage').then((module) => ({
    default: module.InterviewsPage,
  })),
)
const CalendarPage = lazy(() =>
  import('@/features/calendar/CalendarPage').then((module) => ({ default: module.CalendarPage })),
)
const AnalyticsPage = lazy(() =>
  import('@/features/analytics/AnalyticsPage').then((module) => ({
    default: module.AnalyticsPage,
  })),
)
const ActivityPage = lazy(() =>
  import('@/features/activity/ActivityPage').then((module) => ({ default: module.ActivityPage })),
)
const GoalsPage = lazy(() =>
  import('@/features/goals/GoalsPage').then((module) => ({ default: module.GoalsPage })),
)
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((module) => ({ default: module.SettingsPage })),
)
const BackupRestorePage = lazy(() =>
  import('@/features/backup/BackupRestorePage').then((module) => ({
    default: module.BackupRestorePage,
  })),
)
const NotFoundPage = lazy(() =>
  import('@/features/not-found/NotFoundPage').then((module) => ({ default: module.NotFoundPage })),
)

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'applications', element: <ApplicationsPage /> },
      { path: 'applications/:id', element: <ApplicationDetailPage /> },
      { path: 'outreach', element: <OutreachPage /> },
      { path: 'contacts', element: <ContactsPage /> },
      { path: 'interviews', element: <InterviewsPage /> },
      { path: 'calendar', element: <CalendarPage /> },
      { path: 'analytics', element: <AnalyticsPage /> },
      { path: 'activity', element: <ActivityPage /> },
      { path: 'goals', element: <GoalsPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'backup', element: <BackupRestorePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
