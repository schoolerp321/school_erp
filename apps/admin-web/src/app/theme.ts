import { createTheme } from '@mui/material'

export const theme = createTheme({
  palette: {
    background: { default: '#f4f6fb', paper: '#fff' },
    primary: { main: '#3d48ae', dark: '#29348c', light: '#eef0ff' },
    secondary: { main: '#08786e' },
    text: { primary: '#18233e', secondary: '#526078' },
    divider: '#e1e6f0',
  },
  typography: {
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    h4: { fontSize: 'clamp(1.55rem, 2.8vw, 2rem)', fontWeight: 750, letterSpacing: '-0.035em' },
    h5: { fontWeight: 720, letterSpacing: '-0.025em' },
    h6: { fontWeight: 700, letterSpacing: '-0.015em' },
    button: { textTransform: 'none', fontWeight: 650 },
  },
  shape: { borderRadius: 10 },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiCard: { defaultProps: { variant: 'outlined' } },
    MuiPaper: { defaultProps: { elevation: 0 } },
    MuiTableContainer: { styleOverrides: { root: { border: '1px solid #e1e6f0', borderRadius: 10 } } },
    MuiTableCell: {
      styleOverrides: {
        head: { backgroundColor: '#f0f3fa', color: '#37445e', fontWeight: 700, whiteSpace: 'nowrap' },
        root: { padding: '12px 16px' },
      },
    },
    MuiTabs: {
      defaultProps: { variant: 'scrollable', scrollButtons: 'auto', allowScrollButtonsMobile: true },
      styleOverrides: { root: { borderBottom: '1px solid #e1e6f0' } },
    },
    MuiTab: { styleOverrides: { root: { minHeight: 48, textTransform: 'none', fontWeight: 650 } } },
  },
})
