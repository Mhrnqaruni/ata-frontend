// The list's copy button (design.md §3.6): 32 px, "Copy code", saying "Copied" for 2 s. Its click is marked as
// handled, so the row under it doesn't open the voucher's page (OwnerTable checks defaultPrevented).
// Area: owner

import { useState } from 'react';
import { IconButton, Tooltip } from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import useCopy from './useCopy';
import { PAGE } from './voucherWords';

export default function CopyCodeButton({ code }) {
  const { copied, copy } = useCopy();
  const [hover, setHover] = useState(false); // the tooltip shows on hover or focus, and while it says "Copied"
  const label = copied ? PAGE.copied : PAGE.copyCode;
  return (
    <Tooltip
      onClose={() => setHover(false)}
      onOpen={() => setHover(true)}
      open={hover || Boolean(copied)}
      title={label}
    >
      <IconButton
        aria-label={label}
        className="owner-voucher-copy"
        onClick={(event) => {
          event.preventDefault();
          copy('code', code);
        }}
      >
        {copied ? <CheckRounded /> : <ContentCopyRounded />}
      </IconButton>
    </Tooltip>
  );
}
