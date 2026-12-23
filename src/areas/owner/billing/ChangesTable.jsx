// The record of owner changes as a table (design §3.12, R39): when in UK time, who, what, which account, "Before →
// After" and why. The Owner actions page lists every change; an account's page shows its own latest.
// Area: owner

import OwnerTable from '../components/OwnerTable';
import { changeLabel } from './billingWords';
import { changeItems, wholeNames } from './changeWords';
import { ukTime } from './ukTime';

const SHOWN = 3; // three lines, then "and N more" (design §3.18)

// A line's words after its label. The names of two AI models get a line of their own (Phase 1.70).
function Value({ line }) {
  const value = line.text.slice(line.key.length + 2);
  return line.path.startsWith('ai_') ? <span className="owner-change-names">{wholeNames(value)}</span> : value;
}

// What changed, in SOT-4's words, the label in bold: "Ends on 31 Dec → 15 Jan", "Extra credits +2,000, until 31 Dec".
function BeforeAfter({ change }) {
  const lines = changeItems(change.before, change.after);
  if (!lines.length) return <span className="owner-dash">—</span>;
  return (
    <span className="owner-changes">
      {lines.slice(0, SHOWN).map((line) => (
        <span className="owner-change-line" key={line.path}>
          <b>{line.key}</b> <Value line={line} />
        </span>
      ))}
      {lines.length > SHOWN ? <span className="owner-sub">and {lines.length - SHOWN} more</span> : null}
    </span>
  );
}

export function changeColumns({ account = false } = {}) {
  return [
    { key: 'at', label: 'When (UK time)', className: 'owner-pin', render: (change) => ukTime(change.at) },
    { key: 'who', label: 'Who', render: (change) => change.owner_email || '—' },
    {
      key: 'action',
      label: 'Action',
      className: 'owner-name-cell owner-fit', // in full: "Switched Claude on or off"
      render: (change) => changeLabel(change.action),
    },
    ...(account
      ? [{ key: 'account', label: 'Account', render: (change) => change.target_label || change.target_id }]
      : []),
    {
      key: 'change',
      label: 'Before → After',
      className: 'owner-wrap',
      render: (change) => <BeforeAfter change={change} />,
    },
    { key: 'reason', label: 'Reason', className: 'owner-wrap', render: (change) => change.reason },
  ];
}

// Owner changes on one account, newest first, with no paging: the account's page shows its latest.
export default function ChangesTable({ changes }) {
  return (
    <OwnerTable
      columns={changeColumns()}
      empty="No owner actions on this account yet."
      label="Owner actions on this account"
      rowKey={(change) => change.id}
      rows={changes}
    />
  );
}
