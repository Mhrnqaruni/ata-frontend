// The admin panel's navigation, in one list: a new section is one more entry here (R24; design §3.0, §3.15).
// Area: owner

import SpaceDashboardOutlined from '@mui/icons-material/SpaceDashboardOutlined';
import PeopleOutline from '@mui/icons-material/PeopleOutline';
import ApartmentOutlined from '@mui/icons-material/ApartmentOutlined';
import GradingOutlined from '@mui/icons-material/GradingOutlined';
import DataUsageOutlined from '@mui/icons-material/DataUsageOutlined';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';
import QueryStatsOutlined from '@mui/icons-material/QueryStatsOutlined';
import PersonSearchOutlined from '@mui/icons-material/PersonSearchOutlined';
import SpeedOutlined from '@mui/icons-material/SpeedOutlined';
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined';
import ManageHistoryOutlined from '@mui/icons-material/ManageHistoryOutlined';
import ConfirmationNumberOutlined from '@mui/icons-material/ConfirmationNumberOutlined';
import MonitorHeartOutlined from '@mui/icons-material/MonitorHeartOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';

export const OWNER_SECTIONS = [
  {
    label: null,
    items: [
      { text: 'Overview', icon: SpaceDashboardOutlined, path: '/owner', exact: true },
      { text: 'Needs attention', icon: ReportProblemOutlined, path: '/owner/problems' },
      // Phase 1.69 (design.md §3.1): the health checker's report, third in the first group.
      { text: 'System health', icon: MonitorHeartOutlined, path: '/owner/health' },
    ],
  },
  {
    label: 'People',
    items: [
      { text: 'Users', icon: PeopleOutline, path: '/owner/users' },
      { text: 'Organizations', icon: ApartmentOutlined, path: '/owner/organizations' },
    ],
  },
  {
    label: 'Usage',
    items: [
      { text: 'Assessments', icon: GradingOutlined, path: '/owner/assessments' },
      { text: 'AI use', icon: DataUsageOutlined, path: '/owner/ai' },
      { text: 'AI models', icon: TuneOutlined, path: '/owner/ai-models' }, // Phase 1.70 (design.md §3.1)
    ],
  },
  {
    label: 'Billing',
    items: [
      // Plan settings is the button in Plans' header, so the Plans item stays current there.
      { text: 'Plans', icon: WorkspacePremiumOutlined, path: '/owner/plans', also: ['/owner/plan-settings'] },
      // Phase 1.67 (design.md §3.6): the vouchers, with the ticket icon the teacher's "Use a voucher" has.
      { text: 'Vouchers', icon: ConfirmationNumberOutlined, path: '/owner/vouchers' },
      { text: 'Business', icon: QueryStatsOutlined, path: '/owner/business' },
      { text: 'Sign-ups to check', icon: PersonSearchOutlined, path: '/owner/signups' },
      { text: 'Low on credits', icon: SpeedOutlined, path: '/owner/over-fair-use' }, // the old address, so links work
      { text: 'Billing problems', icon: ReceiptLongOutlined, path: '/owner/billing-problems' },
    ],
  },
];

// At the panel's foot, above the account button: the record of the owner's changes, beside the record of looks.
export const OWNER_ACTIONS_SECTION = { text: 'Owner actions', icon: ManageHistoryOutlined, path: '/owner/changes' };
export const ACCESS_SECTION = { text: 'Access record', icon: HistoryOutlined, path: '/owner/access' };
export const FOOT_SECTIONS = [OWNER_ACTIONS_SECTION, ACCESS_SECTION];

const under = (pathname, path) => pathname === path || pathname.startsWith(`${path}/`);

// Whether an item is the current page: its own path, a page under it, or one of its `also` paths (Overview only on its own).
export const isCurrent = (pathname, item) =>
  item.exact ? pathname === item.path : [item.path, ...(item.also || [])].some((path) => under(pathname, path));
