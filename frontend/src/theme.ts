import { createTheme } from '@mui/material/styles'

export const theme = createTheme({
  palette: {
    primary: { main: '#4F46E5', dark: '#3730A3', light: '#EEF2FF' },
    background: { default: '#F8FAFC', paper: '#FFFFFF' },
    text: { primary: '#0F172A', secondary: '#475569' },
    divider: '#E2E8F0',
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: '"Inter Variable", Inter, system-ui, sans-serif',
    h1: { fontSize: 'clamp(1.85rem, 4vw, 2.5rem)', fontWeight: 680, letterSpacing: '-0.055em', lineHeight: 1.14 },
    h2: { fontSize: '1.25rem', fontWeight: 650, letterSpacing: '-0.035em' },
    body1: { lineHeight: 1.65 },
    body2: { lineHeight: 1.6 },
    button: { textTransform: 'none', fontWeight: 630 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        '*, *::before, *::after': { boxSizing: 'border-box' },
        ':focus-visible, .Mui-focusVisible': { outline: '2px solid #4F46E5', outlineOffset: 3 },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { minHeight: 42, paddingInline: 15 },
        outlined: { borderColor: '#CBD5E1' },
      },
    },
    MuiIconButton: { defaultProps: { size: 'medium' } },
    MuiPaper: { defaultProps: { elevation: 0 } },
  },
})
