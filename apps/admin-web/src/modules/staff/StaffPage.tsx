import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  TableContainer,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import EditIcon from '@mui/icons-material/Edit'
import SearchIcon from '@mui/icons-material/Search'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import { CsvImportDialog } from '@/shared/ui/CsvImportDialog'
import { ROLES, ROLE_LABELS, type Role } from '@/shared/types/roles'
import { useAuth } from '@/modules/auth/AuthContext'
import { usePermission } from '@/shared/rbac/usePermission'
import { createStaff, importStaff, listStaff, setStaffActive, updateStaff } from './api'
import type { StaffInput, StaffMember } from './types'

const schema = z.object({
  employeeId: z.string().min(1, 'Employee ID is required'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Enter a valid email'),
  phone: z.string().min(10, 'Enter a valid phone'),
  role: z.enum(ROLES.filter((r) => r !== 'parent') as [Role, ...Role[]]),
  designation: z.string().min(1, 'Designation is required'),
  joiningDate: z.string().min(1, 'Joining date is required'),
})
type FormValues = z.infer<typeof schema>

const CSV_COLUMNS = ['employeeId', 'firstName', 'lastName', 'email', 'phone', 'role', 'designation', 'joiningDate']

function parseStaffRow(record: Record<string, string>): StaffInput | string {
  for (const col of CSV_COLUMNS) {
    if (!record[col]) return `missing value for '${col}'`
  }
  const role = record.role.trim() as Role
  if (!(ROLES as readonly string[]).includes(role) || role === 'parent') {
    return `invalid role '${record.role}'`
  }
  if (!/^\S+@\S+\.\S+$/.test(record.email)) return `invalid email '${record.email}'`
  return {
    employeeId: record.employeeId,
    firstName: record.firstName,
    lastName: record.lastName,
    email: record.email,
    phone: record.phone,
    role,
    designation: record.designation,
    joiningDate: record.joiningDate,
  }
}

export function StaffPage() {
  const queryClient = useQueryClient()
  const { can } = usePermission()
  const { user } = useAuth()
  const canWrite = can('staff:write')
  const canManageRole = (role: Role) => canWrite && role !== 'parent' &&
    (user?.role === 'super_admin' || (role !== 'super_admin' && role !== 'principal'))

  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<Role | ''>('')
  const [includeInactive, setIncludeInactive] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editing, setEditing] = useState<StaffMember | null>(null)

  const { data: staff = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['staff', search, roleFilter, includeInactive],
    queryFn: () => listStaff({ search, role: roleFilter || undefined, includeInactive }),
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['staff'] })

  const saveMutation = useMutation({
    mutationFn: (values: FormValues) => {
      if (!canManageRole(values.role) || (editing && !canManageRole(editing.role))) {
        throw new Error('Your role cannot manage this staff account.')
      }
      return editing ? updateStaff(editing.id, values) : createStaff(values)
    },
    onSuccess: () => {
      invalidate()
      setDialogOpen(false)
    },
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => setStaffActive(id, isActive),
    onSuccess: invalidate,
  })

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const openDialog = (member?: StaffMember) => {
    saveMutation.reset()
    setEditing(member ?? null)
    reset(
      member
        ? { ...member }
        : {
            employeeId: '',
            firstName: '',
            lastName: '',
            email: '',
            phone: '',
            role: 'teacher',
            designation: '',
            joiningDate: '',
          },
    )
    setDialogOpen(true)
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h4">Staff</Typography>
        {canWrite && (
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button variant="outlined" startIcon={<UploadFileIcon />} onClick={() => setImportOpen(true)}>
              Import CSV
            </Button>
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => openDialog()}>
              New staff
            </Button>
          </Box>
        )}
      </Box>

      <Box sx={{ display: 'flex', gap: 2, mb: 2, alignItems: 'center' }}>
        <TextField
          size="small"
          placeholder="Search name, email, ID…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
        />
        <TextField
          size="small"
          select
          label="Role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as Role | '')}
          sx={{ minWidth: 200 }}
        >
          <MenuItem value="">All roles</MenuItem>
          {ROLES.filter(canManageRole).map((r) => (
            <MenuItem key={r} value={r}>
              {ROLE_LABELS[r]}
            </MenuItem>
          ))}
        </TextField>
        <FormControlLabel
          control={
            <Switch checked={includeInactive} onChange={(e) => setIncludeInactive(e.target.checked)} />
          }
          label="Show inactive"
        />
      </Box>

      {isError && <Alert severity="error" sx={{ mb: 2 }} action={<Button onClick={() => void refetch()}>Retry</Button>}>Could not load the staff directory.</Alert>}
      {statusMutation.isError && <Alert severity="error" sx={{ mb: 2 }}>Could not update the staff account status.</Alert>}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Employee ID</TableCell>
              <TableCell>Name</TableCell>
              <TableCell>Role</TableCell>
              <TableCell>Designation</TableCell>
              <TableCell>Contact</TableCell>
              <TableCell>Status</TableCell>
              {canWrite && <TableCell align="right">Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={7}>Loading…</TableCell>
              </TableRow>
            )}
            {!isLoading && !isError && !staff.length && (
              <TableRow>
                <TableCell colSpan={7}>No staff found.</TableCell>
              </TableRow>
            )}
            {staff.map((s) => (
              <TableRow key={s.id}>
                <TableCell>{s.employeeId}</TableCell>
                <TableCell>
                  {s.firstName} {s.lastName}
                </TableCell>
                <TableCell>
                  <Chip label={ROLE_LABELS[s.role]} size="small" variant="outlined" />
                </TableCell>
                <TableCell>{s.designation}</TableCell>
                <TableCell>
                  <Typography variant="body2">{s.email}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {s.phone}
                  </Typography>
                </TableCell>
                <TableCell>
                  {canManageRole(s.role) ? (
                    <Switch
                      size="small"
                      checked={s.isActive}
                      disabled={statusMutation.isPending}
                      slotProps={{ input: { 'aria-label': `Active account for ${s.firstName} ${s.lastName}` } }}
                      onChange={(e) =>
                        statusMutation.mutate({ id: s.id, isActive: e.target.checked })
                      }
                    />
                  ) : (
                    <Chip label={s.isActive ? 'Active' : 'Inactive'} size="small" />
                  )}
                </TableCell>
                {canWrite && (
                  <TableCell align="right">
                    {canManageRole(s.role) && <Tooltip title="Edit">
                      <IconButton size="small" onClick={() => openDialog(s)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))}>
          <DialogTitle>{editing ? 'Edit staff member' : 'New staff member'}</DialogTitle>
          <DialogContent sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, pt: 2 }}>
            {saveMutation.isError && <Alert severity="error" sx={{ gridColumn: '1 / -1' }}>Could not save this staff account. Review the details and try again.</Alert>}
            <TextField
              label="Employee ID"
              error={!!errors.employeeId}
              helperText={errors.employeeId?.message}
              {...register('employeeId')}
            />
            <Controller
              name="role"
              control={control}
              render={({ field }) => (
                <TextField select label="Role" {...field}>
                  {ROLES.filter(canManageRole).map((r) => (
                    <MenuItem key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
            <TextField
              label="First name"
              error={!!errors.firstName}
              helperText={errors.firstName?.message}
              {...register('firstName')}
            />
            <TextField
              label="Last name"
              error={!!errors.lastName}
              helperText={errors.lastName?.message}
              {...register('lastName')}
            />
            <TextField
              label="Designation"
              error={!!errors.designation}
              helperText={errors.designation?.message}
              {...register('designation')}
            />
            <TextField
              label="Joining date"
              type="date"
              slotProps={{ inputLabel: { shrink: true } }}
              error={!!errors.joiningDate}
              helperText={errors.joiningDate?.message}
              {...register('joiningDate')}
            />
            <TextField
              label="Email"
              error={!!errors.email}
              helperText={errors.email?.message}
              {...register('email')}
            />
            <TextField
              label="Phone"
              error={!!errors.phone}
              helperText={errors.phone?.message}
              {...register('phone')}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saveMutation.isPending}>
              {editing ? 'Save' : 'Create'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <CsvImportDialog<StaffInput>
        open={importOpen}
        title="Import staff from CSV"
        columns={CSV_COLUMNS}
        templateName="staff-import-template.csv"
        parseRow={(record) => {
          const result = parseStaffRow(record)
          if (typeof result === 'string') return result
          return canManageRole(result.role) ? result : 'Your role cannot import this staff role.'
        }}
        onImport={async (rows) => {
          const result = await importStaff(rows)
          await invalidate()
          return result.imported
        }}
        onClose={() => setImportOpen(false)}
      />
    </Box>
  )
}
