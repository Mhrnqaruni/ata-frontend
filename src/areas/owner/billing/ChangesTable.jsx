// The record of owner changes as a table (design §3.12, R39): when in UK time, who, what, which account, "Before →
// After" and why. The Owner actions page lists every change; an account's page shows its own latest.
// Area: owner

import OwnerTable from '../components/OwnerTable';
import { changeLabel } from './billingWords';
import { changeLines } from './changeWords';
import { ukTime } from './ukTime';

// What changed, a few short lines: "Ends on 31 Dec → 15 Jan".
function BeforeAfter({ change }) {
  const { shown, more } = changeLines(change.before, change.after);
  if (!shown.length) return <span className="owner-dash">—</span>;
  return (
    <span className="owner-changes">
      {shown.map((line) => (
        <span className="owner-change-line" key={line.key}>
          <b>{line.key}</b> {line.from} → {line.to}
        </span>
      ))}
      {more ? <span className="owner-sub">and {more} more</span> : null}
    </span>
  );
}

export function changeColumns({ account = false } = {}) {
  return [
    { key: 'at', label: 'When (UK time)', className: 'owner-pin', render: (change) => ukTime(change.at) },
    { key: 'who', label: 'Who', render: (change) => change.owner_email || '—' },
    { key: 'action', label: 'Action', render: (change) => changeLabel(change.action) },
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
