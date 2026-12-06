// Over fair use (/owner/over-fair-use): the members at or over a limit this month, the biggest first (SOT-20.11), so
// the owner hears of heavy use before anyone asks. A row opens the account's page. While plans aren't launched it is empty.
// Area: owner

import { useSearchParams } from 'react-router-dom';
import PageHeader from '../../../components/common/PageHeader';
import LaunchBanner from '../billing/LaunchBanner';
import MonthStepper from '../billing/MonthStepper';
import { unitLabel } from '../billing/billingWords';
import { pagerFor, readPaging, withChanges } from '../billing/listState';
import { spaceLink } from '../billing/links';
import { monthLabel, readMonth } from '../billing/months';
import OwnerTable from '../components/OwnerTable';
import { LoadError, Loading } from '../components/PageState';
import { count } from '../format';
import { useOverFairUse } from '../ownerQueries';
import usePageTitle from '../usePageTitle';

const COLUMNS = [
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

export default function OverFairUsePage() {
  usePageTitle('Over fair use');
  const [params, setParams] = useSearchParams();
  const month = readMonth(params);
  const { data, error, isLoading, isPlaceholderData, refetch } = useOverFairUse({
    month,
    cursor: readPaging(params).cursor,
  });
  const header = (
    <PageHeader
      actions={<MonthStepper month={month} onChange={(next) => setParams(withChanges(params, { month: next }))} />}
      subtitle="Members at or over a limit this month, the biggest first, so heavy use is seen before anyone asks."
      title="Over fair use"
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
        columns={COLUMNS}
        empty={`Nobody is over a limit in ${monthLabel(month)}.`}
        label="Over fair use"
        pager={pagerFor(params, data, setParams)}
        refreshing={isPlaceholderData}
        rowKey={(row) => `${row.space_id}:${row.user_id}:${row.unit}`}
        rowTo={spaceLink}
        rows={data.items}
      />
    </>
  );
}
