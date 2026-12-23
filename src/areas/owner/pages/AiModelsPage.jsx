// AI models (/owner/ai-models, Phase 1.70, design.md §3.1): which AI does each job, how the two AIs are, and what the work
// costs. The owner changes a job's model here, undoes it, and switches Claude off and on. ?change=<job> opens that change.
// Area: owner

import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import PageHeader from '../../../components/common/PageHeader';
import AiCards from '../aiModels/AiCards';
import ChangeModelDialog from '../aiModels/ChangeModelDialog';
import JobsTable from '../aiModels/JobsTable';
import { jobsOf } from '../aiModels/modelWords';
import SwitchClaudeDialog from '../aiModels/SwitchClaudeDialog';
import { LoadError, Loading } from '../components/PageState';
import { useAiModels } from '../ownerQueries';
import { ownerEmail } from '../ownerSession';
import usePageTitle from '../usePageTitle';
import '../aiModels/aiModels.css';

export default function AiModelsPage() {
  usePageTitle('AI models');
  const { data, error, refetch } = useAiModels();
  const [params, setParams] = useSearchParams();
  // The open dialog: { data, job, undo } as they were at the click, or { on, again } for the switch and Claude's sign-in.
  const [open, setOpen] = useState(null);
  const asked = params.get('change');

  useEffect(() => {
    if (!data || !asked) return;
    const job = jobsOf(data).find((each) => each.job === asked);
    if (job?.choices.length && data.claude.set_up) setOpen({ data, job });
    setParams(
      (now) => {
        now.delete('change');
        return now;
      },
      { replace: true }
    );
  }, [data, asked, setParams]);

  const close = () => setOpen(null);
  const header = <PageHeader subtitle="Which AI does each job. Costs are estimates, without VAT." title="AI models" />;
  // It keeps its last answer when a later read fails, so an open dialog isn't lost.
  if (!data) {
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
      <AiCards
        data={data}
        me={ownerEmail()}
        onSignIn={() => setOpen({ on: true, again: true })}
        onSwitch={(on) => setOpen({ on })}
      />
      <JobsTable data={data} onChange={data.claude.set_up ? (job, undo) => setOpen({ data, job, undo }) : undefined} />
      {open?.job ? <ChangeModelDialog {...open} onClose={close} /> : null}
      {open && !open.job ? <SwitchClaudeDialog {...open} data={data} onClose={close} /> : null}
    </>
  );
}
