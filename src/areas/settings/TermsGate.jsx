// The terms dialog (Phase 1.53, design §0 and §3.10; Phase 1.59, #378): "Our terms", with Accept and Later. Later closes it and tells
// the server, which asks again after a day; it blocks nothing this phase. Teachers and parents see the same words, after launch.
// Area: settings

import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Link } from '@mui/material';
import { useAuth } from '../../hooks/useAuth';
import authService from '../../services/authService';
import { gateOpen, termsVersion } from './terms';
import { TERMS } from './termsWords';

export default function TermsGate() {
  const { user, refreshUser } = useAuth();
  const [closed, setClosed] = useState(false); // Accept or Later was pressed on this page, even if the call didn't get through
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!gateOpen(user, { closed })) return null;

  async function accept() {
    setBusy(true);
    setError('');
    try {
      await authService.acceptTerms(termsVersion(user));
      setClosed(true);
      refreshUser().catch(() => {}); // the account no longer needs them
    } catch (failure) {
      // An old page: the terms changed since it was opened. The account is read again, so Accept sends the new version.
      const changed = failure.response?.data?.code === 'TERMS_VERSION_CHANGED';
      if (changed) await refreshUser().catch(() => {});
      setError(changed ? TERMS.changed : TERMS.failed);
      setBusy(false);
    }
  }

  // Later never blocks: the dialog closes at once, and the server is told so it stops asking for a day. If that doesn't get
  // through the server just asks again, so a failure is ignored.
  function later() {
    setClosed(true);
    const version = termsVersion(user);
    if (!version) return;
    authService
      .termsLater(version)
      .then(() => refreshUser()) // the account then says no, so the other mode's dialog doesn't ask again
      .catch(() => {});
  }

  return (
    <Dialog
      aria-labelledby="terms-title"
      fullWidth
      maxWidth="xs"
      onClose={busy ? undefined : later}
      open
      PaperProps={{ 'data-mst': 'terms-gate' }}
    >
      <DialogTitle id="terms-title">{TERMS.title}</DialogTitle>
      <DialogContent>
        <DialogContentText>
          {TERMS.lead}
          <Link href={TERMS.termsUrl} rel="noopener noreferrer" target="_blank">
            {TERMS.termsName}
          </Link>
          {TERMS.and}
          <Link href={TERMS.privacyUrl} rel="noopener noreferrer" target="_blank">
            {TERMS.privacyName}
          </Link>
          {TERMS.end}
        </DialogContentText>
        {error ? (
          <DialogContentText color="error" role="alert" sx={{ mt: 1.5 }}>
            {error}
          </DialogContentText>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button data-mst="terms-later" disabled={busy} onClick={later}>
          {TERMS.later}
        </Button>
        <Button data-mst="terms-accept" disabled={busy} onClick={accept} variant="contained">
          {busy ? TERMS.accepting : TERMS.accept}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
