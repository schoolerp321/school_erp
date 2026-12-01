import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link as RouterLink } from 'react-router-dom'
import { Alert, Box, Button, Card, CardActionArea, CardContent, Chip, Grid, List, ListItem, ListItemButton, ListItemText, Skeleton, Stack, TextField, Typography } from '@mui/material'
import ArrowForward from '@mui/icons-material/ArrowForward'
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined'
import GroupsOutlined from '@mui/icons-material/GroupsOutlined'
import PaymentsOutlined from '@mui/icons-material/PaymentsOutlined'
import SchoolOutlined from '@mui/icons-material/SchoolOutlined'
import { usePermission } from '@/shared/rbac/usePermission'
import { isMockMode } from '@/shared/lib/firebase'
import { localDateKey } from '@/shared/lib/dates'
import { listStudents } from '@/modules/students/api'
import { listStaff } from '@/modules/staff/api'
import { listApplications } from '@/modules/admissions/api'
import { listInvoices, listPayments } from '@/modules/fees/api'
import { listLeaveRequests } from '@/modules/attendance/api'
import { STATUS_COLORS, STATUS_LABELS } from '@/modules/admissions/types'

const formatRupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })
const currency = (amount: number) => formatRupees.format(amount)
const shortMonth = new Intl.DateTimeFormat('en-IN', { month: 'short' })
const fullMonth = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' })

interface MetricProps {
  label: string
  value: string | number
  path: string
  icon: ReactNode
  loading: boolean
  error: boolean
  retry: () => void
}

function Metric({ label, value, path, icon, loading, error, retry }: MetricProps) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardActionArea component={RouterLink} to={path}>
        <CardContent>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Box sx={{ display: 'grid', placeItems: 'center', color: 'primary.dark', bgcolor: 'primary.light', p: 1, borderRadius: 2 }}>{icon}</Box>
            <ArrowForward fontSize="small" color="action" />
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>{label}</Typography>
          {loading ? <Skeleton width="60%" height={36} /> : (
            <Typography variant={error ? 'body1' : 'h5'} sx={{ fontWeight: 750, mt: 0.5, overflowWrap: 'anywhere', fontSize: error ? undefined : { xs: '1.2rem', sm: '1.5rem' } }}>
              {error ? 'Unavailable' : value}
            </Typography>
          )}
        </CardContent>
      </CardActionArea>
      {error && <Button size="small" onClick={retry} sx={{ mx: 1, mb: 1 }}>Retry</Button>}
    </Card>
  )
}

function Activity({ title, path, label, loading, error, retry, empty, children }: {
  title: string; path: string; label: string; loading: boolean; error: boolean
  retry: () => void; empty: string; children: ReactNode
}) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ pb: 1 }}>
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
          <Typography variant="h6" component="h2">{title}</Typography>
          <Button component={RouterLink} to={path} size="small" endIcon={<ArrowForward />}>{label}</Button>
        </Stack>
      </CardContent>
      {loading && <Box sx={{ px: 2, pb: 2 }}><Skeleton height={40} /><Skeleton height={40} /></Box>}
      {error && <Alert severity="error" sx={{ mx: 2, mb: 2 }} action={<Button color="inherit" size="small" onClick={retry}>Retry</Button>}>Could not load this activity.</Alert>}
      {!loading && !error && (children
        ? <List disablePadding>{children}</List>
        : <Typography variant="body2" color="text.secondary" sx={{ px: 2, pb: 3 }}>{empty}</Typography>)}
    </Card>
  )
}

