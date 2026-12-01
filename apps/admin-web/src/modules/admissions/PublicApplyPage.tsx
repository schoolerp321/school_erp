import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material'
import { createApplication, payAdmissionFee, trackApplication } from './api'
import { ApplicationForm, type ApplicationFormValues } from './ApplicationForm'
import { isAdmissionsMockMode as isMockMode } from '@/shared/lib/firebase'
import { STATUS_COLORS, STATUS_LABELS } from './types'

const DRAFT_KEY = 'erp.apply.draft'

function ApplyTab() {
  const [submittedId, setSubmittedId] = useState<string | null>(null)
  const [draftMessage, setDraftMessage] = useState<{ text: string; severity: 'info' | 'error' } | null>(null)
  const queryClient = useQueryClient()

  const [savedDraft] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(DRAFT_KEY) ?? '{}') as Partial<ApplicationFormValues>
    } catch {
      return {}
    }
  })

  const submitMutation = useMutation({
    mutationFn: createApplication,
    onSuccess: (app) => {
      setSubmittedId(app.applicationNumber ?? ('id' in app ? app.id : ''))
      try { localStorage.removeItem(DRAFT_KEY) } catch { /* storage may be unavailable */ }
      void queryClient.invalidateQueries({ queryKey: ['applications'] })
      void queryClient.invalidateQueries({ queryKey: ['application-summary'] })
    },
  })

  if (submittedId) {
    return (
      <Alert severity="success" sx={{ mt: 2 }}>
        <Typography variant="h6">Application submitted</Typography>
        <Typography>
          Your application number is <strong>{submittedId}</strong>. Save it for school-office follow-up.
        </Typography>
      </Alert>
    )
  }

  return (
    <>
      {submitMutation.isError && <Alert severity="error" sx={{ mb: 2 }}>Could not submit your application. Review your details and try again.</Alert>}
      {draftMessage && <Alert severity={draftMessage.severity} sx={{ mb: 2 }}>{draftMessage.text}</Alert>}
      <ApplicationForm
        defaultSource="online"
        defaultValues={savedDraft}
        submitting={submitMutation.isPending}
        onSubmit={(v) => submitMutation.mutate(v)}
        onSaveDraft={(v) => {
          try {
            localStorage.setItem(DRAFT_KEY, JSON.stringify(v))
            setDraftMessage({ text: 'Draft saved in this browser. Return on this device to continue.', severity: 'info' })
          } catch {
            setDraftMessage({ text: 'This browser could not save the draft.', severity: 'error' })
          }
        }}
        extraActions={<Button onClick={() => {
          try {
            localStorage.removeItem(DRAFT_KEY)
            setDraftMessage({ text: 'The saved draft was removed from this browser.', severity: 'info' })
          } catch {
            setDraftMessage({ text: 'This browser could not remove the draft.', severity: 'error' })
          }
        }}>Remove saved draft</Button>}
      />
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>Save your draft only on a device you trust.</Typography>
    </>
  )
}

function TrackTab() {
  const [result, setResult] = useState<Awaited<ReturnType<typeof trackApplication>> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors } } = useForm<{ id: string; phone: string }>()

  const trackMutation = useMutation({
    mutationFn: ({ id, phone }: { id: string; phone: string }) => trackApplication(id, phone),
    onSuccess: (r) => { setResult(r); setError(null) },
    onError: () => { setResult(null); setError('No application found for this ID and phone number.') },
  })

  const payMutation = useMutation({
    mutationFn: payAdmissionFee,
    onSuccess: (app) =>
      setResult((r) => (r?.id === app.id ? { ...r, status: app.status, paymentStatus: app.paymentStatus } : r)),
  })

  if (!isMockMode) {
    return <Alert severity="info" sx={{ mt: 2 }}>
      Public application status lookup and payment are disabled for the demo. Keep the application number and contact the school office for updates.
    </Alert>
  }

  return (
    <Box sx={{ maxWidth: 480, mt: 2 }}>
      <form
        onSubmit={handleSubmit((v) => { setResult(null); setError(null); payMutation.reset(); trackMutation.mutate(v) })}
        style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
      >
        <TextField label="Application ID" placeholder="APP-2026-0042" error={!!errors.id} helperText={errors.id?.message} {...register('id', { required: 'Enter your application ID' })} />
        <TextField label="Registered guardian phone" type="tel" error={!!errors.phone} helperText={errors.phone?.message} {...register('phone', { required: 'Enter the registered guardian phone number' })} />
        <Button type="submit" variant="contained" disabled={trackMutation.isPending || payMutation.isPending}>
          Track status
        </Button>
      </form>

      {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      {result && (
        <Card variant="outlined" sx={{ mt: 2 }}>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <Typography variant="h6">{result.id}</Typography>
              <Chip size="small" label={STATUS_LABELS[result.status]} color={STATUS_COLORS[result.status]} />
            </Box>
            <Typography variant="body2">
              {result.studentFirstName} {result.studentLastName}
            </Typography>
            {result.correctionNote && result.status === 'correction_requested' && (
              <Alert severity="warning" sx={{ mt: 2 }}>
                The school has requested corrections: {result.correctionNote}
              </Alert>
            )}
            {result.status === 'payment_pending' && (
              <Box sx={{ mt: 2 }}>
                <Alert severity="info" sx={{ mb: 1 }}>
                  Your application is approved. Please pay the admission fee to confirm enrollment.
                </Alert>
                {isMockMode && <Button
                  variant="contained" color="success"
                  onClick={() => payMutation.mutate(result.id)}
                  disabled={payMutation.isPending}
                >
                  Simulate admission fee payment
                </Button>}
                {!isMockMode && <Typography variant="body2">Contact the school office for payment instructions.</Typography>}
                {payMutation.isError && <Alert severity="error" sx={{ mt: 1 }}>Could not complete the payment. Try again.</Alert>}
              </Box>
            )}
            {result.status === 'enrolled' && (
              <Alert severity="success" sx={{ mt: 2 }}>
                Payment received — your child is enrolled. Welcome!
              </Alert>
            )}
          </CardContent>
        </Card>
      )}
    </Box>
  )
}

export function PublicApplyPage() {
  const [tab, setTab] = useState(0)
  return (
    <Box sx={{ maxWidth: 760, mx: 'auto', p: 3 }}>
      <Typography variant="h4" gutterBottom>School admission application</Typography>
      <Typography variant="body2" color="text.secondary" gutterBottom>
        Apply for admission or check the status of an existing application.
      </Typography>
      <Tabs aria-label="Application views" value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="Apply" />
        <Tab label="Track status" />
      </Tabs>
      <Box hidden={tab !== 0}><ApplyTab /></Box>
      <Box hidden={tab !== 1}><TrackTab /></Box>
    </Box>
  )
}
