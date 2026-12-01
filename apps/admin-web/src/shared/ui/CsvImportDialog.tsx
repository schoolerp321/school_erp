import { useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  List,
  ListItem,
  Typography,
} from '@mui/material'

interface CsvImportDialogProps<TRow> {
  open: boolean
  title: string
  columns: string[] // canonical field names; extra columns are ignored
  templateName: string // file name offered for template download
  parseRow: (record: Record<string, string>, index: number) => TRow | string
  onImport: (rows: TRow[]) => Promise<number>
  onClose: () => void
}

// Minimal CSV parser — handles commas, quotes and \n inside quoted fields.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let field = ''
  let row: string[] = []
  let inQuotes = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else inQuotes = false
      } else field += c
    } else if (c === '"') inQuotes = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      field = ''
      if (row.length > 1 || row[0] !== '') rows.push(row)
      row = []
    } else field += c
  }
  if (inQuotes) throw new Error('A quoted value was not closed.')
  row.push(field)
  if (row.length > 1 || row[0] !== '') rows.push(row)
  return rows
}

export function CsvImportDialog<TRow>({
  open,
  title,
  columns,
  templateName,
  parseRow,
  onImport,
  onClose,
}: CsvImportDialogProps<TRow>) {
  const [fileName, setFileName] = useState<string | null>(null)
  const [rows, setRows] = useState<TRow[]>([])
  const [errors, setErrors] = useState<string[]>([])
  const [reading, setReading] = useState(false)
  const [importError, setImportError] = useState(false)
  const [importing, setImporting] = useState(false)
  const [done, setDone] = useState<number | null>(null)

  const template = useMemo(() => columns.join(',') + '\n', [columns])

  const reset = () => {
    setFileName(null)
    setRows([])
    setErrors([])
    setDone(null)
    setImportError(false)
  }

  const handleFile = async (file: File) => {
    reset()
    setFileName(file.name)
    setReading(true)
    let parsed: string[][]
    try {
      parsed = parseCsv(await file.text())
    } catch {
      setErrors(['Could not read the CSV. Check the file formatting and choose it again.'])
      return
    } finally {
      setReading(false)
    }
    if (parsed.length < 2) {
      setErrors(['File has no data rows.'])
      return
    }
    const header = parsed[0].map((h) => h.trim().toLowerCase())
    if (new Set(header).size !== header.length) {
      setErrors(['The CSV contains duplicate column names.'])
      return
    }
    const missing = columns.filter((c) => !header.includes(c.toLowerCase()))
    if (missing.length) {
      setErrors([`Missing required columns: ${missing.join(', ')}`])
      return
    }
    const errs: string[] = []
    const good: TRow[] = []
    const seen = new Set<string>()
    parsed.slice(1).forEach((cells, i) => {
      if (cells.length !== header.length) {
        errs.push(`Record ${i + 1}: expected ${header.length} columns, found ${cells.length}`)
        return
      }
      const record = Object.fromEntries(columns.map((column) => [column, cells[header.indexOf(column.toLowerCase())].trim()]))
      const key = JSON.stringify(record)
      if (seen.has(key)) {
        errs.push(`Row ${i + 2}: duplicate row skipped`)
        return
      }
      seen.add(key)
      const result = parseRow(record, i + 2)
      if (typeof result === 'string') errs.push(`Row ${i + 2}: ${result}`)
      else good.push(result)
    })
    setRows(good)
    setErrors(errs)
  }

  const handleImport = async () => {
    setImportError(false)
    setImporting(true)
    try {
      setDone(await onImport(rows))
    } catch {
      setImportError(true)
    } finally {
      setImporting(false)
    }
  }

  return (
    <Dialog open={open} onClose={reading || importing ? undefined : () => { reset(); onClose() }} maxWidth="sm" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
        <Typography variant="body2" color="text.secondary">
          Expected columns: <code>{columns.join(', ')}</code>.{' '}
          <Link
            component="button"
            onClick={() => {
              const blob = new Blob([template], { type: 'text/csv' })
              const a = document.createElement('a')
              a.href = URL.createObjectURL(blob)
              a.download = templateName
              a.click()
              setTimeout(() => URL.revokeObjectURL(a.href), 1000)
            }}
          >
            Download template
          </Link>
        </Typography>

        <Button variant="outlined" component="label" disabled={reading || importing}>
          {fileName ?? 'Choose CSV file'}
          <input
            hidden
            type="file"
            accept=".csv,text/csv"
            disabled={reading || importing}
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void handleFile(file)
            }}
          />
        </Button>

        {reading && <Alert severity="info">Reading CSV…</Alert>}
        {importError && <Alert severity="error">Could not confirm the import. Review existing records before retrying.</Alert>}
        {rows.length > 0 && done === null && (
          <Alert severity="success">{rows.length} row(s) ready to import.</Alert>
        )}
        {errors.length > 0 && (
          <Alert severity="warning">
            <Box sx={{ maxHeight: 180, overflow: 'auto' }}>
              <Typography variant="subtitle2" gutterBottom>
                {errors.length} issue(s):
              </Typography>
              <List dense disablePadding>
                {errors.slice(0, 50).map((e, i) => (
                  <ListItem key={i} disablePadding sx={{ fontSize: 13 }}>
                    {e}
                  </ListItem>
                ))}
                {errors.length > 50 && (
                  <ListItem disablePadding sx={{ fontSize: 13 }}>
                    …and {errors.length - 50} more
                  </ListItem>
                )}
              </List>
            </Box>
          </Alert>
        )}
        {done !== null && <Alert severity="success">Imported {done} record(s).</Alert>}
      </DialogContent>
      <DialogActions>
        <Button disabled={reading || importing} onClick={() => { reset(); onClose() }}>Close</Button>
        <Button
          variant="contained"
          disabled={!rows.length || reading || importing || done !== null}
          onClick={handleImport}
        >
          {importing ? 'Importing…' : rows.length ? `Import (${rows.length})` : 'Import'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
