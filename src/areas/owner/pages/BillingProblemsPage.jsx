// Billing problems (/owner/billing-problems): Stripe messages whose processing failed, and a cancel that failed when an
// organisation was deleted (SOT-9, R42's minimum). Each row says what, for whom, why it failed and links to Stripe.
// Area: owner

import { useSearchParams } from 'react-router-dom';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import PageHeader from '../../../components/common/PageHeader';
import LaunchBanner from '../billing/LaunchBanner';
import { humanise } from '../billing/billingWords';
import { pagerFor, readPaging } from '../billing/listState';
import { ukTime } from '../billing/ukTime';
import OwnerTable from '../components/OwnerTable';
import { LoadError, Loading } from '../components/PageState';
import { count } from '../format';
import { useBillingProblems } from '../ownerQueries';
import usePageTitle from '../usePageTitle';

const KINDS = { webhook: 'Stripe message', cancel_on_delete: 'Cancel after a delete' };

const COLUMNS = [
  { key: 'at', label: 'Received (UK time)', className: 'owner-pin', render: (row) => ukTime(row.received_at) },
  {
    key: 'what',
    label: 'What',
    render: (row) => (
      <span className="owner-name">
        <span className="owner-name-main">{KINDS[row.kind] || humanise(row.kind)}</span>
        <span className="owner-sub" title={row.event_type}>
          {row.event_type}
        </span>
      </span>
    ),
  },
  { key: 'account', label: 'Account', render: (row) => row.space_label || '—' },
  {
    key: 'error',
    label: 'Why it failed',
    className: 'owner-wrap',
    render: (row) => (row.error ? humanise(row.error) : '—'),
  },
  { key: 'tries', label: 'Tries', numeric: true, render: (row) => count(row.attempts) },
  { key: 'done', label: 'Handled', render: (row) => (row.processed_at ? ukTime(row.processed_at) : 'Not yet') },
  {
    key: 'stripe',
    label: '',
    render: (row) =>
      row.stripe_subscription_url ? (
        <a
          className="owner-link"
          href={row.stripe_subscription_url}
          onClick={(event) => event.stopPropagation()}
          rel="noopener noreferrer"
          target="_blank"
        >
          Open in Stripe <OpenInNewRounded aria-hidden="true" fontSize="inherit" />
        </a>
      ) : null,
  },
];

export default function BillingProblemsPage() {
  usePageTitle('Billing problems');
  const [params, setParams] = useSearchParams();
  const { data, error, isLoading, isPlaceholderData, refetch } = useBillingProblems({
    cursor: readPaging(params).cursor,
  });
  const header = (
    <PageHeader
      subtitle="Stripe messages that failed to process, and cancels that failed when an organization was deleted."
      title="Billing problems"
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
        empty="Nothing has failed."
        label="Billing problems"
        pager={pagerFor(params, data, setParams)}
        refreshing={isPlaceholderData}
        rowKey={(row) => row.id}
        rows={data.items}
        toolbar={<span className="owner-table-count">{count(data.total)} failed</span>}
      />
    </>
  );
}
