import { useState } from 'react'
import { Box, Tab, Tabs, Typography } from '@mui/material'
import { AcademicYearsTab } from './AcademicYearsTab'
import { ClassesTab } from './ClassesTab'
import { SubjectsTab } from './SubjectsTab'

const TABS = ['Academic Years', 'Classes & Sections', 'Subjects'] as const

export function AcademicsPage() {
  const [tab, setTab] = useState(0)

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Academics
      </Typography>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }}>
        {TABS.map((t) => (
          <Tab key={t} label={t} />
        ))}
      </Tabs>
      {tab === 0 && <AcademicYearsTab />}
      {tab === 1 && <ClassesTab />}
      {tab === 2 && <SubjectsTab />}
    </Box>
  )
}
