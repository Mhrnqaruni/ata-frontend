// The line at the top of sign-in and sign-up when they were opened from an invite link (design §3.6): which
// organisation the person is signing in or creating an account to join.
// Area: organizations

import { Alert } from '@mui/material';
import { JOIN } from './orgWords';

/** `kind` is 'sign-in' or 'create'; `organizationName` is from useJoinInvite, and nothing shows without one. */
export default function JoinBanner({ kind, organizationName }) {
  if (!organizationName) return null;
  return (
    <Alert data-mst="join-banner" severity="info" sx={{ width: '100%', mb: 2 }}>
      {kind === 'create' ? JOIN.createBanner(organizationName) : JOIN.signInBanner(organizationName)}
    </Alert>
  );
}
