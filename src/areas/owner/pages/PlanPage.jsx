// One plan (/owner/plans/:code): Edit plan, and the versions it has had. A save makes a new version, so the form is
// mounted afresh for each version (design §3.3 to §3.5, SOT-3). It reads Plan settings for the plan's credits.
// Area: owner

import { useParams } from 'react-router-dom';
import { Alert } from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import LaunchBanner from '../billing/LaunchBanner';
import PlanEditor from '../billing/PlanEditor';
import { editBase, priceShown } from '../billing/planRules';
import { accountsWords, creditsLine, creditsOn } from '../billing/plansTable';
import { ukDay, ukTime } from '../billing/ukTime';
import { Tag } from '../components/Chips';
import OwnerTable from '../components/OwnerTable';
import { LoadError, Loading } from '../components/PageState';
import { usePlan, usePlanSettings } from '../ownerQueries';
import usePageTitle from '../usePageTitle';

const VERSIONS = [
  {
    key: 'version',
    label: 'Version',
    className: 'owner-pin',
    render: (v) => `Version ${v.version}${v.current ? ' (in force)' : ''}`,
  },
  { key: 'from', label: 'From (UK time)', render: (v) => ukTime(v.effective_from) },
  { key: 'price', label: 'Price shown', className: 'owner-wrap', render: priceShown },
  { key: 'by', label: 'Saved by', render: (v) => v.created_by || '—' },
];

export default function PlanPage() {
  const { code } = useParams();
  const { data, error, isLoading, refetch } = usePlan(code);
  // The plan's credits come from Plan settings. A read that fails leaves today's Limits card, with every limit showing.
  const settings = usePlanSettings();
  const plan = data?.plan;
  const accounts = plan ? accountsWords(plan) : null;
  usePageTitle(plan ? `Edit ${plan.name}` : 'Plan');
  const header = (
    <PageHeader
      backLabel="Plans"
      backTo="/owner/plans"
      breadcrumbs={[{ label: 'Plans', to: '/owner/plans' }, { label: plan ? plan.name : 'Plan' }]}
      subtitle="Edit plan"
      title={plan ? plan.name : 'Plan'}
      titleAdornment={plan ? <Tag>Version {plan.version} in force</Tag> : null}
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
      {/* These words hold because Teacher Free is the only plan that schedules a version (the backend's plan_edit.py:73-75:
          its new versions start at the month's reset, every other plan's start now). If another plan can wait for a date,
          they must change (#342i). */}
      {plan.scheduled ? (
        <Alert className="owner-banner" severity="info">
          Version {plan.scheduled.version} starts on {ukDay(plan.scheduled.effective_from)} (UK time). This form shows
          it, and saving makes version {plan.scheduled.version + 1}, which starts that day instead.
        </Alert>
      ) : null}
      <p className="owner-facts">
        <span>{accounts.total}</span>
        {accounts.groups ? <span>{accounts.groups}</span> : null}
        <span>
          Version {plan.version} in force since {ukDay(plan.effective_from)}
        </span>
      </p>
      {/* a new version is a new form: its text starts from the newest version, the waiting one if there is one */}
      <PlanEditor
        credits={{ on: creditsOn(settings.data), amount: creditsLine(plan, settings.data) }}
        key={`${plan.code}:${editBase(plan).version}`}
        plan={plan}
      />
      <OwnerTable
        caption="Every version this plan has had. A save makes a new one; earlier ones stay for the people on them."
        columns={VERSIONS}
        empty="No versions."
        label="Versions"
        rowKey={(v) => v.version}
        rows={data.versions}
      />
    </>
  );
}
