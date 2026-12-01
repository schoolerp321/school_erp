import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  Link,
  List,
  ListItem,
  ListItemText,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import CheckIcon from '@mui/icons-material/Check'
import CloseIcon from '@mui/icons-material/Close'
import { usePermission } from '@/shared/rbac/usePermission'
import { useAuth } from '@/modules/auth/AuthContext'
import { isAdmissionsMockMode as isMockMode } from '@/shared/lib/firebase'
import { listClasses } from '@/modules/academics/api'
import {
  approveApplication,
  getApplication,
  payAdmissionFee,
  rejectApplication,
  requestCorrections,
  startReview,
  verifyDocument,
  waitlistApplication,
} from './api'
import { STATUS_COLORS, STATUS_LABELS } from './types'

function Field({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Typography variant="body2">{value || '—'}</Typography>
    </Box>
  )
}

const noteSchema = z.object({ note: z.string().trim().min(3, 'Please provide a reason') })
type NoteValues = z.infer<typeof noteSchema>

function NoteDialog({
  open, title, label, confirmLabel, loading, error, onConfirm, onClose,
}: {
  open: boolean; title: string; label: string; confirmLabel: string
  loading?: boolean; error?: boolean; onConfirm: (note: string) => void; onClose: () => void
}) {
  const { register, handleSubmit, formState: { errors } } = useForm<NoteValues>({
    resolver: zodResolver(noteSchema),
  })
  return (
    <Dialog open={open} onClose={loading ? undefined : onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit((v) => onConfirm(v.note))}>
        <DialogTitle>{title}</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          {error && <Alert severity="error" sx={{ mb: 2 }}>Could not save this decision. Try again.</Alert>}
          <TextField
            fullWidth multiline rows={3} label={label}
            error={!!errors.note} helperText={errors.note?.message}
            {...register('note')}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={loading}>{confirmLabel}</Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { can, canAction } = usePermission()
  const { user } = useAuth()
  const canWrite = can('admissions:write')
  const canReview = canAction('admissions.review', 'admissions:write')
  const canApprove = canAction('admissions.approve', 'admissions:write')
  const canDecide = canAction('admissions.decide', 'admissions:write')

  const { data: app, isLoading, isError, refetch } = useQuery({
    queryKey: ['application', id],
    queryFn: () => getApplication(id!),
    enabled: !!id,
  })
  const { data: classes = [] } = useQuery({ queryKey: ['classes-all'], queryFn: () => listClasses(), enabled: isMockMode })

  const [rejectOpen, setRejectOpen] = useState(false)
  const [correctOpen, setCorrectOpen] = useState(false)

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['application', id] }),
      queryClient.invalidateQueries({ queryKey: ['applications'] }),
      queryClient.invalidateQueries({ queryKey: ['application-summary'] }),
      queryClient.invalidateQueries({ queryKey: ['applications-report'] }),
      queryClient.invalidateQueries({ queryKey: ['students'] }),
      queryClient.invalidateQueries({ queryKey: ['classes'] }),
      queryClient.invalidateQueries({ queryKey: ['classes-all'] }),
      queryClient.invalidateQueries({ queryKey: ['audit-log'] }),
    ])
  }
  const reviewer = user?.displayName ?? 'admin'

  const action = useMutation({
    mutationFn: async (kind: 'review' | 'approve' | 'waitlist' | 'pay') => {
      if (kind === 'review') return startReview(id!)
      if (kind === 'approve') return approveApplication(id!, reviewer)
      if (kind === 'waitlist') return waitlistApplication(id!, reviewer)
      return payAdmissionFee(id!)
    },
    onSuccess: invalidate,
  })

  const noteAction = useMutation({
    mutationFn: async ({ kind, note }: { kind: 'reject' | 'correction'; note: string }) => {
      if (kind === 'reject') return rejectApplication(id!, note, reviewer)
      return requestCorrections(id!, note, reviewer)
    },
    onSuccess: async () => {
      await invalidate()
      setRejectOpen(false)
      setCorrectOpen(false)
    },
  })

  const docMutation = useMutation({
    mutationFn: ({ docId, verified }: { docId: string; verified: boolean }) =>
      verifyDocument(id!, docId, verified),
    onSuccess: invalidate,
  })

  if (isLoading) return <Typography role="status">Loading application…</Typography>
  if (isError || !app) return (
    <Alert severity="error" action={<Button onClick={() => void refetch()}>Retry</Button>}>Could not load this application.</Alert>
  )

  const requestedClass = classes.find((c) => c.id === app.applyingForClassId)
  const className = app.applyingForClassName ?? requestedClass?.name ?? app.applyingForClassId
  const availableSeats = isMockMode && requestedClass ? Math.max(0, requestedClass.seatCapacity - requestedClass.occupiedSeats) : null
  const actionPending = action.isPending || noteAction.isPending || docMutation.isPending
  const canAct = (isMockMode ? canWrite : canReview || canApprove || canDecide) &&
    ['submitted', 'under_review'].includes(app.status)

  return (
    <Box>
      <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/admissions')} sx={{ mb: 2 }}>
        Back to admissions
      </Button>

      {(action.isError || docMutation.isError) && <Alert severity="error" sx={{ mb: 2 }}>Could not update the application. Check its status and try again.</Alert>}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Typography variant="h5">{app.applicationNumber ?? app.id}</Typography>
                <Chip label={STATUS_LABELS[app.status]} color={STATUS_COLORS[app.status]} size="small" />
                <Chip label={app.source} variant="outlined" size="small" />
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {app.studentFirstName} {app.studentLastName} · applying for {className} · submitted {app.createdAt}
                {app.reviewedBy && ` · reviewed by ${app.reviewedBy}`}
              </Typography>
            </Box>
            {canAct && (
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                {app.status === 'submitted' && canReview && (
                  <Button variant="outlined" disabled={actionPending} onClick={() => action.mutate('review')}>Start review</Button>
                )}
                {app.status === 'under_review' && (
                  <>
                    {canApprove && <Button
                      variant="contained" color="success"
                      onClick={() => action.mutate('approve')}
                      disabled={actionPending}
                    >
                      Approve
                    </Button>}
                    {canDecide && <Button variant="outlined" onClick={() => action.mutate('waitlist')} disabled={actionPending}>
                      Waitlist
                    </Button>}
                  </>
                )}
                {app.status === 'under_review' && canReview && <Button variant="outlined" color="warning" disabled={actionPending} onClick={() => { noteAction.reset(); setCorrectOpen(true) }}>
                  Request corrections
                </Button>}
                {app.status === 'under_review' && canDecide && <Button variant="outlined" color="error" disabled={actionPending} onClick={() => { noteAction.reset(); setRejectOpen(true) }}>
                  Reject
                </Button>}
              </Box>
            )}
            {isMockMode && canWrite && app.status === 'payment_pending' && (
              <Button
                variant="contained" color="success"
                onClick={() => action.mutate('pay')}
                disabled={actionPending}
              >
                Simulate fee payment (₹{app.admissionFeeAmount.toLocaleString('en-IN')})
              </Button>
            )}
          </Box>

          {requestedClass && availableSeats !== null && (
            <Alert severity={availableSeats === 0 ? 'warning' : 'info'} sx={{ mt: 2 }}>
              {availableSeats === 0 ? `${className} has reached capacity.` : `${availableSeats} seats available in ${className}.`}
              {' '}{requestedClass.occupiedSeats} occupied out of {requestedClass.seatCapacity}.
            </Alert>
          )}
          {app.rejectionReason && (
            <Alert severity="error" sx={{ mt: 2 }}>Rejected: {app.rejectionReason}</Alert>
          )}
          {app.correctionNote && app.status === 'correction_requested' && (
            <Alert severity="warning" sx={{ mt: 2 }}>Corrections requested: {app.correctionNote}</Alert>
          )}
          {isMockMode && app.status === 'enrolled' && (
            <Alert severity="success" sx={{ mt: 2 }}>
              Fee paid on {app.paidAt}. Student profile created
              {app.enrolledStudentId && (
                <> — <Link onClick={() => navigate(`/students/${app.enrolledStudentId}`)} sx={{ cursor: 'pointer' }}>view student</Link></>
              )}.
            </Alert>
          )}
        </CardContent>
      </Card>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Card variant="outlined" sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>Student information</Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 6, md: 4 }}><Field label="Name" value={`${app.studentFirstName} ${app.studentLastName}`} /></Grid>
                <Grid size={{ xs: 6, md: 4 }}><Field label="Date of birth" value={app.dateOfBirth} /></Grid>
                <Grid size={{ xs: 6, md: 4 }}><Field label="Gender" value={app.gender} /></Grid>
                <Grid size={{ xs: 6, md: 4 }}><Field label="Applying for" value={className} /></Grid>
                <Grid size={12}><Field label="Address" value={app.address} /></Grid>
              </Grid>
              <Divider sx={{ my: 2 }} />
              <Typography variant="h6" gutterBottom>Guardian information</Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 6, md: 4 }}><Field label="Name" value={app.guardianName} /></Grid>
                <Grid size={{ xs: 6, md: 4 }}><Field label="Relation" value={app.guardianRelation} /></Grid>
                <Grid size={{ xs: 6, md: 4 }}><Field label="Phone" value={app.guardianPhone} /></Grid>
                <Grid size={{ xs: 6, md: 4 }}><Field label="Email" value={app.guardianEmail} /></Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 5 }}>
          <Card variant="outlined" sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>Documents</Typography>
              <List dense disablePadding>
                {app.documents.map((d) => (
                  <ListItem
                    key={d.id}
                    disableGutters
                    sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1.5, rowGap: 0.25 }}
                  >
                    <ListItemText
                      primary={d.url.startsWith('mock:') ? d.name : <Link href={d.url} underline="hover">{d.name}</Link>}
                      secondary={d.type.replace(/_/g, ' ')}
                      sx={{ flex: '1 1 8rem', minWidth: 0, overflowWrap: 'anywhere' }}
                    />
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, ml: 'auto' }}>
                      <Chip
                        size="small"
                        label={d.status}
                        color={d.status === 'verified' ? 'success' : d.status === 'rejected' ? 'error' : 'default'}
                        sx={{ textTransform: 'capitalize', mr: 0.5 }}
                      />
                      {isMockMode && canWrite && d.status === 'pending' && (
                        <>
                          <Tooltip title="Verify">
                            <span>
                              <IconButton aria-label={`Verify ${d.name}`} disabled={actionPending} color="success" onClick={() => docMutation.mutate({ docId: d.id, verified: true })}>
                                <CheckIcon fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>
                          <Tooltip title="Reject">
                            <span>
                              <IconButton aria-label={`Reject ${d.name}`} disabled={actionPending} color="error" onClick={() => docMutation.mutate({ docId: d.id, verified: false })}>
                                <CloseIcon fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>
                        </>
                      )}
                    </Box>
                  </ListItem>
                ))}
                {!app.documents.length && (
                  <ListItem><ListItemText primary="No documents uploaded." /></ListItem>
                )}
              </List>
            </CardContent>
          </Card>

          {isMockMode && <Card variant="outlined">
            <CardContent>
              <Typography variant="h6" gutterBottom>Admission fee</Typography>
              <Field label="Amount" value={`₹${app.admissionFeeAmount.toLocaleString('en-IN')}`} />
              <Field label="Payment status" value={
                app.paymentStatus === 'not_applicable' ? 'Available after approval' : app.paymentStatus
              } />
              {app.paidAt && <Field label="Paid on" value={app.paidAt} />}
            </CardContent>
          </Card>}
        </Grid>
      </Grid>

      {rejectOpen && <NoteDialog
        open={rejectOpen}
        title="Reject application"
        label="Rejection reason"
        confirmLabel="Reject"
        loading={noteAction.isPending}
        error={noteAction.isError}
        onConfirm={(note) => noteAction.mutate({ kind: 'reject', note })}
        onClose={() => setRejectOpen(false)}
      />}
      {correctOpen && <NoteDialog
        open={correctOpen}
        title="Request document corrections"
        label="What needs to be corrected?"
        confirmLabel="Send request"
        loading={noteAction.isPending}
        error={noteAction.isError}
        onConfirm={(note) => noteAction.mutate({ kind: 'correction', note })}
        onClose={() => setCorrectOpen(false)}
      />}
    </Box>
  )
}
