// The admin's Invites table (design §3.4; Phase 1.66, 1.65 design §3.6): who each link is for, where it was emailed and how
// that went, its state, and Send again, Cancel or Invite again. Links show only in the dialog, once. Phones get cards.
// Area: organizations

import { useState } from 'react';
import { Button, Card, Chip, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import useAccountEmails from '../../components/auth/useAccountEmails';
import { useSnackbar } from '../../hooks/useSnackbar';
import { cancelInvite, refreshOrganization, sendInviteAgain } from '../../services/organizationService';
import InviteDialog from './InviteDialog';
import { emailLine, rowActions, sendAgainRefusal } from './inviteRules';
import OrgConfirm from './OrgConfirm';
import { inviteChip, inviteLink } from './orgRules';
import { CONFIRM, INVITES } from './orgWords';
import '../../components/common/responsive-table.css';
import './organization.css';

// The actions column (the table's layout is fixed): room for Send again beside Cancel invite, or for one button.
const ACTIONS_WIDTH = { two: 264, one: 160 };
const NO_WRAP = { whiteSpace: 'nowrap' };

/**
 * `invites` is the list as the server sends it: waiting first, then the newest. `seats` ({ used, total }, once plans have
 * launched) goes to the dialog that Invite again and Send again open, as the page passes it to Invite a teacher's.
 */
export default function InvitesTable({ organization, invites, holdsSeats = false, seats = null }) {
  const { showSnackbar } = useSnackbar();
  const emails = useAccountEmails(); // Send again only once the server says it emails (1.65 design §3.7)
  const [cancelling, setCancelling] = useState(null);
  const [sending, setSending] = useState(false); // a Send again on its way: the others wait, as its link opens a dialog
  const [dialog, setDialog] = useState(null); // { start } for Invite again, { sent } after Send again

  async function sendAgain(invite) {
    setSending(true);
    try {
      const { invite: now, token } = await sendInviteAgain(organization.id, invite.id);
      const link = inviteLink(window.location.origin, token);
      setDialog({
        sent: { label: now.label || invite.label, email: now.email || invite.email, link, expiresAt: now.expiresAt },
      });
    } catch (failure) {
      const refusal = sendAgainRefusal(failure);
      if (refusal.emailsOff) void emails.refresh(); // the server stopped emailing: Send again goes
      showSnackbar(refusal.words, 'error');
    } finally {
      setSending(false);
      void refreshOrganization(); // the new time and "sending…", or the list that made it fail
    }
  }

  if (!invites.length) {
    return (
      <Card className="mst-rim">
        <p className="mst-panel-empty">{INVITES.none}</p>
      </Card>
    );
  }
  const rows = invites.map((invite) => ({ invite, can: rowActions(invite, emails.on) }));
  const two = rows.some(({ can }) => can.sendAgain && can.cancel);
  return (
    <Card className="mst-rim">
      <TableContainer>
        <Table aria-label={INVITES.title} className="mst-responsive-table mst-table mst-org-table mst-org-invites">
          <TableHead>
            <TableRow>
              <TableCell>{INVITES.forWhom}</TableCell>
              <TableCell>{INVITES.state}</TableCell>
              <TableCell sx={{ width: two ? ACTIONS_WIDTH.two : ACTIONS_WIDTH.one }} />
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map(({ invite, can }) => {
              const chip = inviteChip(invite, Date.now(), { seats: holdsSeats });
              const line = emailLine(invite);
              return (
                <TableRow key={invite.id}>
                  <TableCell component="th" data-label={INVITES.forWhom} scope="row">
                    <span className="mst-org-who">
                      <span className="mst-person-name">{invite.label}</span>
                      {line ? (
                        <span
                          className="mst-org-email"
                          data-email-state={invite.emailState}
                          data-mst="invite-email-line"
                        >
                          {line}
                        </span>
                      ) : null}
                    </span>
                  </TableCell>
                  <TableCell data-label={INVITES.state}>
                    <Chip color={chip.color} label={chip.label} size="small" />
                  </TableCell>
                  {/* A phone draws this cell as a row: Send again stays first (MUI reverses a right-aligned cell's row). */}
                  <TableCell align="right" data-label="Actions" sx={{ flexDirection: 'row' }}>
                    {can.sendAgain ? (
                      <Button
                        data-mst="send-invite-again"
                        disabled={sending}
                        onClick={() => sendAgain(invite)}
                        size="small"
                        sx={NO_WRAP}
                      >
                        {INVITES.sendAgain}
                      </Button>
                    ) : null}
                    {can.cancel ? (
                      <Button
                        className="mst-org-cancel"
                        data-mst="cancel-invite"
                        onClick={() => setCancelling(invite)}
                        size="small"
                        sx={NO_WRAP}
                      >
                        {INVITES.cancel}
                      </Button>
                    ) : null}
                    {can.inviteAgain ? (
                      <Button
                        data-mst="invite-again"
                        onClick={() => setDialog({ start: { label: invite.label, email: invite.email ?? '' } })}
                        size="small"
                        sx={NO_WRAP}
                      >
                        {INVITES.inviteAgain}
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
      {dialog ? (
        <InviteDialog
          onClose={() => setDialog(null)}
          organization={organization}
          seats={seats}
          sent={dialog.sent ?? null}
          start={dialog.start ?? null}
        />
      ) : null}
    </Card>
  );
}
