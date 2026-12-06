// A quiz row's state (Phase 1.47 R12; Phase 1.52 L1, design.md §3.2): a dot and its word, with the state's tooltip. Live
// now (pulsing) and open homework are a filled green dot; every other state is a hollow neutral ring.
// Area: quizzes

import { Box, Tooltip } from '@mui/material';
import { STATES } from '../words';

// A running state's dot is filled in its tone (green); the others fall back to a hollow ring in the quiet ink.
const FILLED = { ok: 'var(--mst-ok)' };
const RING = { background: 'transparent', border: '1.5px solid var(--mst-ink-3)', boxSizing: 'border-box' };

// status: rows.js's rowStatus ({ state, text }) or null; tip: false is a phone's second line, where open homework stays
// on one line ("Homework open · due Fri 20 Nov"); with the tooltip (the table) the due date takes a second line of its own.
export default function RowStatus({ status, tip = true }) {
  if (!status) return null;
  const known = STATES[status.state];
  const filled = FILLED[known.tone];
  const [word, ...rest] = tip ? status.text.split(' · ') : [status.text];
  const body = (
    <Box
      component="span"
      data-state={status.state}
      sx={{
        display: 'inline-flex',
        alignItems: 'flex-start',
        gap: '6px',
        minWidth: 0,
        fontSize: 12,
        lineHeight: '16px',
        fontWeight: 600,
        color: 'var(--mst-ink-2)',
      }}
    >
      <Box
        component="span"
        aria-hidden="true"
        className="mst-dot"
        data-pulse={known.pulse ? 'true' : undefined}
        sx={{ width: 8, height: 8, mt: '4px', flex: 'none', color: filled, ...(filled ? null : RING) }}
      />
      <Box component="span" sx={{ minWidth: 0 }}>
        {word}
        {rest.length ? (
          <Box component="span" sx={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--mst-ink-3)' }}>
            {rest.join(' · ')}
          </Box>
        ) : null}
      </Box>
    </Box>
  );
  return tip ? <Tooltip title={known.tip}>{body}</Tooltip> : body;
}
