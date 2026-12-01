import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Alert, Box, Card, CardContent, Typography } from '@mui/material'
import { createApplication } from './api'
import { ApplicationForm } from './ApplicationForm'

export function NewApplicationPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const createMutation = useMutation({
    mutationFn: createApplication,
    onSuccess: (app) => {
      queryClient.invalidateQueries({ queryKey: ['applications'] })
      queryClient.invalidateQueries({ queryKey: ['application-summary'] })
      queryClient.invalidateQueries({ queryKey: ['applications-report'] })
      if ('id' in app) navigate(`/admissions/${app.id}`)
    },
  })

  return (
    <Box sx={{ maxWidth: 760 }}>
      <Typography variant="h4" gutterBottom>New walk-in application</Typography>
      <Typography variant="body2" color="text.secondary" gutterBottom>
        Enter the student and guardian details for an in-person application.
      </Typography>
      {createMutation.isError && <Alert severity="error" sx={{ my: 2 }}>Could not submit the application. Review the details and try again.</Alert>}
      <Card sx={{ mt: 2 }}>
        <CardContent sx={{ p: 3 }}>
          <ApplicationForm
            defaultSource="offline"
            submitting={createMutation.isPending}
            onSubmit={(v) => createMutation.mutate(v)}
          />
        </CardContent>
      </Card>
    </Box>
  )
}
