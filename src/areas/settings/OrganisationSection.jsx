// Settings → Organisation (design §3.6): the organisation's name, its plan and "you have a seat" (after launch), then Leave
// for a member or Open organisation settings for an admin.
// Area: settings

import { Button } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import LeaveSection from '../organizations/LeaveSection';
import { useSpace } from '../organizations/SpaceProvider';
import { orgSeatLine } from './planLine';
import { usePlanMe } from './queries';
import { ORGANISATION } from './words';
import './settings.css';

export default function OrganisationSection() {
  const organization = useSpace()?.organization;
  const navigate = useNavigate();
  const { me } = usePlanMe({ spaceId: organization?.id }); // the organisation's own plan, from either space
  if (!organization) return null;
  const admin = organization.role === 'admin';
  const line = orgSeatLine(me);
  return (
    <section className="mst-g1 mst-rim mst-set-card mst-set-org" data-mst="settings-organisation">
      <h3 className="mst-set-org-name">{organization.name}</h3>
      {line ? <p className="mst-set-org-line">{line}</p> : null}
      {admin ? (
        <Button data-mst="open-organisation" onClick={() => navigate('/organisation')} variant="outlined">
          {ORGANISATION.open}
        </Button>
      ) : (
        <LeaveSection block={null} organization={organization} />
      )}
    </section>
  );
}
