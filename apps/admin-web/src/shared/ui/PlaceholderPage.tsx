import { Box, Typography } from '@mui/material'

export function PlaceholderPage({ title }: { title: string }) {
  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        {title}
      </Typography>
      <Typography color="text.secondary">
        This module is not built yet — coming in a later phase.
      </Typography>
    </Box>
  )
}
