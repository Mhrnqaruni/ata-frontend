// The Invite a teacher dialog (design §3.5): who the link is for, then the link itself, shown this one time with
// Copy link. Closing before it was copied asks first. The token stays in this dialog's state, never in a cache.
// Area: organizations

import { useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import { useSnackbar } from '../../hooks/useSnackbar';
import { codeOf, createInvite, refreshOrganization } from '../../services/organizationService';
import { isPlanLimit } from '../settings/planLimit';
import { formatDate, inviteLink } from './orgRules';
import { INVITE, codeWords } from './orgWords';
import { INVITE_SEATS } from './planWords';
import './organization.css';
import './plan-cards.css';

const LABEL_MAX = 80;

/**
 * Mounted afresh each time it opens. `onClose` closes it. `seats` is { used, total } once plans have launched: the dialog then
 * says how many seats are used as the admin goes, and offers every link made here at once (the links are never read back).
 */
export default function InviteDialog({ organization, onClose, seats = null }) {
  const { showSnackbar } = useSnackbar();
  const [label, setLabel] = useState('');
  const [made, setMade] = useState(null); // { label, link, expiresAt }: the link, once it exists
  const [links, setLinks] = useState([]); // every link made in this dialog: { label, link }, for Copy all
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false); // "Close without copying?"
  const field = useRef(null);

  async function create(event) {
    event.preventDefault();
    const trimmed = label.trim();
    if (busy) return;
    if (!trimmed) return setError(INVITE.enterLabel);
    setBusy(true);
    setError('');
    try {
      const { invite, token } = await createInvite(organization.id, trimmed);
      const link = inviteLink(window.location.origin, token);
      setMade({ label: invite.label || trimmed, link, expiresAt: invite.expiresAt });
      setLinks((now) => [...now, { label: invite.label || trimmed, link }]);
      setCopied(false);
      void refreshOrganization();
    } catch (failure) {
      // With no answer, or a server failure, the link may exist without our having seen it.
      const unsure = !failure?.response || failure.response.status >= 500;
      // A plan refusal (no seat left) has its dialog open, and says its own words here.
      const words = isPlanLimit(failure)
        ? failure.message
        : codeWords(codeOf(failure), organization.name, INVITE.createFailed);
      setError(unsure ? INVITE.lost(trimmed) : words);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(made.link);
      setCopied(true);
      setError('');
      showSnackbar(INVITE.copiedToast, 'success');
    } catch {
      setError(INVITE.copyFailed);
      field.current?.select();
    }
  }

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(links.map((each) => INVITE_SEATS.allLine(each.label, each.link)).join('\n'));
      setCopied(true); // every link has been copied, so closing needs no warning
      setError('');
      showSnackbar(INVITE_SEATS.copiedAllToast, 'success');
    } catch {
      setError(INVITE.copyFailed);
    }
  }

  const another = () => {
    setMade(null);
    setLabel('');
    setCopied(false);
    setError('');
  };
  const finish = () => (made && !copied ? setAsking(true) : onClose());

  return (
    <>
      <Dialog
        aria-labelledby="invite-teacher"
        fullWidth
        maxWidth="xs"
        onClose={busy ? undefined : finish}
        open
        PaperProps={{ component: made ? 'div' : 'form', onSubmit: create, 'data-mst': 'invite-dialog' }}
      >
        {made ? (
          <>
            <DialogTitle id="invite-teacher">{INVITE.linkTitle(made.label)}</DialogTitle>
            <DialogContent sx={{ display: 'grid', gap: 1.5 }}>
              <TextField
                autoFocus
                fullWidth
                inputProps={{ readOnly: true, 'aria-label': INVITE.linkLabel, className: 'mst-invite-link' }}
                inputRef={field}
                onFocus={(event) => event.target.select()}
                value={made.link}
              />
              <Button
                data-mst="copy-invite-link"
                onClick={copy}
                startIcon={copied ? <CheckRounded /> : <ContentCopyRounded />}
                variant="contained"
              >
                {copied ? INVITE.copied : INVITE.copy}
              </Button>
              {links.length > 1 ? (
                <Button
                  data-mst="copy-all-invite-links"
                  onClick={copyAll}
                  startIcon={<ContentCopyRounded />}
                  variant="outlined"
                >
                  {INVITE_SEATS.copyAll(links.length)}
                </Button>
              ) : null}
              {error ? <Alert severity="error">{error}</Alert> : null}
              <div className="mst-invite-warning">
                <WarningAmberRounded aria-hidden="true" />
                <span>{INVITE.warning}</span>
              </div>
              <Typography className="mst-invite-works">
                {INVITE.works(formatDate(made.expiresAt, { long: true }))}
              </Typography>
              {seats ? <p className="mst-invite-seats">{INVITE_SEATS.line(seats.used, seats.total)}</p> : null}
            </DialogContent>
            <DialogActions>
              <Button onClick={another}>{INVITE.another}</Button>
              <Button data-mst="invite-done" onClick={finish} variant="outlined">
                {INVITE.done}
              </Button>
            </DialogActions>
          </>
        ) : (
          <>
            <DialogTitle id="invite-teacher">{INVITE.title}</DialogTitle>
            <DialogContent>
              <TextField
                autoFocus
                disabled={busy}
                error={Boolean(error)}
                fullWidth
                helperText={error || undefined}
                inputProps={{ maxLength: LABEL_MAX }}
                label={INVITE.who}
                onChange={(event) => setLabel(event.target.value)}
                placeholder={INVITE.placeholder}
                value={label}
              />
              {seats ? <p className="mst-invite-seats">{INVITE_SEATS.line(seats.used, seats.total)}</p> : null}
            </DialogContent>
            <DialogActions>
              <Button disabled={busy} onClick={onClose}>
                {INVITE.cancel}
              </Button>
              <Button disabled={busy} type="submit" variant="contained">
                {busy ? INVITE.creating : INVITE.create}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
      {asking ? (
        <ConfirmationModal
          cancelLabel={INVITE.back}
          confirmLabel={INVITE.close}
          description={INVITE.closeLine}
          destructive={false}
          onClose={() => setAsking(false)}
          onConfirm={onClose}
          open
          title={INVITE.closeTitle}
        />
      ) : null}
    </>
  );
}
