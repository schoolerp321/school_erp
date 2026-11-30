import { lazy, Suspense } from 'react'
import { Alert, Button, LinearProgress, Stack, Typography } from '@mui/material'
import { createBrowserRouter, Link, RouterProvider } from 'react-router-dom'
import { AppLayout } from '@/shared/layout/AppLayout'
import { RequireAuth, RequirePermission } from '@/shared/rbac/RequireAuth'
const LoginPage = lazy(() => import('@/modules/auth/LoginPage').then((module) => ({ default: module.LoginPage })))
const DashboardPage = lazy(() => import('@/modules/dashboard/DashboardPage').then((module) => ({ default: module.DashboardPage })))
const AcademicsPage = lazy(() => import('@/modules/academics/AcademicsPage').then((module) => ({ default: module.AcademicsPage })))
const SettingsPage = lazy(() => import('@/modules/settings/SettingsPage').then((module) => ({ default: module.SettingsPage })))
const StaffPage = lazy(() => import('@/modules/staff/StaffPage').then((module) => ({ default: module.StaffPage })))
const StudentsPage = lazy(() => import('@/modules/students/StudentsPage').then((module) => ({ default: module.StudentsPage })))
const StudentDetailPage = lazy(() => import('@/modules/students/StudentDetailPage').then((module) => ({ default: module.StudentDetailPage })))
const AdmissionsPage = lazy(() => import('@/modules/admissions/AdmissionsPage').then((module) => ({ default: module.AdmissionsPage })))
const ApplicationDetailPage = lazy(() => import('@/modules/admissions/ApplicationDetailPage').then((module) => ({ default: module.ApplicationDetailPage })))
const NewApplicationPage = lazy(() => import('@/modules/admissions/NewApplicationPage').then((module) => ({ default: module.NewApplicationPage })))
const PublicApplyPage = lazy(() => import('@/modules/admissions/PublicApplyPage').then((module) => ({ default: module.PublicApplyPage })))
const FeesPage = lazy(() => import('@/modules/fees/FeesPage').then((module) => ({ default: module.FeesPage })))
const AttendancePage = lazy(() => import('@/modules/attendance/AttendancePage').then((module) => ({ default: module.AttendancePage })))
const ExaminationsPage = lazy(() => import('@/modules/examinations/ExaminationsPage').then((module) => ({ default: module.ExaminationsPage })))
const TimetablePage = lazy(() => import('@/modules/timetable/TimetablePage').then((module) => ({ default: module.TimetablePage })))
const CalendarPage = lazy(() => import('@/modules/calendar/CalendarPage').then((module) => ({ default: module.CalendarPage })))
const NotificationsPage = lazy(() => import('@/modules/notifications/NotificationsPage').then((module) => ({ default: module.NotificationsPage })))
const ReportsPage = lazy(() => import('@/modules/reports/ReportsPage').then((module) => ({ default: module.ReportsPage })))
const AuditLogPage = lazy(() => import('@/modules/audit/AuditLogPage').then((module) => ({ default: module.AuditLogPage })))
const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  // Public admission form — shareable link, no auth (PRD §3.1).
  { path: '/apply', element: <PublicApplyPage /> },
  {
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    errorElement: <Alert severity="error">This page could not open. Reload to try again.</Alert>,
    children: [
      { path: '/', element: <DashboardPage /> },
      { path: '*', element: (
        <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
          <Typography variant="h4" component="h1">Page not found</Typography>
          <Button component={Link} to="/" variant="contained">Back to dashboard</Button>
        </Stack>
      ) },
      {
        path: '/admissions',
        element: (
          <RequirePermission permission="admissions:read">
            <AdmissionsPage />
          </RequirePermission>
        ),
      },
      {
        path: '/admissions/new',
        element: (
          <RequirePermission permission="admissions:write">
            <NewApplicationPage />
          </RequirePermission>
        ),
      },
      {
        path: '/admissions/:id',
        element: (
          <RequirePermission permission="admissions:read">
            <ApplicationDetailPage />
          </RequirePermission>
        ),
      },
      {
        path: '/students',
        element: (
          <RequirePermission permission="students:directory">
            <StudentsPage />
          </RequirePermission>
        ),
      },
      {
        path: '/students/:id',
        element: (
          <RequirePermission permission="students:directory">
            <StudentDetailPage />
          </RequirePermission>
        ),
      },
      {
        path: '/staff',
        element: (
          <RequirePermission permission="staff:read">
            <StaffPage />
          </RequirePermission>
        ),
      },
      {
        path: '/academics',
        element: (
          <RequirePermission permission="academics:read">
            <AcademicsPage />
          </RequirePermission>
        ),
      },
      {
        path: '/attendance',
        element: (
          <RequirePermission permission="attendance:read">
            <AttendancePage />
          </RequirePermission>
        ),
      },
      {
        path: '/examinations',
        element: (
          <RequirePermission permission="examinations:read">
            <ExaminationsPage />
          </RequirePermission>
        ),
      },
      {
        path: '/timetable',
        element: (
          <RequirePermission permission="timetable:read">
            <TimetablePage />
          </RequirePermission>
        ),
      },
      {
        path: '/calendar',
        element: (
          <RequirePermission permission="calendar:read">
            <CalendarPage />
          </RequirePermission>
        ),
      },
      {
        path: '/fees',
        element: (
          <RequirePermission permission="fees:read">
            <FeesPage />
          </RequirePermission>
        ),
      },
      {
        path: '/notifications',
        element: (
          <RequirePermission permission="notifications:read">
            <NotificationsPage />
          </RequirePermission>
        ),
      },
      {
        path: '/reports',
        element: (
          <RequirePermission permission="reports:read">
            <ReportsPage />
          </RequirePermission>
        ),
      },
      {
        path: '/audit-logs',
        element: (
          <RequirePermission permission="audit_logs:read">
            <AuditLogPage />
          </RequirePermission>
        ),
      },
      {
        path: '/settings',
        element: (
          <RequirePermission permission="settings:read">
            <SettingsPage />
          </RequirePermission>
        ),
      },
    ],
  },
])

export function AppRouter() {
  return (
    <Suspense fallback={<LinearProgress aria-label="Opening page" />}>
      <RouterProvider router={router} />
    </Suspense>
  )
}
