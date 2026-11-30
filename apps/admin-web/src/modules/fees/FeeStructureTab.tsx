import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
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
  IconButton,
  MenuItem,
  Paper,
  TableContainer,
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
import DeleteIcon from '@mui/icons-material/Delete'
import EditIcon from '@mui/icons-material/Edit'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { listAcademicYears, listClasses } from '@/modules/academics/api'
import {
  createFeeHead,
  deleteFeeHead,
  deleteFeeStructureItem,
  listFeeHeads,
  listFeeStructure,
  upsertFeeStructure,
} from './api'
import type { FeeStructureItem } from './types'

// --- Fee heads -------------------------------------------------------------

const headSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  isRefundable: z.boolean(),
})
type HeadFormValues = z.infer<typeof headSchema>

// --- Structure item --------------------------------------------------------

const itemSchema = z.object({
  classId: z.string().min(1, 'Select a class'),
  feeHeadId: z.string().min(1, 'Select a fee head'),
  academicYearId: z.string().min(1),
  installments: z.array(
    z.object({
      label: z.string().min(1, 'Label required'),
      dueDate: z.string().min(1, 'Due date required'),
      amount: z.number().min(1, 'Amount must be positive'),
    }),
  ).min(1),
})
type ItemFormValues = z.infer<typeof itemSchema>

