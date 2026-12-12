// The selection row of a list with ticks (Phase 1.63, design.md §2, §3.3–3.4, §6): at rest a master checkbox and
// "Select all"; with rows ticked, the quiz library's bar look, "3 selected", the page's actions and × to clear.
// Area: platform

import { Box, Checkbox, IconButton, Tooltip, Typography } from '@mui/material';
import CloseRounded from '@mui/icons-material/CloseRounded';

/**
 * It takes the place of a row that's already there, and is 40 px in both states, so the list doesn't move.
 * @param {object} props.selection - useSelection's answer (chosen, all, some, toggleAll, clear)
 * @param {object} props.words - { selectAll, selected(n), selectedBar, clearSelection, tooMany }
 * @param {number} [props.cap] - above this many ticked, the actions give way to `words.tooMany`
 * @param {React.ReactNode} props.children - the bar's actions
 * @param {React.ReactNode} [props.end] - what the resting row shows at its right end, such as the list's count
 */
export default function SelectionBar({ selection, words, cap = Infinity, children, end = null, sx }) {
  const count = selection.chosen.length;
  const ticked = count > 0;
  return (
    <Box
      aria-label={ticked ? words.selectedBar : undefined}
      role={ticked ? 'toolbar' : undefined}
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: 0.5,
        minHeight: 40,
        p: '0 4px 0 18px',
        borderRadius: '12px',
        bgcolor: ticked ? 'var(--mst-accent-tint)' : 'transparent',
        ...sx,
      }}
    >
      <Checkbox
        checked={selection.all}
        data-mst="select-all"
        indeterminate={selection.some}
        inputProps={{ 'aria-label': words.selectAll }}
        onChange={selection.toggleAll}
      />
      <Typography
        aria-live="polite"
        sx={{
          flex: { xs: ticked ? 1 : 'none', sm: 'none' },
          mr: 1,
          fontSize: 14,
          fontWeight: ticked ? 600 : 500,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {ticked ? words.selected(count) : words.selectAll}
      </Typography>
      {ticked ? (
        <>
          {/* On a phone the actions take a second line, and the count and × stay on the first (§3.3). */}
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 0.5,
              order: { xs: 3, sm: 0 },
              width: { xs: '100%', sm: 'auto' },
              // Both actions on one line at 390 (QD-B2-1); the theme's 18 px stays on wider screens.
              '@media (max-width: 599px)': { '& .MuiButton-root': { px: 1 } },
            }}
          >
            {count > cap ? (
              <Typography sx={{ fontSize: 14, color: 'var(--mst-ink-2)', py: 1 }}>{words.tooMany}</Typography>
            ) : (
              children
            )}
          </Box>
          <Tooltip title={words.clearSelection}>
            <IconButton
              aria-label={words.clearSelection}
              data-mst="clear-selection"
              onClick={selection.clear}
              sx={{ ml: 'auto' }}
            >
              <CloseRounded />
            </IconButton>
          </Tooltip>
        </>
      ) : (
        end
      )}
    </Box>
  );
}
