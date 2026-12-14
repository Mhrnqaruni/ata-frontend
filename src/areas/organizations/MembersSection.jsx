// Settings → Members (Phase 1.61, design §3.3, SOT-4), for a school's admins: the seats, the teachers table and the
// invitations, with "Invite a teacher" in the title row. Built from the old organisation page's admin blocks.
// Area: organizations

import { useState } from 'react';
import { Button, Tooltip } from '@mui/material';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import { Navigate } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import QueryNotice from '../../components/common/QueryNotice';
import { contactHref } from '../settings/contact';
import { usePlanMe } from '../settings/queries';
import { membersLine } from '../settings/sectionLine';
import { sectionPath } from '../settings/sections';
import { SET } from '../settings/words';
import InviteDialog from './InviteDialog';
import InvitesTable from './InvitesTable';
import OrgLoading from './OrgLoading';
import { INVITES, ORG } from './orgWords';
import { SEATS } from './planWords';
import { useInvites, useMembers, useTeachers } from './queries';
import SeatMeter from './SeatMeter';
import { seatCounts, waitingInvites } from './seats';
import { useSpace } from './SpaceProvider';
import TeachersTable from './TeachersTable';
import './organization.css';

export default function MembersSection() {
  const shell = useSpace();
  const organization = shell?.organization;
  const members = useMembers(organization?.id);
  // The members' reply says which view this is, so a role that has just changed can't show the wrong one.
  const admin = members.data ? members.data.admin : Boolean(shell?.isAdmin);
  const invites = useInvites(organization?.id, admin);
  const teachers = useTeachers(organization?.id, admin);
  const { me } = usePlanMe({ spaceId: organization?.id }); // null before launch: no plan or seats show anywhere
  const [inviting, setInviting] = useState(false);

  if (!organization) return <OrgLoading />;
  if (members.data && !admin) return <Navigate replace to={sectionPath('organisation')} />; // no longer an admin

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

  return (
    <>
      <PageHeader
        actions={
          <Tooltip title={full ? SEATS.full : ''}>
            <span>
              <Button
                data-mst="invite-teacher"
                disabled={full || !admin}
                onClick={() => setInviting(true)}
                startIcon={<PersonAddAltOutlined />}
                variant="contained"
              >
                {ORG.invite}
              </Button>
            </span>
          </Tooltip>
        }
        subtitle={membersLine(organization.name, me?.plan?.name)}
        title={SET.sections.members}
      />
      <div className="mst-set-main mst-org-page" data-mst="members-section">
        <QueryNotice label="the teachers" query={members} />
        {counts ? <SeatMeter contact={contactHref(me.contact)} counts={counts} /> : null}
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
            <OrgLoading />
          ) : null}
        </section>
        <section className="mst-org-section">
          <h2 className="mst-card-title">{INVITES.title}</h2>
          <QueryNotice label="the invites" query={invites} />
          {invites.data ? (
            <InvitesTable
              holdsSeats={Boolean(me)}
              invites={invites.data}
              organization={organization}
              seats={counts ? { used: counts.used, total: counts.total } : null}
            />
          ) : invites.isPending ? (
            <OrgLoading />
          ) : null}
        </section>
      </div>
      {inviting ? (
        <InviteDialog
          onClose={() => setInviting(false)}
          organization={organization}
          seats={counts ? { used: counts.used, total: counts.total } : null}
        />
      ) : null}
    </>
  );
}
