// Plans' "Not on sale" chip, after a plan's name when it has a price it can't be bought at (design §3.6). Muted, filled
// and with an icon, as every status chip in the panel is.
// Area: owner

import { Chip } from '@mui/material';
import RemoveShoppingCartOutlined from '@mui/icons-material/RemoveShoppingCartOutlined';

export default function NotOnSaleChip() {
  return (
    <Chip
      className="mst-status owner-chip"
      color="default"
      data-mst="owner-plan-not-on-sale"
      icon={<RemoveShoppingCartOutlined />}
      label="Not on sale"
      size="small"
    />
  );
}
