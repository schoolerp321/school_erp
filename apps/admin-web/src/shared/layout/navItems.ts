import DashboardOutlined from '@mui/icons-material/DashboardOutlined'
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined'
import GroupsOutlined from '@mui/icons-material/GroupsOutlined'
import BadgeOutlined from '@mui/icons-material/BadgeOutlined'
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined'
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined'
import QuizOutlined from '@mui/icons-material/QuizOutlined'
import ViewWeekOutlined from '@mui/icons-material/ViewWeekOutlined'
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined'
import PaymentsOutlined from '@mui/icons-material/PaymentsOutlined'
import CampaignOutlined from '@mui/icons-material/CampaignOutlined'
import AssessmentOutlined from '@mui/icons-material/AssessmentOutlined'
import HistoryOutlined from '@mui/icons-material/HistoryOutlined'
import SettingsOutlined from '@mui/icons-material/SettingsOutlined'
import type { Module } from '@/shared/rbac/permissions'

export interface NavItem {
  label: string
  path: string
  module: Module
  section: string
  icon: typeof DashboardOutlined
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/', module: 'dashboard', section: 'Overview', icon: DashboardOutlined },
  { label: 'Admissions', path: '/admissions', module: 'admissions', section: 'People', icon: AssignmentOutlined },
  { label: 'Students', path: '/students', module: 'students', section: 'People', icon: GroupsOutlined },
  { label: 'Staff', path: '/staff', module: 'staff', section: 'People', icon: BadgeOutlined },
  { label: 'Academics', path: '/academics', module: 'academics', section: 'Academics', icon: AccountTreeOutlined },
  { label: 'Attendance', path: '/attendance', module: 'attendance', section: 'Academics', icon: FactCheckOutlined },
  { label: 'Examinations', path: '/examinations', module: 'examinations', section: 'Academics', icon: QuizOutlined },
  { label: 'Timetable', path: '/timetable', module: 'timetable', section: 'Academics', icon: ViewWeekOutlined },
  { label: 'Calendar', path: '/calendar', module: 'calendar', section: 'Academics', icon: CalendarMonthOutlined },
  { label: 'Fees', path: '/fees', module: 'fees', section: 'Finance', icon: PaymentsOutlined },
  { label: 'Notifications', path: '/notifications', module: 'notifications', section: 'Communication', icon: CampaignOutlined },
  { label: 'Reports', path: '/reports', module: 'reports', section: 'Insights', icon: AssessmentOutlined },
  { label: 'Audit Logs', path: '/audit-logs', module: 'audit_logs', section: 'System', icon: HistoryOutlined },
  { label: 'Settings', path: '/settings', module: 'settings', section: 'System', icon: SettingsOutlined },
]
