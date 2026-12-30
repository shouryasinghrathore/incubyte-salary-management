import AccountBalanceWalletOutlined from '@mui/icons-material/AccountBalanceWalletOutlined'
import { Box, Stack, Typography } from '@mui/material'

export function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <Stack direction="row" alignItems="center" spacing={1.25}>
      <Box sx={{
        display: 'grid', placeItems: 'center', width: 38, height: 38, borderRadius: '11px',
        bgcolor: inverse ? '#4338CA' : 'primary.main', color: 'white', flexShrink: 0,
      }}>
        <AccountBalanceWalletOutlined fontSize="small" aria-hidden="true" />
      </Box>
      <Typography sx={{ fontWeight: 680, letterSpacing: '-0.035em', lineHeight: 1.15 }}>
        Salary Management
      </Typography>
    </Stack>
  )
}
