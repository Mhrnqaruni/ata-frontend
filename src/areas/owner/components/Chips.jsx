// The panel's chips: a task's outcome, a call's, a problem's kind, a cost that isn't an amount, and the outlined
// tags. Every status chip is filled and has an icon (design §3.13, §10 A11).
// Area: owner

import { Chip, Tooltip } from '@mui/material';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import ReplayRounded from '@mui/icons-material/ReplayRounded';
import PendingOutlined from '@mui/icons-material/PendingOutlined';
import HelpOutlineRounded from '@mui/icons-material/HelpOutlineRounded';
import BlockRounded from '@mui/icons-material/BlockRounded';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { FAILURES } from '../aiModels/fallbackWords';

const OUTCOMES = {
  done: { label: 'Done', color: 'success', icon: <CheckCircleOutlineRounded /> },
  failed: { label: 'Failed', color: 'error', icon: <ErrorOutlineRounded /> },
  partly_failed: { label: 'Partly failed', color: 'warning', icon: <WarningAmberRounded /> },
  slow: { label: 'Slow', color: 'warning', icon: <ScheduleRounded /> },
  recovered: {
    label: 'Recovered',
    color: 'default',
    icon: <ReplayRounded />,
    hint: 'The AI was busy or failed, and a second try or the fallback did it.',
  },
  running: { label: 'Running', color: 'default', icon: <PendingOutlined /> },
};

const KINDS = {
  failed: OUTCOMES.failed,
  partly_failed: OUTCOMES.partly_failed,
  slow: OUTCOMES.slow,
  data_gap: { label: 'Data gap', color: 'default', icon: <HelpOutlineRounded /> },
};

function StatusChip({ config, mst }) {
  const chip = (
    <Chip
      className="mst-status owner-chip"
      color={config.color}
      data-mst={mst}
      icon={config.icon}
      label={config.label}
      size="small"
    />
  );
  return config.hint ? <Tooltip title={config.hint}>{chip}</Tooltip> : chip;
}

export const OutcomeChip = ({ outcome }) => <StatusChip config={OUTCOMES[outcome] || OUTCOMES.done} />;

export const KindChip = ({ kind }) => <StatusChip config={KINDS[kind] || KINDS.data_gap} />;

// What one call did: answered, or why its answer wasn't used (Phase 1.70, design.md §5.6). An older call says no reason, so
// its error tells: busy, timed out, no reply, never sent or an error (§3.13's call outcomes).
export function callOutcome(call) {
  const label = FAILURES[call.failure]?.chip; // none: MST didn't send the call, and the rules below say so
  if (label) {
    const icon = call.failure === 'too_slow' ? <ScheduleRounded /> : <WarningAmberRounded />;
    return { label, color: 'warning', icon };
  }
  if (call.http_status === 429) return { label: 'AI busy (429)', color: 'warning', icon: <WarningAmberRounded /> };
  if (call.outcome === 'response') return { label: 'Answered', color: 'success', icon: <CheckCircleOutlineRounded /> };
  if (/timeout/i.test(call.error_type || ''))
    return { label: 'Timed out', color: 'warning', icon: <ScheduleRounded /> };
  if (call.outcome === 'outcome_unknown' || call.cost_status === 'unknown') {
    return { label: 'No reply', color: 'warning', icon: <HelpOutlineRounded /> };
  }
  if (call.cost_status === 'free' && !call.http_status)
    return { label: 'Not sent', color: 'default', icon: <BlockRounded /> };
  return { label: 'Error', color: 'error', icon: <ErrorOutlineRounded /> };
}

export const CallChip = ({ call }) => <StatusChip config={callOutcome(call)} />;

// A cost cell that has no amount: refused or never sent, sent with no reply, or no price for the model.
const COSTS = {
  free: { label: 'No cost', hint: 'Refused or never sent, so it cost nothing.' },
  unknown: { label: 'Cost unknown', hint: "Sent, but no reply came back, so the cost can't be known." },
  no_price: { label: 'No price', hint: 'No price is set for this model.' },
};

export function CostNote({ status }) {
  const note = COSTS[status];
  if (!note) return null;
  return (
    <Tooltip title={note.hint}>
      <span className="owner-cost-note" data-warn={status === 'free' ? undefined : 'true'}>
        {note.label}
      </span>
    </Tooltip>
  );
}

// An outlined tag: "Filled in", "Quick" or "Not in class"; `tone` accent, for "Recommended" only, is filled softly.
export function Tag({ children, hint, tone }) {
  const tag = <Chip className="owner-tag" data-tone={tone} label={children} size="small" variant="outlined" />;
  return hint ? <Tooltip title={hint}>{tag}</Tooltip> : tag;
}

export const FilledInTag = () => <Tag hint="Filled in from older records. It may be incomplete.">Filled in</Tag>;
export const FallbackTag = () => <Tag hint="The main AI couldn't do it, so the fallback did.">Fallback</Tag>;
export const OLDER = 'Older record'; // its job isn't certain, so it keeps its old name (Phase 1.70)
export const OlderTag = () => <Tag hint="From before jobs were recorded.">{OLDER}</Tag>;

// A part's state on System health (Phase 1.69, design.md §5, §6), and an AI's (Phase 1.70, design.md §3.2). Unknown isn't
// down, so "Couldn't check" is grey; so is what needs nothing from the owner, because the other AI does the work.
const PARTS = {
  ok: { label: 'Working', color: 'success', icon: <CheckCircleOutlineRounded /> },
  warning: { label: 'Warning', color: 'warning', icon: <WarningAmberRounded /> },
  down: { label: 'Down', color: 'error', icon: <ErrorOutlineRounded /> },
  unknown: { label: "Couldn't check", color: 'default', icon: <HelpOutlineRounded /> },
  partly: { label: 'Partly working', color: 'default', icon: <InfoOutlined /> },
  not_answering: { label: 'Not answering', color: 'default', icon: <InfoOutlined /> },
  info: { label: 'Info', color: 'default', icon: <InfoOutlined /> },
  off: { label: 'Off', color: 'default', icon: <BlockRounded /> },
};

export const PartChip = ({ state }) => <StatusChip config={PARTS[state] || PARTS.unknown} />;
