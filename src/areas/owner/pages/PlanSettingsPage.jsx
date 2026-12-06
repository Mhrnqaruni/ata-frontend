// Plan settings (/owner/plan-settings): the launch date, early access, the support contact, trial lengths and
// ceilings, and credits. They belong to no one plan, so saving makes no plan version (design §0, §3.12).
// Area: owner

import PageHeader from '../../../components/common/PageHeader';
import SettingsEditor from '../billing/SettingsEditor';
import { LoadError, Loading } from '../components/PageState';
import { usePlanSettings } from '../ownerQueries';
import usePageTitle from '../usePageTitle';

export default function PlanSettingsPage() {
  usePageTitle('Plan settings');
  const { data, error, isLoading, refetch } = usePlanSettings();
  const header = (
    <PageHeader
      backLabel="Plans"
      backTo="/owner/plans"
      breadcrumbs={[{ label: 'Plans', to: '/owner/plans' }, { label: 'Plan settings' }]}
      subtitle="Settings for every plan. Saving one doesn't make a new plan version, and each change is recorded."
      title="Plan settings"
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
  // After a save the answer changes, so the form starts again from what is stored.
  return (
    <>
      {header}
      <SettingsEditor key={JSON.stringify(data)} settings={data} />
    </>
  );
}
