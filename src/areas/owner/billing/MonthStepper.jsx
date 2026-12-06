// A month stepper for a page that shows one month (design §3.12): the month in words, with a step to the month before
// and, unless it is this month, to the one after. The page keeps the month in its address.
// Area: owner

import { IconButton, Tooltip } from '@mui/material';
import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import { hasNextMonth, monthLabel, shiftMonth } from './months';

export default function MonthStepper({ month, onChange }) {
  return (
    <div aria-label="Month" className="owner-month" role="group">
      <Tooltip title="Previous month">
        <IconButton aria-label="Previous month" onClick={() => onChange(shiftMonth(month, -1))} size="small">
          <ChevronLeftRounded />
        </IconButton>
      </Tooltip>
      <span aria-live="polite" className="owner-month-name">
        {monthLabel(month)}
      </span>
      <Tooltip title="Next month">
        <span>
          <IconButton
            aria-label="Next month"
            disabled={!hasNextMonth(month)}
            onClick={() => onChange(shiftMonth(month, 1))}
            size="small"
          >
            <ChevronRightRounded />
          </IconButton>
        </span>
      </Tooltip>
    </div>
  );
}
