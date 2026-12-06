// The admin's Invites table (design §3.4): who each link is for and its state, with Cancel on the waiting ones. Links
// are never shown here, because the token is shown once, when the link is made. On a phone each row is a card.
// Area: organizations

import { useState } from 'react';
import { Button, Card, Chip, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import { useSnackbar } from '../../hooks/useSnackbar';
import { cancelInvite, refreshOrganization } from '../../services/organizationService';
import OrgConfirm from './OrgConfirm';
import { inviteChip } from './orgRules';
import { CONFIRM, INVITES } from './orgWords';
import '../../components/common/responsive-table.css';
import './organization.css';

/** `invites` is the list as the server sends it: waiting first, then the newest. */
export default function InvitesTable({ organization, invites, holdsSeats = false }) {
  const { showSnackbar } = useSnackbar();
  const [cancelling, setCancelling] = useState(null);

  if (!invites.length) {
    return (
      <Card className="mst-rim">
        <p className="mst-panel-empty">{INVITES.none}</p>
      </Card>
    );
  }
  return (
    <Card className="mst-rim">
      <TableContainer>
        <Table aria-label={INVITES.title} className="mst-responsive-table mst-table mst-org-table mst-org-invites">
          <TableHead>
            <TableRow>
              <TableCell>{INVITES.forWhom}</TableCell>
              <TableCell>{INVITES.state}</TableCell>
              <TableCell sx={{ width: 120 }} />
            </TableRow>
          </TableHead>
          <TableBody>
            {invites.map((invite) => {
              const chip = inviteChip(invite, Date.now(), { seats: holdsSeats });
              return (
                <TableRow key={invite.id}>
                  <TableCell component="th" data-label={INVITES.forWhom} scope="row">
                    <span className="mst-person-name">{invite.label}</span>
                  </TableCell>
                  <TableCell data-label={INVITES.state}>
                    <Chip color={chip.color} label={chip.label} size="small" />
                  </TableCell>
                  <TableCell align="right" data-label="Actions">
                    {invite.state === 'waiting' ? (
                      <Button
                        className="mst-org-cancel"
                        data-mst="cancel-invite"
                        onClick={() => setCancelling(invite)}
                        size="small"
                        sx={{ whiteSpace: 'nowrap' }}
                      >
                        {INVITES.cancel}
                      </Button>
                    ) : null}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
      {cancelling ? (
        <OrgConfirm
          cancelLabel={CONFIRM.keep}
          confirmLabel={CONFIRM.cancelInvite}
          line={CONFIRM.cancelInviteLine}
          onClose={() => setCancelling(null)}
          orgName={organization.name}
          run={async () => {
            await cancelInvite(organization.id, cancelling.id);
            await refreshOrganization();
            showSnackbar(CONFIRM.inviteCancelled, 'success');
          }}
          title={CONFIRM.cancelInviteTitle(cancelling.label)}
        />
      ) : null}
    </Card>
  );
}
