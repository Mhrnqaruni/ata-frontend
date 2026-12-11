// The tables of an account's Plan section (design §3.12, R38): this period's use, the limits in force, the overrides
// (the whole space's, and one member's, which wins), the grants, an organisation's members, and the plan's history.
// Area: owner

import OwnerTable from '../components/OwnerTable';
import { count } from '../format';
import { periodLabel, unitLabel } from './billingWords';
import { periodLines } from './ownerCredits';
import { historyWords } from './planWords';
import { ukDay, ukTime } from './ukTime';

const number = (value) => count(value === null || value === undefined ? value : Number(value));
const limit = (value) => (value === null || value === undefined ? 'No limit' : count(value));
const until = (value) => (value ? ukDay(value) : 'No end');
const who = (row) => `${row.created_by || '—'}, ${ukDay(row.created_at)}`;
const CAUSES = { system: 'System', stripe: 'Stripe', owner: 'Owner', user: 'The account' };
const COSTLY = ['script', 'assessment', 'feedback_document', 'quiz_ai'];

// `creditRow` is a teacher's credits row: with it, the caption follows the credit period (ownerCredits.periodLines).
// `head` is an organisation's credits line, which sits at the top of this card (design §3.9).
export function UsageTable({ usage, creditRow, head }) {
  return (
    <OwnerTable
      caption={periodLines(usage, creditRow).map((line) => (
        <span className="owner-caption-line" key={line}>
          {line}
        </span>
      ))}
      columns={[
        { key: 'unit', label: 'Unit', className: 'owner-pin', render: (row) => unitLabel(row.unit) },
        {
          key: 'used',
          label: 'Used',
          numeric: true,
          render: (row) => (row.held ? `${count(row.used)} (${count(row.held)} in progress)` : count(row.used)),
        },
        { key: 'credits', label: 'Credits', numeric: true, render: (row) => number(row.credits) },
      ]}
      empty="Nothing used this month."
      label="This period"
      rowKey={(row) => row.unit}
      rows={usage.units}
      toolbar={head}
    />
  );
}

export function LimitsTable({ limits }) {
  return (
    <OwnerTable
      caption="The limits in force: the plan's, with this space's overrides on top."
      columns={[
        { key: 'unit', label: 'Unit', className: 'owner-pin', render: (row) => unitLabel(row.unit) },
        { key: 'day', label: 'Per day', numeric: true, render: (row) => limit(row.day) },
        { key: 'month', label: 'Per month', numeric: true, render: (row) => limit(row.month) },
        { key: 'total', label: 'In total', numeric: true, render: (row) => limit(row.total) },
        {
          key: 'ceiling',
          label: 'Fair-use ceiling',
          numeric: true,
          render: (row) => (row.soft && row.ceiling ? count(row.ceiling) : '—'),
        },
      ]}
      empty="No limits."
      label="Limits"
      rowKey={(row) => row.unit}
      rows={limits}
    />
  );
}

export function OverridesTable({ overrides }) {
  return (
    <OwnerTable
      caption="A member's own override beats the space's."
      columns={[
        {
          key: 'who',
          label: 'Applies to',
          className: 'owner-pin',
          render: (row) => row.user_label || 'Everyone in this space',
        },
        { key: 'unit', label: 'Unit', render: (row) => unitLabel(row.unit) },
        { key: 'period', label: 'Limit', render: (row) => periodLabel(row.period) },
        { key: 'value', label: 'Value', numeric: true, render: (row) => limit(row.value) },
        { key: 'until', label: 'Until', render: (row) => until(row.expires_at) },
        { key: 'reason', label: 'Why', className: 'owner-wrap', render: (row) => row.reason },
        { key: 'by', label: 'Set by', render: who },
      ]}
      empty="No overrides."
      label="Changed limits"
      rowKey={(row) => row.id}
      rows={overrides}
    />
  );
}

export function GrantsTable({ grants }) {
  return (
    <OwnerTable
      columns={[
        { key: 'who', label: 'Member', className: 'owner-pin', render: (row) => row.user_label || 'This account' },
        { key: 'unit', label: 'Unit', render: (row) => unitLabel(row.unit) },
        { key: 'quantity', label: 'Extra units', numeric: true, render: (row) => count(row.quantity) },
        { key: 'until', label: 'Until', render: (row) => until(row.expires_at) },
        { key: 'reason', label: 'Why', className: 'owner-wrap', render: (row) => row.reason },
        { key: 'by', label: 'Given by', render: who },
      ]}
      empty="No grants."
      label="Extra granted"
      rowKey={(row) => row.id}
      rows={grants}
    />
  );
}

// An organisation's teachers and what each used this month, with the share of the main allowance.
export function MembersTable({ members }) {
  return (
    <OwnerTable
      columns={[
        {
          key: 'name',
          label: 'Member',
          className: 'owner-pin owner-name-cell',
          render: (row) => (
            <span className="owner-name">
              <span className="owner-name-main">{row.name || row.email}</span>
              {row.name ? <span className="owner-sub">{row.email}</span> : null}
            </span>
          ),
        },
        ...COSTLY.map((unit) => ({
          key: unit,
          label: unitLabel(unit),
          numeric: true,
          render: (row) => count(row.units?.[unit] ?? 0),
        })),
        { key: 'pct', label: 'Of allowance', numeric: true, render: (row) => (row.pct === null ? '—' : `${row.pct}%`) },
      ]}
      empty="No members yet."
      label="Members this month"
      rowKey={(row) => row.user_id}
      rows={members}
    />
  );
}

export function HistoryTable({ history }) {
  return (
    <OwnerTable
      columns={[
        { key: 'at', label: 'When (UK time)', className: 'owner-pin', render: (row) => ukTime(row.at) },
        {
          key: 'change',
          label: 'Change',
          className: 'owner-wrap',
          render: historyWords,
        },
        { key: 'cause', label: 'Cause', render: (row) => CAUSES[row.cause] || row.cause },
        { key: 'actor', label: 'By', render: (row) => row.actor || '—' },
        { key: 'note', label: 'Note', className: 'owner-wrap', render: (row) => row.note || '' },
      ]}
      empty="The plan hasn't changed."
      label="Plan history"
      rowKey={(row) => `${row.at}:${row.to_status}`}
      rows={history}
    />
  );
}