export function DashboardPage() {
  const { can } = usePermission()
  const canReadStudents = can('students:directory')
  const canReadAdmissions = can('admissions:read')
  const canReadFees = can('fees:read')
  const canReadStaff = can('staff:read')
  const canReadLeave = can('attendance:leave')
  const [month, setMonth] = useState(() => localDateKey().slice(0, 7))


  const students = useQuery({ queryKey: ['students', '', '', ''], queryFn: () => listStudents(), enabled: canReadStudents })
  const applications = useQuery({ queryKey: ['applications', '', '', '', ''], queryFn: () => listApplications(), enabled: canReadAdmissions })
  const invoices = useQuery({ queryKey: ['invoices', 'dash'], queryFn: () => listInvoices(), enabled: canReadFees })
  const payments = useQuery({ queryKey: ['payments', 'dash'], queryFn: () => listPayments(), enabled: canReadFees })
  const staff = useQuery({ queryKey: ['staff', '', '', false], queryFn: () => listStaff(), enabled: canReadStaff })
  const pendingLeaves = useQuery({ queryKey: ['leave', 'pending'], queryFn: () => listLeaveRequests('pending'), enabled: canReadLeave })

  const recentApplications = [...(applications.data ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
  const confirmedPayments = (payments.data ?? []).filter((p) =>
    p.gatewayStatus === 'captured' || p.gatewayStatus === 'not_applicable',
  )
  const totalsByMonth = new Map<string, number>()
  for (const payment of confirmedPayments) {
    const key = payment.paidAt.slice(0, 7)
    totalsByMonth.set(key, (totalsByMonth.get(key) ?? 0) + payment.amount)
  }
  const monthlyPayments = confirmedPayments.filter((p) => p.paidAt.slice(0, 7) === month)
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt) || b.id.localeCompare(a.id))
  const chartEnd = new Date(`${[month, localDateKey().slice(0, 7)].sort()[1]}-01T12:00:00`)
  const recentMonths = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(chartEnd.getFullYear(), chartEnd.getMonth() + index - 5, 1)
    const key = localDateKey(date).slice(0, 7)
    return { date, key, amount: totalsByMonth.get(key) ?? 0 }
  })
  const maxMonthlyTotal = Math.max(1, ...recentMonths.map((item) => item.amount))
  const overdueCount = invoices.data?.filter((i) => i.status === 'overdue').length ?? 0
  const pendingLeaveCount = pendingLeaves.data?.length ?? 0

  const metrics: MetricProps[] = []
  if (canReadStudents) metrics.push({ label: 'Active students', value: students.data?.filter((s) => s.status === 'active').length ?? 0, path: '/students', icon: <SchoolOutlined />, loading: students.isLoading, error: students.isError, retry: () => void students.refetch() })
  if (canReadStaff) metrics.push({ label: 'Active staff', value: staff.data?.filter((s) => s.isActive).length ?? 0, path: '/staff', icon: <GroupsOutlined />, loading: staff.isLoading, error: staff.isError, retry: () => void staff.refetch() })
  if (canReadAdmissions) metrics.push({ label: 'Applications in progress', value: recentApplications.filter((a) => ['submitted', 'under_review', 'correction_requested', 'waitlisted', 'payment_pending'].includes(a.status)).length, path: '/admissions', icon: <AssignmentOutlined />, loading: applications.isLoading, error: applications.isError, retry: () => void applications.refetch() })
  if (canReadFees) {
    metrics.push({ label: 'Fees collected in selected month', value: currency(totalsByMonth.get(month) ?? 0), path: '/fees?tab=transactions', icon: <PaymentsOutlined />, loading: payments.isLoading, error: payments.isError, retry: () => void payments.refetch() })
    metrics.push({ label: 'Outstanding fees', value: currency(invoices.data?.reduce((sum, invoice) => sum + Math.max(0, invoice.amount - invoice.paidAmount), 0) ?? 0), path: '/fees?tab=collection', icon: <PaymentsOutlined />, loading: invoices.isLoading, error: invoices.isError, retry: () => void invoices.refetch() })
  }

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, justifyContent: 'space-between', alignItems: { sm: 'flex-end' } }}>
        <Box>
          <Typography variant="h4" component="h1">Dashboard</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>School operations at a glance</Typography>
        </Box>
        {can('admissions:write') && <Button variant="contained" component={RouterLink} to="/admissions/new" startIcon={<AssignmentOutlined />} sx={{ alignSelf: { xs: 'flex-start', sm: 'auto' } }}>New application</Button>}
      </Stack>

      {isMockMode && <Alert severity="info">Demo workspace. Changes to sample records reset on reload.</Alert>}

      {(overdueCount > 0 || pendingLeaveCount > 0) && (
        <Card>
          <CardContent>
            <Typography variant="h6" component="h2" sx={{ mb: 1 }}>Needs attention</Typography>
            <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
              {overdueCount > 0 && <Button component={RouterLink} to="/fees?tab=collection" variant="outlined" endIcon={<ArrowForward />}>{overdueCount} overdue {overdueCount === 1 ? 'invoice' : 'invoices'}</Button>}
              {pendingLeaveCount > 0 && <Button component={RouterLink} to="/attendance?tab=leave" variant="outlined" endIcon={<ArrowForward />}>{pendingLeaveCount} pending leave {pendingLeaveCount === 1 ? 'request' : 'requests'}</Button>}
            </Stack>
          </CardContent>
        </Card>
      )}

      {metrics.length > 0 && (
        <Box component="section" aria-label="School metrics" sx={{
          display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 158px), 1fr))',
        }}>
          {metrics.map((metric) => <Metric key={metric.label} {...metric} />)}
        </Box>
      )}

      {canReadFees && (
        <Card component="section" aria-labelledby="collection-title">
          <CardContent>
            <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, gap: 2 }}>
              <Box>
                <Typography id="collection-title" variant="h6" component="h2">Fee collection</Typography>
                <Typography variant="body2" color="text.secondary">Confirmed payments over six months</Typography>
              </Box>
              <TextField size="small" type="month" label="Collection month" value={month}
                onChange={(event) => { if (event.target.value && /^\d{4}-\d{2}$/.test(event.target.value)) setMonth(event.target.value) }}
                slotProps={{ inputLabel: { shrink: true } }} />
            </Stack>
            {payments.isLoading && <Skeleton variant="rounded" height={110} sx={{ mt: 2 }} />}
            {payments.isError && <Alert severity="error" sx={{ mt: 2 }} action={<Button onClick={() => void payments.refetch()}>Retry</Button>}>Could not load collection totals.</Alert>}
            {!payments.isLoading && !payments.isError && (
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: { xs: 0.5, sm: 2 }, mt: 2 }}>
                {recentMonths.map(({ date, key, amount }) => (
                  <Button key={key} onClick={() => setMonth(key)} aria-pressed={month === key}
                    aria-label={`${fullMonth.format(date)}, ${currency(amount)}`} title={currency(amount)}
                    sx={{ display: 'flex', flexDirection: 'column', minWidth: 0, px: 0.5, gap: 0.75,
                      bgcolor: month === key ? 'primary.light' : 'transparent' }}>
                    <Box aria-hidden="true" sx={{ width: '100%', height: 88, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
                      <Box sx={{ width: '65%', maxWidth: 64, height: amount ? Math.max(3, amount / maxMonthlyTotal * 88) : 0, borderRadius: '5px 5px 0 0',
                        bgcolor: month === key ? 'primary.main' : '#b6c0eb' }} />
                    </Box>
                    <Typography variant="caption" color="text.secondary">{shortMonth.format(date)}</Typography>
                  </Button>
                ))}
              </Box>
            )}
          </CardContent>
        </Card>
      )}

      {(canReadAdmissions || canReadFees) && (
        <Grid container spacing={2}>
          {canReadAdmissions && (
            <Grid size={{ xs: 12, lg: canReadFees ? 6 : 12 }}>
              <Activity title="Recent applications" path="/admissions" label="All applications" loading={applications.isLoading} error={applications.isError} retry={() => void applications.refetch()} empty="No applications have been submitted.">
                {recentApplications.length ? recentApplications.slice(0, 5).map((a) => (
                  <ListItem key={a.id} disablePadding divider>
                    <ListItemButton component={RouterLink} to={`/admissions/${a.id}`} sx={{ gap: 1, flexWrap: 'wrap' }}>
                      <ListItemText primary={`${a.studentFirstName} ${a.studentLastName}`} secondary={`${a.id} · ${a.createdAt}`} />
                      <Chip size="small" label={STATUS_LABELS[a.status]} color={STATUS_COLORS[a.status]} variant="outlined" />
                    </ListItemButton>
                  </ListItem>
                )) : null}
              </Activity>
            </Grid>
          )}
          {canReadFees && (
            <Grid size={{ xs: 12, lg: canReadAdmissions ? 6 : 12 }}>
              <Activity title="Payments in selected month" path="/fees?tab=transactions" label="Transactions" loading={payments.isLoading} error={payments.isError} retry={() => void payments.refetch()} empty="No payments recorded for this month.">
                {monthlyPayments.length ? monthlyPayments.slice(0, 5).map((p) => (
                  <ListItem key={p.id} divider sx={{ gap: 1 }}>
                    <ListItemText primary={p.id} secondary={`${p.method} · ${p.paidAt}`} sx={{ overflowWrap: 'anywhere' }} />
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{currency(p.amount)}</Typography>
                  </ListItem>
                )) : null}
              </Activity>
            </Grid>
          )}
        </Grid>
      )}

      {!metrics.length && (
        <Card><CardContent>
          <Typography variant="h6" component="h2">Your workspace</Typography>
          <Typography color="text.secondary">Use the navigation menu to open the modules available to your role.</Typography>
        </CardContent></Card>
      )}
    </Stack>
  )
}
