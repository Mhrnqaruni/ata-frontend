// What shows under a first message that didn't go (Phase 1.64, R6; design §3.7): "Not sent.", the server's reason when
// it gave one, and Try again, which sends the same bubble again.
// Area: chat

import { Box, Button } from '@mui/material';

const NotSent = ({ reason, onRetry }) => (
  <Box
    role="alert"
    sx={{
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'flex-end',
      columnGap: '8px',
      mt: '4px',
      fontSize: '14px',
      lineHeight: '20px',
      color: 'var(--mst-ink-2)',
    }}
  >
    <span style={{ color: 'var(--mst-error)', fontWeight: 500 }}>Not sent.</span>
    {reason ? <span>{reason}</span> : null}
    <Button onClick={onRetry} size="small" variant="text">
      Try again
    </Button>
  </Box>
);

export default NotSent;
