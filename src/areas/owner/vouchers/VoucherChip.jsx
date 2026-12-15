// A voucher's state as the panel's filled chip with an icon (design.md §3.6): "Can be used" in the ok tone; switched
// off, used up and past its date are neutral. The server's clock decides the state (design.md §8.3).
// Area: owner

import { Chip } from '@mui/material';
import BlockRounded from '@mui/icons-material/BlockRounded';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import DoneAllRounded from '@mui/icons-material/DoneAllRounded';
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined';
import { STATE_WORDS } from './voucherWords';

const ICONS = {
  usable: <CheckCircleOutlineRounded />,
  off: <BlockRounded />,
  used_up: <DoneAllRounded />,
  expired: <EventBusyOutlined />,
};

export default function VoucherChip({ state }) {
  return (
    <Chip
      className="mst-status owner-chip"
      color={state === 'usable' ? 'success' : 'default'}
      icon={ICONS[state] || ICONS.off}
      label={STATE_WORDS[state] || state}
      size="small"
    />
  );
}
