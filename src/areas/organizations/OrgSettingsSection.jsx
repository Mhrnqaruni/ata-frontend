// Settings → Organisation (Phase 1.61, design §3.3): the school's name with Rename, its plan, what's new, Leave or delete.
// A member sees the plan read-only, what's new, what is shared with them, their privacy, the admins and Leave.
// Area: organizations

import { useState } from 'react';
import { Button } from '@mui/material';
import QueryNotice from '../../components/common/QueryNotice';
import PlanCard from '../settings/PlanCard';
import { organisationCard } from '../settings/planCard';
import { contactHref } from '../settings/contact';
import { usePlanMe } from '../settings/queries';
import SettingRow from '../settings/SettingRow';
import { ORGANISATION } from '../settings/words';
import WhatsNew from '../space_moves/WhatsNew';
import LeaveOrDelete from './LeaveOrDelete';
import LeaveSection from './LeaveSection';
import OrgBilling from './OrgBilling';
import { paidByCard } from './orgBilling';
import OrgLoading from './OrgLoading';
import OrgPlanCards from './OrgPlanCards';
import { leaveBlock } from './orgRules';
import { ORG } from './orgWords';
import { useMembers } from './queries';
import RenameDialog from './RenameDialog';
import SharedWithYou from './SharedWithYou';
import { useSpace } from './SpaceProvider';
import YourPrivacy from './YourPrivacy';
import './organization.css';

const readOnly = (me) => ({ ...organisationCard(me), actions: [], note: null }); // a member can't change the plan

export default function OrgSettingsSection() {
  const shell = useSpace();
  const organization = shell?.organization;
  const members = useMembers(organization?.id);
  // The members' reply says which view this is, so a role that has just changed can't show the wrong one.
  const admin = members.data ? members.data.admin : Boolean(shell?.isAdmin);
  const { me } = usePlanMe({ spaceId: organization?.id }); // the organisation's own plan; null before launch
  const [renaming, setRenaming] = useState(false);
  if (!organization) return <OrgLoading />;
  const admins = members.data?.admins; // a member's view: the admins' names, never emails

  return (
    <div className="mst-org-page" data-mst="organisation-section">
      <QueryNotice label="the organisation" query={members} />
      <div className="mst-g1 mst-rim mst-set-card">
        <SettingRow
          action={
            admin ? (
              <Button data-mst="rename-organisation" onClick={() => setRenaming(true)} size="small" variant="outlined">
                {ORGANISATION.rename}
              </Button>
            ) : null
          }
          label={ORG.name}
          mst="organisation-name"
        >
          {organization.name}
        </SettingRow>
      </div>
      {me && admin ? (
        <OrgPlanCards contact={contactHref(me.contact)} counts={null} me={me} organization={organization} />
      ) : null}
      {me && !admin ? <PlanCard card={readOnly(me)} onAction={() => {}} /> : null}
      {me && admin ? <OrgBilling me={me} organization={organization} /> : null}
      <WhatsNew />
      {members.data && !admin ? (
        <>
          {shell.space?.id === organization.id ? <SharedWithYou organization={organization} /> : null}
          <YourPrivacy />
          {admins?.length ? <p className="mst-card-sub">{ORG.admins(admins)}</p> : null}
        </>
      ) : members.isPending ? (
        <OrgLoading />
      ) : null}
      {members.data && admin ? (
        <LeaveOrDelete
          block={leaveBlock(members.data.members ?? [])}
          organization={organization}
          paidPlan={paidByCard(me)}
          teachers={members.data.members?.length ?? 1}
        />
      ) : null}
      {members.data && !admin ? <LeaveSection block={null} organization={organization} /> : null}
      {renaming ? <RenameDialog onClose={() => setRenaming(false)} organization={organization} /> : null}
    </div>
  );
}
