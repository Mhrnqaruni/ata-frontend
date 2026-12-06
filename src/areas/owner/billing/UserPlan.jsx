// A teacher's Plan section on their page (/owner/users/:id): it reads the teacher's Personal space (the account's
// `space_id`) and shows the Plan section. The card is drawn at once, so the page's section bar can find it.
// Area: owner

import { Skeleton } from '@mui/material';
import { LoadError } from '../components/PageState';
import { useSpace } from '../ownerQueries';
import PlanSection, { PlanShell } from './PlanSection';

export default function UserPlan({ user }) {
  const space = useSpace(user.space_id);
  if (!user.space_id) {
    return (
      <PlanShell>
        <p className="owner-section-pad owner-dash">This teacher has no Personal space yet.</p>
      </PlanShell>
    );
  }
  if (space.isLoading) {
    return (
      <PlanShell>
        <div className="owner-section-pad">
          <Skeleton height={96} variant="rounded" />
        </div>
      </PlanShell>
    );
  }
  if (space.error) {
    return (
      <PlanShell>
        <div className="owner-section-pad">
          <LoadError error={space.error} retry={space.refetch} />
        </div>
      </PlanShell>
    );
  }
  return <PlanSection detail={space.data} user={user} />;
}
