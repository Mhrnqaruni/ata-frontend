// Whether sign-in or sign-up was opened from an invite link (Phase 1.51, S4.4): the banner's organisation, the token for
// the join, and from the email's link the address it was sent to and its inbox proof (Phase 1.66, SOT-4.2).
// Area: organizations

import { useLocation } from 'react-router-dom';
import { keptProof, keptToken } from './joinToken';
import { JOIN_PATH } from './paths';
import useInvitePreview from './useInvitePreview';

/**
 * The address says `next=/join-organisation` and this tab holds the token. Answers { active, token, proof,
 * organizationName, invitedEmail, hasAccount }; `active` once the link's organisation is known.
 * `invitedEmail` is the address a waiting link was made for, from the email's link or a copied one (F2 and D11; ''
 * for none), so the forms can fill it in. `hasAccount` says whether that address has an account, only with the email's
 * proof (null otherwise). `proof` alone lets sign-up skip the code, for that address.
 */
export default function useJoinInvite() {
  const { search } = useLocation();
  const token = new URLSearchParams(search).get('next') === JOIN_PATH ? keptToken() : '';
  const proof = token ? keptProof() : '';
  const preview = useInvitePreview(token, proof);
  const known = Boolean(token) && Boolean(preview) && !preview.notFound;
  return {
    active: known,
    token,
    proof: known ? proof : '',
    organizationName: known ? preview.organizationName : '',
    invitedEmail: known ? preview.invitedEmail : '',
    hasAccount: known ? preview.hasAccount : null,
  };
}
