// Whether sign-in or sign-up was opened from an invite link (Phase 1.51, S4.4): the address says `next=/join-organisation`
// and this tab holds the token. It gives the organisation's name for the banner, and the token for the join itself.
// Area: organizations

import { useLocation } from 'react-router-dom';
import { keptToken } from './joinToken';
import { JOIN_PATH } from './paths';
import useInvitePreview from './useInvitePreview';

/** { active, token, organizationName }; `active` once the link's organisation is known. */
export default function useJoinInvite() {
  const { search } = useLocation();
  const token = new URLSearchParams(search).get('next') === JOIN_PATH ? keptToken() : '';
  const preview = useInvitePreview(token);
  const known = Boolean(token) && Boolean(preview) && !preview.notFound;
  return { active: known, token, organizationName: known ? preview.organizationName : '' };
}
