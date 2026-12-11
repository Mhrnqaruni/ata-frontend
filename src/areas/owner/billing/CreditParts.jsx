// The credits pieces of an account's pages (design §3.8-3.10): a teacher's first tile, the one-line Limits, and an
// organisation's credits line and Members. They read the detail's `credit_row`, `credit_plan` and usage block (SOT-10).
// Area: owner

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Skeleton } from '@mui/material';
import DataUsageOutlined from '@mui/icons-material/DataUsageOutlined';
import OwnerTable from '../components/OwnerTable';
import StatTile from '../components/StatTile';
import { count } from '../format';
import { useSpace } from '../ownerQueries';
import './ownerCredits.css';
import {
  MEMBERS_ID,
  SHOWN_MEMBERS,
  creditLimit,
  creditTile,
  memberRows,
  membersNote,
  membersTitle,
  orgCredits,
  toneClass,
} from './ownerCredits';

// A teacher's first tile. It holds its place while the plan loads. With no credits (a technical rollback), or no
// Personal space, it keeps today's "AI tasks". `useSpace` is the Plan section's own query, so it costs no second fetch.
export function FirstTile({ user }) {
  const teacher = user.modes.includes('teacher') && Boolean(user.space_id);
  const space = useSpace(teacher ? user.space_id : null);
  if (teacher && space.isLoading) {
    return <StatTile icon={DataUsageOutlined} label="Credits this month" value={<Skeleton width={96} />} />;
  }
  const tile = creditTile(space.data?.credit_row);
  if (!tile) return <StatTile icon={DataUsageOutlined} label="AI tasks" value={count(user.ai_tasks)} />;
  const value = tile.tone ? <span className={toneClass(tile.tone)}>{tile.value}</span> : tile.value;
  return <StatTile context={tile.context} icon={DataUsageOutlined} label={tile.label} value={value} />;
}

// "Limits" with credits on: one line, the plan's amount and any change from it, in place of the unit table.
export function CreditLimits({ detail }) {
  const { lead, rest } = creditLimit({
    plan: detail.credit_plan,
    row: detail.credit_row,
    overrides: detail.overrides,
    organization: detail.space.kind === 'organization',
  });
  return (
    <div className="owner-card owner-credit-limit">
      <strong>{lead}</strong> {rest}
    </div>
  );
}

// "2 have none left" scrolls to the Members table, as a tile does to its section.
function jumpToMembers(event) {
  event.preventDefault();
  document.getElementById(MEMBERS_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// An organisation's credits line (design §3.9), in the "This period" card: what its teachers used, what each one gets.
export function OrgCreditsHead({ plan, usage }) {
  const { title, line, noneLeft } = orgCredits(usage, plan);
  return (
    <div className="owner-credit-head">
      <p className="owner-credit-title">{title}</p>
      <p className="owner-credit-line">
        {line}
        {noneLeft ? (
          <>
            {' · '}
            <a className="owner-credit-none" href={`#${MEMBERS_ID}`} onClick={jumpToMembers}>
              {noneLeft}
            </a>
          </>
        ) : null}
      </p>
    </div>
  );
}

// A member's name opens their page. The design shows the name alone, so the email is the name's hover title.
function MemberName({ row }) {
  return (
    <span className="owner-name">
      <Link className="owner-name-main owner-member-link" title={row.email || undefined} to={row.to}>
        {row.name}
      </Link>
    </span>
  );
}

// An organisation's Members (design §3.10): credits used with the member's own share, and what is left, the fewest
// left first. The table shows 10 rows and then "Show all 33"; its last line says when the API capped the list.
// `onGrant(userId)` opens Grant extra with that member chosen.
export function CreditMembers({ usage, onGrant }) {
  const [all, setAll] = useState(false);
  const rows = memberRows(usage.members);
  const hidden = !all && rows.length > SHOWN_MEMBERS;
  const note = membersNote(usage);
  // "Show all" and the note are the table's last rows, so they sit inside its card (OwnerTable has no footer).
  const tail = [hidden ? { user_id: 'more', more: true } : null, note ? { user_id: 'note', note } : null];
  const shown = [...(all ? rows : rows.slice(0, SHOWN_MEMBERS)), ...tail.filter(Boolean)];
  const cell = (render) => (row) => (row.more || row.note ? null : render(row));
  const columns = [
    {
      key: 'name',
      label: 'Member',
      className: 'owner-pin owner-name-cell',
      render: (row) => {
        if (row.more) {
          return (
            <Button onClick={() => setAll(true)} size="small">
              Show all {count(rows.length)}
            </Button>
          );
        }
        return row.note ? <span className="owner-credit-note">{row.note}</span> : <MemberName row={row} />;
      },
    },
    {
      key: 'used',
      label: 'Credits used',
      numeric: true,
      render: cell((row) => <span className={toneClass(row.tone)}>{row.used}</span>),
    },
    {
      key: 'left',
      label: 'Left ↑',
      numeric: true,
      render: cell((row) => <span className={toneClass(row.tone)}>{row.left}</span>),
    },
    {
      key: 'grant',
      label: <span className="mst-visually-hidden">Actions</span>,
      render: cell((row) => (
        <Button
          aria-label={`Grant extra to ${row.name}`}
          onClick={() => onGrant(row.user_id)}
          size="small"
          variant="outlined"
        >
          Grant extra
        </Button>
      )),
    },
  ];
  return (
    <>
      <h3 className="owner-subhead owner-anchor" id={MEMBERS_ID}>
        {membersTitle(usage)}
      </h3>
      <OwnerTable
        columns={columns}
        empty="No members yet."
        label="Members"
        rowKey={(row) => row.user_id}
        rows={shown}
      />
    </>
  );
}
