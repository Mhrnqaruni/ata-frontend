// The payments chip at the top of Plans: "Payments: off", "test" or "live", read only (design §3.12). Filled, with an
// icon, as every status chip in the panel is.
// Area: owner

import { Chip } from '@mui/material';
import CreditCardOffOutlined from '@mui/icons-material/CreditCardOffOutlined';
import CreditCardOutlined from '@mui/icons-material/CreditCardOutlined';
import ScienceOutlined from '@mui/icons-material/ScienceOutlined';
import { PAYMENTS } from './billingWords';

const MODES = {
  off: { color: 'default', icon: <CreditCardOffOutlined /> },
  test: { color: 'warning', icon: <ScienceOutlined /> },
  live: { color: 'success', icon: <CreditCardOutlined /> },
};

export default function PaymentsChip({ mode }) {
  const config = MODES[mode];
  if (!config) return null;
  return (
    <Chip
      className="mst-status owner-chip"
      color={config.color}
      data-mst="owner-payments"
      icon={config.icon}
      label={PAYMENTS[mode]}
      size="small"
    />
  );
}
