// Low on credits (/owner/over-fair-use): the teachers who have used 80% or more of their credits, the fullest first, with
// Grant extra on each (§3.13, §3.19). With credits off it lists the members at a unit limit, as before.
// Area: owner

import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, Typography } from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import ActionDialog from '../billing/ActionDialog';
import LaunchBanner from '../billing/LaunchBanner';
import MonthStepper from '../billing/MonthStepper';
import { actionOf } from '../billing/actionRules';
import { unitLabel } from '../billing/billingWords';
import { pagerFor, readPaging, withChanges } from '../billing/listState';
import { spaceLink } from '../billing/links';
import { currentMonth, monthLabel, readMonth } from '../billing/months';
import {
  FAIR_USE_EMPTY,
  FAIR_USE_NOW,
  FAIR_USE_SUBTITLE,
  FAIR_USE_TITLE,
  creditsOn,
  fairUseGrant,
  fairUseMonth,
  fairUseRow,
  toneClass,
} from '../billing/ownerCredits';
import OwnerTable from '../components/OwnerTable';
import { LoadError, Loading } from '../components/PageState';
import { count } from '../format';
import { useOverFairUse, usePlanSettings } from '../ownerQueries';
import usePageTitle from '../usePageTitle';
import '../billing/ownerCredits.css';

// With credits off: the members at or over a unit limit this month, as the page has always listed them.
const UNIT_COLUMNS = [
  {
    key: 'account',
    label: 'Account',
    className: 'owner-pin owner-name-cell',
    render: (row) => (
      <span className="owner-name">
        <span className="owner-name-main">{row.label}</span>
        {row.user_label && row.user_label !== row.label ? <span className="owner-sub">{row.user_label}</span> : null}
      </span>
    ),
  },
  { key: 'unit', label: 'Unit', render: (row) => unitLabel(row.unit) },
  { key: 'used', label: 'Used', numeric: true, render: (row) => count(row.used) },
  { key: 'limit', label: 'Limit', numeric: true, render: (row) => count(row.limit) },
  {
    key: 'ceiling',
    label: 'Fair-use ceiling',
    numeric: true,
    render: (row) => (row.soft && row.ceiling ? count(row.ceiling) : '—'),
  },
  {
    key: 'pct',
    label: 'Of limit',
    numeric: true,
    render: (row) => <span className={row.pct >= 100 ? 'owner-warn-count' : undefined}>{row.pct}%</span>,
  },
];

// With credits (design §3.13): Account · Plan · Credits used · Allowance · Left · Of allowance, then Grant extra. A row's
// `words` are ownerCredits.fairUseRow's; Left and Of allowance take the running-out colours, and the page is in that order.
// Grant extra stops the row's own link, so the click opens the dialog and stays on this page.
const toned = (key) => (row) => <span className={toneClass(row.words.tone)}>{row.words[key]}</span>;
const creditColumns = (onGrant) => [
  { key: 'account', label: 'Account', className: 'owner-pin owner-name-cell', render: (row) => row.words.account },
  { key: 'plan', label: 'Plan', render: (row) => row.words.plan },
  { key: 'used', label: 'Credits used', numeric: true, render: (row) => row.words.used },
  { key: 'allowance', label: 'Allowance', numeric: true, render: (row) => row.words.allowance },
  { key: 'left', label: 'Left', numeric: true, render: toned('left') },
  { key: 'share', label: 'Of allowance ↓', numeric: true, render: toned('share') },
  {
    key: 'grant',
    label: <span className="mst-visually-hidden">Actions</span>,
    render: (row) => (
      <Button
        aria-label={`Grant extra to ${row.words.account}`}
        onClick={(event) => {
          event.preventDefault();
          onGrant(fairUseGrant(row));
        }}
        size="small"
        variant="outlined"
      >
        Grant extra
      </Button>
    ),
  },
];

export default function OverFairUsePage() {
  usePageTitle(FAIR_USE_TITLE);
  const [granting, setGranting] = useState(null); // fairUseGrant's answer for the row whose Grant extra is open
  const [params, setParams] = useSearchParams();
  const credits = creditsOn(usePlanSettings().data);
  const month = fairUseMonth(credits, readMonth(params), currentMonth()); // with credits, now only (QA-162-4)
  const { data, error, isLoading, isPlaceholderData, refetch } = useOverFairUse({
    month,
    cursor: readPaging(params).cursor,
  });
  const header = (
    <PageHeader
      actions={
        credits ? (
          <Typography component="span" sx={{ color: 'var(--mst-ink-2)', fontWeight: 600 }} variant="body2">
            {FAIR_USE_NOW}
          </Typography>
        ) : (
          <MonthStepper month={month} onChange={(next) => setParams(withChanges(params, { month: next }))} />
        )
      }
      subtitle={
        credits
          ? FAIR_USE_SUBTITLE
          : 'Members at or over a limit this month, the biggest first, so heavy use is seen before anyone asks.'
      }
      title={FAIR_USE_TITLE}
    />
  );
  if (isLoading || error) {
    return (
      <>
        {header}
        {error ? <LoadError error={error} retry={refetch} /> : <Loading />}
      </>
    );
  }
  return (
    <>
      {header}
      <LaunchBanner launched={data.launched} />
      <OwnerTable
        columns={credits ? creditColumns(setGranting) : UNIT_COLUMNS}
        empty={credits ? FAIR_USE_EMPTY : `Nobody is over a limit in ${monthLabel(month)}.`}
        label={FAIR_USE_TITLE}
        pager={pagerFor(params, data, setParams)}
        refreshing={isPlaceholderData}
        rowKey={(row) => `${row.space_id}:${row.user_id}:${row.unit}`}
        rowTo={spaceLink}
        rows={credits ? data.items.map((row) => ({ ...row, words: fairUseRow(row) })) : data.items}
      />
      {granting ? (
        <ActionDialog
          credits
          initial={granting.initial}
          kind={granting.kind}
          label={granting.label}
          onClose={() => setGranting(null)}
          spaceId={granting.spaceId}
          spec={actionOf('grant')}
        />
      ) : null}
    </>
  );
}
