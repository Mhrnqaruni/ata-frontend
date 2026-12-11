// The four columns Users and Organizations gain (design §3.11, §3.12): Plan, Status, Ends and Credits used. They read a
// plan block: the row itself on the spaces list, or `plan` on a user's row (null for a parent, who has no plan).
// Area: owner

import { Tooltip } from '@mui/material';
import PlanStatus from './PlanStatus';
import { orgCreditsUsed, toneClass, userCreditsUsed } from './ownerCredits';
import { ukDay, ukTime } from './ukTime';
import './ownerCredits.css';

const DASH = <span className="owner-dash">—</span>;

// "1,240 (62%)" on a teacher, "61,200 used · fullest teacher 99%" on an organisation, in the running-out colours (the
// words are ownerCredits'). A dash where the row has no credits number: a parent, or credits off.
function CreditsUsed({ plan, organization }) {
  if (!organization) {
    const cell = userCreditsUsed(plan);
    return cell ? <span className={toneClass(cell.tone)}>{cell.text}</span> : DASH;
  }
  const cell = plan ? orgCreditsUsed(plan) : null;
  if (!cell) return DASH;
  return (
    <>
      {cell.used}
      {cell.fullest ? (
        <>
          {' · '}
          <span className={toneClass(cell.tone)}>{cell.fullest}</span>
        </>
      ) : null}
    </>
  );
}

// `planOf(row)` is the block with plan_name, status, ends_on, ends_at, usage_pct and credits_used.
export function planColumns(planOf, { organization = false } = {}) {
  return [
    { key: 'plan', label: 'Plan', render: (row) => planOf(row)?.plan_name || DASH },
    { key: 'status', label: 'Status', render: (row) => <PlanStatus status={planOf(row)?.status} /> },
    {
      key: 'ends',
      label: 'Ends',
      render: (row) => {
        const plan = planOf(row);
        if (!plan?.ends_on) return DASH;
        return (
          <Tooltip title={plan.ends_at ? `${ukTime(plan.ends_at)} (UK time)` : ''}>
            <span>{ukDay(plan.ends_on)}</span>
          </Tooltip>
        );
      },
    },
    {
      key: 'credits_used',
      label: 'Credits used',
      numeric: true,
      render: (row) => <CreditsUsed organization={organization} plan={planOf(row)} />,
    },
  ];
}
