// Plans (/owner/plans): every plan with its price shown, how it is sold, whether it is on sale and its customers, and
// the payments chip (design §3.12). A row opens Edit plan; "Plan settings" holds the launch date and the rest.
// Area: owner

import { Link } from 'react-router-dom';
import { Button } from '@mui/material';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import PageHeader from '../../../components/common/PageHeader';
import LaunchBanner from '../billing/LaunchBanner';
import PaymentsChip from '../billing/PaymentsChip';
import { onSale, priceShown, sellingPeriod } from '../billing/planRules';
import { ukDay } from '../billing/ukTime';
import OwnerTable from '../components/OwnerTable';
import { LoadError, Loading } from '../components/PageState';
import { count } from '../format';
import { usePlans } from '../ownerQueries';
import usePageTitle from '../usePageTitle';

const COLUMNS = [
  {
    key: 'name',
    label: 'Plan',
    className: 'owner-pin owner-name-cell',
    render: (plan) => (
      <span className="owner-name">
        <span className="owner-name-main">{plan.name}</span>
        <span className="owner-sub owner-sub-wrap">
          {plan.kind === 'organization' ? 'Organization plan' : 'Personal plan'} · version {plan.version}
          {plan.scheduled ? ` · version ${plan.scheduled.version} from ${ukDay(plan.scheduled.effective_from)}` : ''}
        </span>
      </span>
    ),
  },
  { key: 'price', label: 'Price shown', className: 'owner-wrap', render: priceShown },
  { key: 'period', label: 'Period', render: sellingPeriod },
  { key: 'on_sale', label: 'On sale', render: onSale },
  { key: 'customers', label: 'Customers', numeric: true, render: (plan) => count(plan.customers) },
];

export default function PlansPage() {
  usePageTitle('Plans');
  const { data, error, isLoading, isPlaceholderData, refetch } = usePlans();
  const header = (
    <PageHeader
      actions={
        <>
          <PaymentsChip mode={data?.payments} />
          <Button component={Link} startIcon={<TuneOutlined />} to="/owner/plan-settings" variant="outlined">
            Plan settings
          </Button>
        </>
      }
      subtitle="What each plan costs, includes and limits. A row opens Edit plan."
      title="Plans"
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
        empty="No plans yet."
        label="Plans"
        refreshing={isPlaceholderData}
        rowKey={(plan) => plan.code}
        rowTo={(plan) => `/owner/plans/${encodeURIComponent(plan.code)}`}
        rows={data.plans}
      />
    </>
  );
}
