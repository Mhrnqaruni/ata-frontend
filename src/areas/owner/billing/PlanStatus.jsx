// A plan's status as a small chip: an outlined tag for an ordinary one, and a filled one with an icon where the owner
// should look (a payment failing, a cancelled or ended plan), as every status chip in the panel is.
// Area: owner

import { Chip } from '@mui/material';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { Tag } from '../components/Chips';
import { statusLabel } from './billingWords';

const WATCH = {
  past_due: 'warning',
  payment_failing: 'warning',
  cancelled: 'warning',
  ended: 'default',
  lapsed: 'default',
};

export default function PlanStatus({ status }) {
  if (!status) return <span className="owner-dash">—</span>;
  const color = WATCH[status];
  if (!color) return <Tag>{statusLabel(status)}</Tag>;
  return (
    <Chip
      className="mst-status owner-chip"
      color={color}
      icon={<WarningAmberRounded />}
      label={statusLabel(status)}
      size="small"
    />
  );
}
