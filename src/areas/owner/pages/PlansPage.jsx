// Plans (/owner/plans): every plan with its price shown, its credits a month and its accounts, and the payments chip
// (design §3.6). A row opens Edit plan; "Plan settings" holds the launch date and the rest.
// Area: owner

import { Link } from 'react-router-dom';
import { Button } from '@mui/material';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import PageHeader from '../../../components/common/PageHeader';
import LaunchBanner from '../billing/LaunchBanner';
import NotOnSaleChip from '../billing/NotOnSaleChip';
import PaymentsChip from '../billing/PaymentsChip';
import { priceShown } from '../billing/planRules';
import { accountsWords, creditsMonth, offSale } from '../billing/plansTable';
import { ukDay } from '../billing/ukTime';
import OwnerTable from '../components/OwnerTable';
import { LoadError, Loading } from '../components/PageState';
import { usePlanSettings, usePlans } from '../ownerQueries';
import usePageTitle from '../usePageTitle';
import '../billing/planPages.css';

// "214 accounts", with who they are under it in quiet words.
function Accounts({ plan }) {
  const { total, groups } = accountsWords(plan);
  return (
    <span className="owner-accounts">
      <span>{total}</span>
      {groups ? <span className="owner-sub owner-sub-wrap">{groups}</span> : null}
    </span>
  );
}

// "Credits a month" reads the amounts from Plan settings, as Edit plan does: a dash while credits are off.
const columns = (settings) => [
  {
    key: 'name',
    label: 'Plan',
    className: 'owner-pin owner-name-cell',
    render: (plan) => (
      <span className="owner-name">
        <span className="owner-plan-title">
          <span className="owner-name-main">{plan.name}</span>
          {offSale(plan) ? <NotOnSaleChip /> : null}
        </span>
        <span className="owner-sub owner-sub-wrap">
          {plan.kind === 'organization' ? 'Organization plan' : 'Personal plan'} · version {plan.version}
          {plan.scheduled ? ` · version ${plan.scheduled.version} from ${ukDay(plan.scheduled.effective_from)}` : ''}
        </span>
      </span>
    ),
  },
  { key: 'price', label: 'Price shown', className: 'owner-wrap', render: priceShown },
  {
    key: 'credits',
    label: 'Credits a month',
    className: 'owner-wrap owner-figures',
    render: (plan) => creditsMonth(plan, settings),
  },
  {
    key: 'accounts',
    label: 'Accounts',
    className: 'owner-wrap owner-figures',
    render: (plan) => <Accounts plan={plan} />,
  },
];

export default function PlansPage() {
  usePageTitle('Plans');
  const { data, error, isLoading, isPlaceholderData, refetch } = usePlans();
  // A settings read that fails only leaves "Credits a month" as a dash; the plans still show.
  const settings = usePlanSettings();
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
  if (isLoading || error || settings.isLoading) {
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
        columns={columns(settings.data)}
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
