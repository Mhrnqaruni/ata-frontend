// Business (/owner/business): the business at a glance for one month (R40): paying accounts, monthly recurring revenue,
// trials started and converted, payments failing and cancellations, then every AI cost against revenue (R7).
// Area: owner

import { useSearchParams } from 'react-router-dom';
import CancelOutlined from '@mui/icons-material/CancelOutlined';
import CreditCardOffOutlined from '@mui/icons-material/CreditCardOffOutlined';
import HourglassTopRounded from '@mui/icons-material/HourglassTopRounded';
import PaymentsOutlined from '@mui/icons-material/PaymentsOutlined';
import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';
import PageHeader from '../../../components/common/PageHeader';
import LaunchBanner from '../billing/LaunchBanner';
import MonthStepper from '../billing/MonthStepper';
import PaymentsChip from '../billing/PaymentsChip';
import { COST_CAPTION, conversionWords, costRows, payingWords } from '../billing/businessRules';
import { withChanges } from '../billing/listState';
import { readMonth } from '../billing/months';
import { money } from '../billing/planRules';
import OwnerTable from '../components/OwnerTable';
import { LoadError, Loading } from '../components/PageState';
import StatTile from '../components/StatTile';
import { count } from '../format';
import { useBusiness } from '../ownerQueries';
import usePageTitle from '../usePageTitle';
import '../billing/businessRows.css';

// A row's name, with its second line where it has one ("Not paying" says who it counts), in the width the tables' names
// keep (`owner-name`, as on Plans). `data-row` is the row's kind, so the stylesheet can tint the subtotal and bold the total.
const PlanName = ({ row }) => (
  <span className="owner-name" data-row={row.kind}>
    <span>{row.name}</span>
    {row.note ? <span className="owner-sub owner-sub-wrap">{row.note}</span> : null}
  </span>
);

const COLUMNS = [
  { key: 'plan', label: 'Plan', className: 'owner-pin owner-name-cell', render: (row) => <PlanName row={row} /> },
  { key: 'paying', label: 'Paying', numeric: true, render: (row) => row.paying },
  { key: 'revenue', label: 'Revenue a month', numeric: true, render: (row) => row.revenue },
  { key: 'cost', label: 'AI cost', numeric: true, render: (row) => row.cost },
  { key: 'per', label: 'Cost per paying teacher', numeric: true, render: (row) => row.perPayer },
];

export default function BusinessPage() {
  usePageTitle('Business');
  const [params, setParams] = useSearchParams();
  const month = readMonth(params);
  const { data, error, isLoading, isPlaceholderData, refetch } = useBusiness(month);
  const header = (
    <PageHeader
      actions={
        <>
          <PaymentsChip mode={data?.payments} />
          <MonthStepper month={month} onChange={(next) => setParams(withChanges(params, { month: next }))} />
        </>
      }
      subtitle="Paying plans, revenue, trials and AI cost for one month, in UK time."
      title="Business"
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
      <div className="owner-refreshing" data-refreshing={isPlaceholderData ? 'true' : undefined}>
        <div className="owner-tiles" data-count="3">
          <StatTile
            context={payingWords(data.paying)}
            icon={WorkspacePremiumOutlined}
            label="Paying accounts"
            value={count(data.paying_total)}
          />
          <StatTile
            context="Yearly plans count a twelfth"
            hint="Invoice plans count. Free and owner-given plans don't."
            icon={PaymentsOutlined}
            label="Monthly recurring revenue"
            value={money(data.mrr_pence)}
          />
          <StatTile
            context="Flagged sign-ups are left out"
            icon={HourglassTopRounded}
            label="Trials started"
            value={count(data.trials_started)}
          />
          <StatTile
            context={conversionWords(data.trials_started, data.trials_converted)}
            icon={TaskAltRounded}
            label="Trials converted"
            value={count(data.trials_converted)}
          />
          <StatTile
            icon={CreditCardOffOutlined}
            label="Payments failing"
            to="/owner/users?status=payment_failing"
            tone={data.payments_failing ? 'warn' : undefined}
            value={count(data.payments_failing)}
          />
          <StatTile icon={CancelOutlined} label="Cancellations" value={count(data.cancellations)} />
        </div>
        <h2 className="owner-section-title">AI cost against revenue by plan</h2>
        <OwnerTable
          caption={COST_CAPTION}
          columns={COLUMNS}
          empty="No paying plans yet."
          label="AI cost against revenue by plan"
          rowKey={(row) => row.key}
          rows={costRows(data)}
        />
      </div>
    </>
  );
}
