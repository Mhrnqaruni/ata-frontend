// The Invite a teacher dialog (design §3.5; Phase 1.66, 1.65 design §3.6): who the link is for and, while emails are on,
// their email; then the link, shown once with Copy link, and where it was emailed. The token stays in this dialog's state.
// Area: organizations

import { useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import useAccountEmails from '../../components/auth/useAccountEmails';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import { useSnackbar } from '../../hooks/useSnackbar';
import { codeOf, createInvite, refreshOrganization } from '../../services/organizationService';
import { isPlanLimit } from '../settings/planLimit';
import { emailRefusal } from './inviteRules';
import { formatDate, inviteLink } from './orgRules';
import { INVITE, codeWords } from './orgWords';
import { INVITE_SEATS } from './planWords';
import './organization.css';
import './plan-cards.css';

const LABEL_MAX = 80;
const EMAIL_MAX = 320; // the invitation's email column
// "Sent to {email}.": the warning line's layout, in ink, with the check mark in the success colour. A long address wraps.
const SENT_LINE = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: 1,
  m: 0,
  fontSize: 14,
  lineHeight: '20px',
  color: 'var(--mst-ink)',
  '& svg': { flex: 'none', mt: '1px', fontSize: 18, color: 'var(--mst-ok)' },
  '& span': { minWidth: 0, overflowWrap: 'anywhere' },
};

/**
 * Mounted afresh each time it opens. `onClose` closes it. `seats` is { used, total } once plans have launched: the dialog then
 * says how many seats are used as the admin goes, and offers every link made here at once (the links are never read back).
 * Phase 1.66: `start` fills the form in ({ label, email }: Invite again), and `sent` opens it on a link just emailed again
 * ({ label, email, link, expiresAt }: Send again).
 */
export default function InviteDialog({ organization, onClose, seats = null, start = null, sent = null }) {
  const { showSnackbar } = useSnackbar();
  const emails = useAccountEmails(); // Their email shows only once the server says it emails (1.65 design §3.7)
  const [label, setLabel] = useState(start?.label ?? '');
  const [email, setEmail] = useState(start?.email ?? '');
  const [made, setMade] = useState(sent ? { ...sent, again: true } : null); // { label, link, expiresAt, email, again }
  const [links, setLinks] = useState(sent ? [{ label: sent.label, link: sent.link }] : []); // for Copy all
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(''); // under Who is it for?, and in the link step
  const [emailError, setEmailError] = useState(''); // under Their email
  const [capAlert, setCapAlert] = useState(''); // too many invitation emails, in an alert
  const [asking, setAsking] = useState(false); // "Close without copying?"
  const field = useRef(null);
  const address = emails.on ? email.trim() : ''; // the address Send invite emails; none while emails are off

  async function create(event) {
    event.preventDefault();
    const trimmed = label.trim();
    if (busy) return;
    if (!trimmed) return setError(INVITE.enterLabel);
    setBusy(true);
    setError('');
    setEmailError('');
    setCapAlert('');
    try {
      const { invite, token, emailed } = await createInvite(organization.id, trimmed, address);
      const link = inviteLink(window.location.origin, token);
      const shown = invite.label || trimmed;
      setMade({ label: shown, link, expiresAt: invite.expiresAt, email: emailed ? invite.email || address : '' });
      setLinks((now) => [...now, { label: shown, link }]);
      setCopied(false);
      void refreshOrganization();
    } catch (failure) {
      refused(failure, trimmed);
    } finally {
      setBusy(false);
    }
  }

  // Says a refused create where it belongs: the email's refusals under Their email or in the alert, the rest as before.
  function refused(failure, trimmed) {
    // With no answer, or a server failure, the link may exist without our having seen it.
    const unsure = !failure?.response || failure.response.status >= 500;
    const aboutEmail = unsure ? null : emailRefusal(failure, Boolean(address));
    if (aboutEmail?.place === 'email') return setEmailError(aboutEmail.words);
    if (aboutEmail) return setCapAlert(aboutEmail.words);
    // A plan refusal (no seat left) has its dialog open, and says its own words here.
    const words = isPlanLimit(failure)
      ? failure.message
      : codeWords(codeOf(failure), organization.name, INVITE.createFailed);
    setError(unsure ? INVITE.lost(trimmed) : words);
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
    setEmail('');
    setCopied(false);
    setError('');
    setEmailError('');
    setCapAlert('');
  };
  // An emailed link is in their inbox, so closing doesn't ask; a link shown only here asks until it has been copied.
  const finish = () => (made && !made.email && !copied ? setAsking(true) : onClose());
  // Create link makes a link to copy; Send invite also emails it (1.65 design §3.6).
  const emailing = Boolean(address);
  const mainWords = busy ? (emailing ? INVITE.sending : INVITE.creating) : emailing ? INVITE.send : INVITE.create;

  return (
    <>
      <Dialog
        aria-labelledby="invite-teacher"
        fullWidth
        maxWidth="xs"
        onClose={busy ? undefined : finish}
        open
        PaperProps={{
          component: made ? 'div' : 'form',
          onSubmit: create,
          noValidate: !made, // Their email's refusals are said under it, in the app's words, not by the browser
          'data-mst': 'invite-dialog',
        }}
      >
        {made ? (
          <>
            <DialogTitle id="invite-teacher">{INVITE.linkTitle(made.label)}</DialogTitle>
            <DialogContent sx={{ display: 'grid', gap: 1.5 }}>
              {made.email ? (
                <Typography component="p" data-mst="invite-sent" sx={SENT_LINE}>
                  <CheckRounded aria-hidden="true" />
                  <span>{made.again ? INVITE.sentAgain(made.email) : INVITE.sentTo(made.email)}</span>
                </Typography>
              ) : null}
              <TextField
                autoFocus
                fullWidth
                inputProps={{ readOnly: true, 'aria-label': INVITE.linkLabel, className: 'mst-invite-link' }}
                inputRef={field}
                onFocus={(event) => event.target.select()}
                value={made.link}
              />
              {/* Emailed, the email carries the link, so Copy link is the lesser button (1.65 design §3.6). */}
              <Button
                data-mst="copy-invite-link"
                onClick={copy}
                startIcon={copied ? <CheckRounded /> : <ContentCopyRounded />}
                variant={made.email ? 'outlined' : 'contained'}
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
              {made.email ? null : (
                <div className="mst-invite-warning">
                  <WarningAmberRounded aria-hidden="true" />
                  <span>{INVITE.warning}</span>
                </div>
              )}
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
              {capAlert ? (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {capAlert}
                </Alert>
              ) : null}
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
              {emails.on ? (
                <TextField
                  autoComplete="off"
                  disabled={busy}
                  error={Boolean(emailError)}
                  fullWidth
                  helperText={emailError || INVITE.emailHelp}
                  inputProps={{ maxLength: EMAIL_MAX, autoCapitalize: 'none', spellCheck: false }}
                  label={INVITE.email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setEmailError('');
                  }}
                  sx={{ mt: 2 }}
                  type="email"
                  value={email}
                />
              ) : null}
              {seats ? <p className="mst-invite-seats">{INVITE_SEATS.line(seats.used, seats.total)}</p> : null}
            </DialogContent>
            <DialogActions>
              <Button disabled={busy} onClick={onClose}>
                {INVITE.cancel}
              </Button>
              <Button data-mst="invite-create" disabled={busy} type="submit" variant="contained">
                {mainWords}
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
