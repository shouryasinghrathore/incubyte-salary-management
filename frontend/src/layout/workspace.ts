import BarChartOutlined from '@mui/icons-material/BarChartOutlined'
import DashboardOutlined from '@mui/icons-material/DashboardOutlined'
import GroupOutlined from '@mui/icons-material/GroupOutlined'
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined'

export const overview = { path: '/', label: 'Overview', icon: DashboardOutlined }

export const workflows = [
  {
    path: '/employees',
    label: 'Employees',
    icon: GroupOutlined,
    description: 'Manage employee profiles and review salary history.',
  },
  {
    path: '/analytics',
    label: 'Analytics',
    icon: BarChartOutlined,
    description: 'Review compensation by currency, department and country.',
  },
  {
    path: '/csv',
    label: 'CSV workflows',
    icon: UploadFileOutlined,
    description: 'Import employee and salary records or export filtered data.',
  },
] as const