export function FeeStructureTab() {
  const queryClient = useQueryClient()
  const { data: heads = [] } = useQuery({ queryKey: ['fee-heads'], queryFn: listFeeHeads })
  const { data: years = [] } = useQuery({ queryKey: ['academic-years'], queryFn: listAcademicYears })
  const activeYear = years.find((y) => y.isActive) ?? years[0]
  const { data: classes = [] } = useQuery({ queryKey: ['classes-all'], queryFn: () => listClasses() })
  const { data: items = [], isLoading } = useQuery({
    queryKey: ['fee-structure', activeYear?.id],
    queryFn: () => listFeeStructure(activeYear?.id),
    enabled: !!activeYear,
  })

  const [headOpen, setHeadOpen] = useState(false)
  const [itemOpen, setItemOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<FeeStructureItem | null>(null)
  const [deletingHead, setDeletingHead] = useState<string | null>(null)
  const [deletingItem, setDeletingItem] = useState<FeeStructureItem | null>(null)

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['fee-heads'] })
    queryClient.invalidateQueries({ queryKey: ['fee-structure'] })
  }

  const headMutation = useMutation({
    mutationFn: createFeeHead,
    onSuccess: () => { invalidate(); setHeadOpen(false) },
  })

  const itemMutation = useMutation({
    mutationFn: upsertFeeStructure,
    onSuccess: () => { invalidate(); setItemOpen(false) },
  })

  const deleteHeadMutation = useMutation({
    mutationFn: deleteFeeHead,
    onSuccess: () => { invalidate(); setDeletingHead(null) },
  })

  const deleteItemMutation = useMutation({
    mutationFn: deleteFeeStructureItem,
    onSuccess: () => { invalidate(); setDeletingItem(null) },
  })

  const headForm = useForm<HeadFormValues>({ resolver: zodResolver(headSchema) })
  const itemForm = useForm<ItemFormValues>({ resolver: zodResolver(itemSchema) })
  const { fields, append, remove } = useFieldArray({ control: itemForm.control, name: 'installments' })

  const headName = (id: string) => heads.find((h) => h.id === id)?.name ?? id
  const className = (id: string) => classes.find((c) => c.id === id)?.name ?? id

  const openItem = (item?: FeeStructureItem) => {
    setEditingItem(item ?? null)
    itemForm.reset(
      item
        ? { classId: item.classId, feeHeadId: item.feeHeadId, academicYearId: item.academicYearId, installments: item.installments }
        : { classId: '', feeHeadId: '', academicYearId: activeYear?.id ?? '', installments: [{ label: 'Term 1', dueDate: '', amount: 0 }] },
    )
    setItemOpen(true)
  }

  return (
    <Box>
      {/* Fee heads */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
        <Typography variant="h6">Fee heads</Typography>
        <Button size="small" startIcon={<AddIcon />} onClick={() => { headForm.reset({ name: '', isRefundable: true }); setHeadOpen(true) }}>
          New head
        </Button>
      </Box>
      <Box sx={{ display: 'flex', gap: 1, mb: 3, flexWrap: 'wrap' }}>
        {heads.map((h) => (
          <Chip
            key={h.id}
            label={`${h.name}${h.isRefundable ? ' (refundable)' : ''}`}
            variant="outlined"
            onDelete={() => setDeletingHead(h.id)}
          />
        ))}
      </Box>

      {/* Class-wise structure */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h6">Class-wise fee structure ({activeYear?.name})</Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => openItem()}>
          Add / edit structure
        </Button>
      </Box>
      {deleteHeadMutation.isError && <Alert severity="error" sx={{ mb: 2 }}>Could not delete this fee head. Fee heads with existing invoices are retained.</Alert>}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Class</TableCell>
              <TableCell>Fee head</TableCell>
              <TableCell>Installments</TableCell>
              <TableCell align="right">Annual total</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={5}>Loading…</TableCell></TableRow>}
            {items.map((item) => (
              <TableRow key={item.id}>
                <TableCell>{className(item.classId)}</TableCell>
                <TableCell>{headName(item.feeHeadId)}</TableCell>
                <TableCell>
                  {item.installments.map((i) => (
                    <Typography key={i.label} variant="body2">
                      {i.label}: ₹{i.amount.toLocaleString('en-IN')} (due {i.dueDate})
                    </Typography>
                  ))}
                </TableCell>
                <TableCell align="right">
                  ₹{item.installments.reduce((s, i) => s + i.amount, 0).toLocaleString('en-IN')}
                </TableCell>
                <TableCell align="right">
                  <Tooltip title="Edit">
                    <IconButton size="small" onClick={() => openItem(item)}><EditIcon fontSize="small" /></IconButton>
                  </Tooltip>
                  <Tooltip title="Delete">
                    <IconButton size="small" onClick={() => setDeletingItem(item)}><DeleteIcon fontSize="small" /></IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {/* New fee head dialog */}
      <Dialog open={headOpen} onClose={() => setHeadOpen(false)} maxWidth="xs" fullWidth>
        <form onSubmit={headForm.handleSubmit((v) => headMutation.mutate(v))}>
          <DialogTitle>New fee head</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            <TextField label="Name" error={!!headForm.formState.errors.name} helperText={headForm.formState.errors.name?.message} {...headForm.register('name')} />
            <Controller
              name="isRefundable"
              control={headForm.control}
              render={({ field }) => (
                <TextField select label="Refundable?" {...field} value={String(field.value)} onChange={(e) => field.onChange(e.target.value === 'true')}>
                  <MenuItem value="true">Yes</MenuItem>
                  <MenuItem value="false">No</MenuItem>
                </TextField>
              )}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setHeadOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={headMutation.isPending}>Create</Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Structure item dialog with dynamic installments */}
      <Dialog open={itemOpen} onClose={() => setItemOpen(false)} maxWidth="sm" fullWidth>
        <form onSubmit={itemForm.handleSubmit((v) => itemMutation.mutate(v))}>
          <DialogTitle>{editingItem ? 'Edit fee structure' : 'Add fee structure'}</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            <Controller
              name="classId"
              control={itemForm.control}
              render={({ field }) => (
                <TextField select label="Class" error={!!itemForm.formState.errors.classId} {...field}>
                  {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                </TextField>
              )}
            />
            <Controller
              name="feeHeadId"
              control={itemForm.control}
              render={({ field }) => (
                <TextField select label="Fee head" error={!!itemForm.formState.errors.feeHeadId} {...field}>
                  {heads.map((h) => <MenuItem key={h.id} value={h.id}>{h.name}</MenuItem>)}
                </TextField>
              )}
            />
            <Typography variant="subtitle2">Installments</Typography>
            {fields.map((f, i) => (
              <Box key={f.id} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                <TextField size="small" label="Label" {...itemForm.register(`installments.${i}.label`)} />
                <TextField size="small" label="Due date" type="date" slotProps={{ inputLabel: { shrink: true } }} {...itemForm.register(`installments.${i}.dueDate`)} />
                <TextField size="small" label="Amount" type="number" sx={{ width: 120 }} {...itemForm.register(`installments.${i}.amount`, { valueAsNumber: true })} />
                <IconButton size="small" onClick={() => remove(i)} disabled={fields.length === 1}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Box>
            ))}
            <Button size="small" startIcon={<AddIcon />} onClick={() => append({ label: '', dueDate: '', amount: 0 })} sx={{ alignSelf: 'flex-start' }}>
              Add installment
            </Button>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setItemOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={itemMutation.isPending}>Save</Button>
          </DialogActions>
        </form>
      </Dialog>

      <ConfirmDialog
        open={!!deletingHead}
        title="Delete fee head"
        message="Deleting this head also removes its class-wise fee structure. Continue?"
        loading={deleteHeadMutation.isPending}
        onConfirm={() => deletingHead && deleteHeadMutation.mutate(deletingHead)}
        onCancel={() => setDeletingHead(null)}
      />
      <ConfirmDialog
        open={!!deletingItem}
        title="Delete fee structure"
        message={`Delete ${deletingItem ? headName(deletingItem.feeHeadId) : ''} for ${deletingItem ? className(deletingItem.classId) : ''}?`}
        loading={deleteItemMutation.isPending}
        onConfirm={() => deletingItem && deleteItemMutation.mutate(deletingItem.id)}
        onCancel={() => setDeletingItem(null)}
      />
    </Box>
  )
}
