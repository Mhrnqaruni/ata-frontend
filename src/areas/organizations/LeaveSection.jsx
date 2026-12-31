// The Leave button at the end of the organisation page (design §3.4). The last admin can't leave, and the reason is
// under the button: make another teacher an admin first, or, as the only teacher, delete the organisation below.
// Area: organizations

import { useState } from 'react';
import { Button } from '@mui/material';
import { leaveOrganization } from '../../services/organizationService';
import { useMoves } from '../space_moves/queries';
import OrgConfirm from './OrgConfirm';
import { CONFIRM, ORG } from './orgWords';
import useBackToPersonal from './useBackToPersonal';
import './organization.css';

/** `block` is null (they can leave), 'only-admin' or 'only-teacher' (see leaveBlock). */
export default function LeaveSection({ organization, block }) {
  const backToPersonal = useBackToPersonal();
  const [asking, setAsking] = useState(false);
  const here = useMoves().data?.places.find((place) => place.id === organization.id);

  return (
    <section className="mst-org-leave">
      <Button
        className="mst-org-leave-button"
        data-mst="leave-organisation"
        disabled={Boolean(block)}
        onClick={() => setAsking(true)}
        variant="outlined"
      >
        {ORG.leave(organization.name)}
      </Button>
      {block === 'only-admin' ? <p className="mst-org-leave-why">{ORG.leaveOnlyAdmin}</p> : null}
      {block === 'only-teacher' ? <p className="mst-org-leave-why">{ORG.leaveOnlyTeacher(organization.name)}</p> : null}
      {asking ? (
        <OrgConfirm
          confirmLabel={CONFIRM.leave}
          line={CONFIRM.leaveLine(organization.name, here?.take_back_until)}
          onClose={() => setAsking(false)}
          orgName={organization.name}
          run={async () => {
            await leaveOrganization(organization.id);
            await backToPersonal(CONFIRM.left(organization.name)); // out of it: Personal's Home, with the snackbar
          }}
          title={CONFIRM.leaveTitle(organization.name)}
        />
      ) : null}
    </section>
  );
}
