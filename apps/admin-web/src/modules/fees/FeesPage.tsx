import { useSearchParams } from 'react-router-dom'
import { Box, Tab, Tabs, Typography } from '@mui/material'
import { FeeStructureTab } from './FeeStructureTab'
import { FeeCollectionTab } from './FeeCollectionTab'
import { TransactionsTab } from './TransactionsTab'
import { RefundsTab } from './RefundsTab'

const TABS = [
  { value: 'structure', label: 'Fee structure' },
  { value: 'collection', label: 'Fee collection' },
  { value: 'transactions', label: 'Transactions' },
  { value: 'refunds', label: 'Refunds' },
]

export function FeesPage() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.find((item) => item.value === params.get('tab'))?.value ?? 'structure'
  return (
    <Box>
      <Typography variant="h4" gutterBottom>Fees</Typography>
      <Tabs aria-label="Fee views" value={tab} onChange={(_, value: string) => setParams({ tab: value })} sx={{ mb: 3 }}>
        {TABS.map((t) => <Tab key={t.value} value={t.value} label={t.label} />)}
      </Tabs>
      {tab === 'structure' && <FeeStructureTab />}
      {tab === 'collection' && <FeeCollectionTab />}
      {tab === 'transactions' && <TransactionsTab />}
      {tab === 'refunds' && <RefundsTab />}
    </Box>
  )
}
