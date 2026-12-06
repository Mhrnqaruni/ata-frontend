// The organisation page (design §3.4; 1.52 §3.5; 1.53 §3.11), opened from the switcher's menu in either space: an admin sees plan and seats
// (after launch), teachers, invites, billing and Leave, and invites while a seat is free; a member sees what is shared, their plan line, Leave.
// Area: organizations

import { useState } from 'react';
import { Button, IconButton, Skeleton, Tooltip } from '@mui/material';
import EditOutlined from '@mui/icons-material/EditOutlined';
import PersonAddAlt1Rounded from '@mui/icons-material/PersonAddAlt1Rounded';
import { Navigate } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import QueryNotice from '../../components/common/QueryNotice';
import { contactHref } from '../settings/contact';
import { orgSeatLine } from '../settings/planLine';
import { usePlanMe } from '../settings/queries';
import InviteDialog from './InviteDialog';
import InvitesTable from './InvitesTable';
import LeaveOrDelete from './LeaveOrDelete';
import LeaveSection from './LeaveSection';
import OrgBilling from './OrgBilling';
import { paidByCard } from './orgBilling';
import OrgPlanCards from './OrgPlanCards';
import { leaveBlock } from './orgRules';
import { INVITES, ORG } from './orgWords';
import { SEATS } from './planWords';
import { useInvites, useMembers, useTeachers } from './queries';
import RenameDialog from './RenameDialog';
import { seatCounts, waitingInvites } from './seats';
import SharedWithYou from './SharedWithYou';
import { useSpace } from './SpaceProvider';
import TeachersTable from './TeachersTable';
import { orgPageName } from './words';
import YourPrivacy from './YourPrivacy';
import './organization.css';

const Loading = () => (
  <div aria-busy="true" className="mst-org-loading">
    <Skeleton height={56} />
    <Skeleton height={56} />
    <Skeleton height={56} />
  </div>
);

export default function OrganizationPage() {
  const shell = useSpace();
  const organization = shell?.organization;
  const members = useMembers(organization?.id);
  // The members' reply says which view this is, so a role that has just changed can't show the wrong one.
  const admin = members.data ? members.data.admin : Boolean(shell?.isAdmin);
  const invites = useInvites(organization?.id, admin);
  const teachers = useTeachers(organization?.id, admin);
  const { me } = usePlanMe({ spaceId: organization?.id }); // null before launch: no plan, seats or billing shows anywhere
  const [renaming, setRenaming] = useState(false);
  const [inviting, setInviting] = useState(false);
  const admins = members.data?.admins; // a member's view: the admins' names, never emails

  if (shell?.known && !organization) return <Navigate replace to="/" />; // not in one (any more)
  if (!organization) return <Loading />;

  // The seats, from the plan and this page's own lists, so an invite made or cancelled shows at once.
  const total = me?.seats?.total ?? 0;
  const counts =
    admin && total > 0 && members.data?.members && invites.data
      ? seatCounts({
          total,
          max: me.seats.max,
          planCode: me.plan.code,
          joined: members.data.members.length,
          invited: waitingInvites(invites.data),
        })
      : null;
  const full = Boolean(counts?.full);
  const seatLine = admin ? null : orgSeatLine(me); // a member: "School plan · you have a seat"

  return (
    <div className="mst-org-page" data-mst="organisation-page">
      <PageHeader
        actions={
          admin ? (
            <Tooltip title={full ? SEATS.full : ''}>
              <span>
                <Button
                  data-mst="invite-teacher"
                  disabled={full}
                  onClick={() => setInviting(true)}
                  startIcon={<PersonAddAlt1Rounded />}
                  variant="contained"
                >
                  {ORG.invite}
                </Button>
              </span>
            </Tooltip>
          ) : null
        }
        breadcrumbs={[{ label: orgPageName(admin) }]}
        subtitle={
          !admin && (admins?.length || seatLine) ? (
            <>
              {admins?.length ? <span>{ORG.admins(admins)}</span> : null}
              {seatLine ? <span className="mst-org-subline">{seatLine}</span> : null}
            </>
          ) : undefined
        }
        title={organization.name}
        titleAdornment={
          admin ? (
            <Tooltip title={ORG.rename}>
              <IconButton aria-label={ORG.rename} data-mst="rename-organisation" onClick={() => setRenaming(true)}>
                <EditOutlined fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : null
        }
      />
      <QueryNotice label="the teachers" query={members} />
      {admin ? (
        <>
          {me ? (
            <OrgPlanCards contact={contactHref(me.contact)} counts={counts} me={me} organization={organization} />
          ) : null}
          <section className="mst-org-section">
            <h2 className="mst-card-title">{ORG.teachers}</h2>
            <QueryNotice label="the teachers' counts" query={teachers} />
            {members.data?.admin && !teachers.isPending ? (
              <TeachersTable
                members={members.data.members}
                organization={organization}
                teachers={teachers.data ?? null}
              />
            ) : members.isPending || teachers.isPending ? (
              <Loading />
            ) : null}
          </section>
          <section className="mst-org-section">
            <h2 className="mst-card-title">{INVITES.title}</h2>
            <QueryNotice label="the invites" query={invites} />
            {invites.data ? (
              <InvitesTable holdsSeats={Boolean(me)} invites={invites.data} organization={organization} />
            ) : invites.isPending ? (
              <Loading />
            ) : null}
          </section>
          {me ? <OrgBilling me={me} organization={organization} /> : null}
        </>
      ) : members.data ? (
        <>
          {shell.space?.id === organization.id ? <SharedWithYou organization={organization} /> : null}
          <YourPrivacy />
        </>
      ) : members.isPending ? (
        <Loading />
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
      {inviting ? (
        <InviteDialog
          onClose={() => setInviting(false)}
          organization={organization}
          seats={counts ? { used: counts.used, total: counts.total } : null}
        />
      ) : null}
    </div>
  );
}
