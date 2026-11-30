import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  FormGroup,
  MenuItem,
  Paper,
  TableContainer,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material'
import SendIcon from '@mui/icons-material/Send'
import { useAuth } from '@/modules/auth/AuthContext'
import { usePermission } from '@/shared/rbac/usePermission'
import { listClasses } from '@/modules/academics/api'
import {
  listAnnouncements,
  listNotificationRules,
  sendAnnouncement,
  updateNotificationRule,
  type Channel,
} from './api'

const AUDIENCE_LABELS: Record<string, string> = {
  all_parents: 'All parents',
  all_teachers: 'All teachers',
  all_staff: 'All staff',
  class_parents: 'Parents of a class',
}

const composeSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  body: z.string().min(1, 'Message is required'),
  audience: z.enum(['all_parents', 'all_teachers', 'all_staff', 'class_parents']),
  classId: z.string(),
  channels: z.array(z.enum(['push', 'sms', 'email'])).min(1, 'Pick at least one channel'),
  mandatory: z.boolean(),
})
type ComposeValues = z.infer<typeof composeSchema>

function AnnouncementsTab() {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const { can } = usePermission()
  const [open, setOpen] = useState(false)

  const { data: announcements = [] } = useQuery({ queryKey: ['announcements'], queryFn: listAnnouncements })
  const { data: classes = [] } = useQuery({ queryKey: ['classes-all'], queryFn: () => listClasses() })

  const sendMutation = useMutation({
    mutationFn: (v: ComposeValues) =>
      sendAnnouncement({ ...v, classId: v.audience === 'class_parents' ? v.classId : null, sentBy: user?.displayName ?? 'admin' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['announcements'] })
      setOpen(false)
    },
  })

  const { register, control, handleSubmit, reset, watch, formState: { errors } } = useForm<ComposeValues>({
    resolver: zodResolver(composeSchema),
    defaultValues: { channels: ['push'], mandatory: false },
  })
  const audience = watch('audience')

  return (
    <Box>
      {can('notifications:write') && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
          <Button variant="contained" startIcon={<SendIcon />}
            onClick={() => { reset({ title: '', body: '', audience: 'all_parents', classId: '', channels: ['push'], mandatory: false }); setOpen(true) }}>
            New announcement
          </Button>
        </Box>
      )}
      {announcements.map((a) => (
        <Card key={a.id} variant="outlined" sx={{ mb: 2 }}>
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
              <Box>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                  <Typography variant="h6">{a.title}</Typography>
                  {a.mandatory && <Chip size="small" color="error" label="mandatory" />}
                </Box>
                <Typography variant="body2" sx={{ mt: 0.5 }}>{a.body}</Typography>
              </Box>
              <Box sx={{ textAlign: 'right' }}>
                <Typography variant="caption" sx={{ display: 'block' }}>
                  {AUDIENCE_LABELS[a.audience]}
                  {a.classId && ` — ${classes.find((c) => c.id === a.classId)?.name ?? ''}`}
                </Typography>
                <Typography variant="caption" sx={{ display: 'block' }} color="text.secondary">
                  {a.channels.join(' + ').toUpperCase()} · {new Date(a.sentAt).toLocaleString()} · {a.sentBy}
                </Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
      ))}
      {!announcements.length && <Typography color="text.secondary">No announcements sent yet.</Typography>}

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleSubmit((v) => sendMutation.mutate(v))}>
          <DialogTitle>New announcement</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            <TextField label="Title" error={!!errors.title} helperText={errors.title?.message} {...register('title')} />
            <TextField label="Message" multiline rows={3} error={!!errors.body} helperText={errors.body?.message} {...register('body')} />
            <Controller
              name="audience" control={control}
              render={({ field }) => (
                <TextField select label="Audience" {...field}>
                  {Object.entries(AUDIENCE_LABELS).map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}
                </TextField>
              )}
            />
            {audience === 'class_parents' && (
              <Controller
                name="classId" control={control}
                render={({ field }) => (
                  <TextField select label="Class" {...field}>
                    {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                  </TextField>
                )}
              />
            )}
            <Box>
              <Typography variant="subtitle2" gutterBottom>Channels</Typography>
              <FormGroup row>
                {(['push', 'sms', 'email'] as Channel[]).map((ch) => (
                  <Controller
                    key={ch}
                    name="channels"
                    control={control}
                    render={({ field }) => (
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={field.value.includes(ch)}
                            onChange={(e) =>
                              field.onChange(
                                e.target.checked
                                  ? [...field.value, ch]
                                  : field.value.filter((c) => c !== ch),
                              )
                            }
                          />
                        }
                        label={ch.toUpperCase()}
                      />
                    )}
                  />
                ))}
              </FormGroup>
              {errors.channels && (
                <Typography variant="caption" color="error">{errors.channels.message}</Typography>
              )}
            </Box>
            <Controller
              name="mandatory" control={control}
              render={({ field }) => (
                <FormControlLabel
                  control={<Switch checked={field.value} onChange={field.onChange} />}
                  label="Mandatory (parents can't opt out)"
                />
              )}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={sendMutation.isPending}>Send</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  )
}

function RulesTab() {
  const queryClient = useQueryClient()
  const { can } = usePermission()
  const canWrite = can('notifications:write')
  const { data: rules = [] } = useQuery({ queryKey: ['notification-rules'], queryFn: listNotificationRules })

  const updateMutation = useMutation({
    mutationFn: ({ event, enabled }: { event: string; enabled: boolean }) =>
      updateNotificationRule(event, { enabled }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notification-rules'] }),
  })

  return (
    <TableContainer component={Paper}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Event</TableCell>
            <TableCell>Channels</TableCell>
            <TableCell>Type</TableCell>
            <TableCell>Enabled</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rules.map((r) => (
            <TableRow key={r.event}>
              <TableCell>{r.label}</TableCell>
              <TableCell>{r.channels.join(' + ').toUpperCase()}</TableCell>
              <TableCell>
                <Chip size="small" label={r.mandatory ? 'mandatory' : 'optional'} color={r.mandatory ? 'error' : 'default'} variant="outlined" />
              </TableCell>
              <TableCell>
                <Switch
                  size="small"
                  checked={r.enabled}
                  disabled={r.mandatory || !canWrite}
                  onChange={(e) => updateMutation.mutate({ event: r.event, enabled: e.target.checked })}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

export function NotificationsPage() {
  const [tab, setTab] = useState(0)
  return (
    <Box>
      <Typography variant="h4" gutterBottom>Notifications</Typography>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }}>
        <Tab label="Announcements" />
        <Tab label="Notification rules" />
      </Tabs>
      {tab === 0 && <AnnouncementsTab />}
      {tab === 1 && <RulesTab />}
    </Box>
  )
}
