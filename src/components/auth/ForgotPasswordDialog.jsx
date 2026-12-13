// The sign-in page's Forgot password dialog (Phase 1.65, SOT-5.2; design.md §3.3, §3.7, §4, §5): while email is on, an
// address, then Send link, with the same answer for every address; while it's off, today's dialog exactly.
// Area: identity

import { useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { useThemeMode } from '../../hooks/useThemeMode';
import authService from '../../services/authService';
import LabeledField from './LabeledField';
import { FORGOT, forgotRefusal, isEmailAddress } from './forgotPassword';
import './forgotPassword.css';

const FORM = 'forgot-password-form';

/**
 * - `open`, `onClose`: as any dialog. While email is on, the sign-in page draws a fresh one for each opening;
 * - `on`: whether the server emails (`options`); off, the dialog is today's;
 * - `email`: the sign-in form's address, to start from; `onOff()`: a 404 said the server stopped emailing.
 */
export default function ForgotPasswordDialog({ open, onClose, on, email, onOff }) {
  const { mode } = useThemeMode();
  const [address, setAddress] = useState(on ? email : '');
  const [sending, setSending] = useState(false);
  const [badAddress, setBadAddress] = useState(false);
  const [problem, setProblem] = useState('');
  const [sentTo, setSentTo] = useState('');

  async function send(event) {
    event.preventDefault();
    const typed = address.trim();
    if (sending) return;
    if (!isEmailAddress(typed)) {
      setBadAddress(true);
      return;
    }
    setSending(true);
    setProblem('');
    try {
      await authService.forgotPassword(typed);
      setSentTo(typed);
    } catch (error) {
      const refusal = forgotRefusal(error);
      if (refusal.off) onOff();
      else if (refusal.badAddress) setBadAddress(true);
      else setProblem(refusal.words);
    } finally {
      setSending(false);
    }
  }

  const title = !on ? FORGOT.offTitle : sentTo ? FORGOT.sentTitle : FORGOT.title;
  return (
    <Dialog
      fullWidth
      maxWidth="xs"
      onClose={onClose}
      open={open}
      PaperProps={{ className: 'mst-glass mst-dialog', 'data-mode': mode }}
      slotProps={{ backdrop: { className: `mst-dialog-backdrop is-${mode}` } }}
    >
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        {title}
        <IconButton aria-label="close" disabled={sending} edge="end" onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      {!on ? (
        <>
          <DialogContent>
            <Typography variant="body2" sx={{ mb: 2 }}>
              {FORGOT.offLine}
            </Typography>
            <LabeledField
              autoFocus
              id="recovery-email"
              label={FORGOT.field}
              onChange={(event) => setAddress(event.target.value)}
              type="email"
              value={address}
            />
          </DialogContent>
          <DialogActions sx={{ p: 2, pt: 0 }}>
            <Button onClick={onClose} variant="outlined">
              {FORGOT.cancel}
            </Button>
            <Button disabled variant="contained">
              {FORGOT.offButton}
            </Button>
          </DialogActions>
        </>
      ) : sentTo ? (
        <>
          <DialogContent>
            <Typography variant="body2">
              {FORGOT.sentBefore}
              <strong className="mst-forgot-email">{sentTo}</strong>
              {FORGOT.sentAfter}
            </Typography>
            <Typography className="mst-forgot-spam" variant="body2">
              {FORGOT.spam}
            </Typography>
          </DialogContent>
          <DialogActions sx={{ p: 2, pt: 0 }}>
            <Button autoFocus data-mst="forgot-done" onClick={onClose} variant="contained">
              {FORGOT.done}
            </Button>
          </DialogActions>
        </>
      ) : (
        <>
          <DialogContent>
            <Typography variant="body2" sx={{ mb: 2 }}>
              {FORGOT.line}
            </Typography>
            {problem ? (
              <Alert severity="error" sx={{ mb: 2 }}>
                {problem}
              </Alert>
            ) : null}
            {/* Send link sits in the dialog's foot, tied to this form, so Enter in the field sends too. */}
            <form id={FORM} noValidate onSubmit={send}>
              <LabeledField
                autoComplete="email"
                autoFocus
                disabled={sending}
                error={badAddress}
                helperText={badAddress ? FORGOT.badAddress : undefined}
                id="forgot-email"
                label={FORGOT.field}
                name="forgot-email"
                onChange={(event) => {
                  setAddress(event.target.value);
                  setBadAddress(false);
                }}
                type="email"
                value={address}
              />
            </form>
          </DialogContent>
          <DialogActions sx={{ p: 2, pt: 0 }}>
            <Button disabled={sending} onClick={onClose} variant="outlined">
              {FORGOT.cancel}
            </Button>
            <Button data-mst="send-reset-link" disabled={sending} form={FORM} type="submit" variant="contained">
              {sending ? FORGOT.sending : FORGOT.send}
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
