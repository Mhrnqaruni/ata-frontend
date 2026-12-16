// Where the app goes around a sign-in (Phase 1.59, SOT-5): the page that comes back after a session runs out, and
// where signing in lands. Plain functions, used by the API client, Login and Register.
// Area: identity

import { WIZARD_PATH } from '../areas/assessments/wizardDraft.js';
import { safeFamilyReturn } from '../areas/family/familyPaths.js';
import { JOIN_PATH } from '../areas/organizations/paths.js';
import { keptVoucher } from '../areas/settings/plans/voucherLink.js';

/**
 * The page to come back to after the session ran out on `pathname` + `search`, or '' to sign in afresh: a family page
 * with its query (C-16), the invite page (Phase 1.51), or the wizard unless it's a retry. The wizard comes back
 * without its query, because the kept set-up holds the reading's id.
 */
export function expiryNext(pathname, search = '') {
  if (pathname === '/family' || pathname.startsWith('/family/')) return pathname + search;
  if (pathname === JOIN_PATH) return JOIN_PATH;
  if (pathname === WIZARD_PATH && !new URLSearchParams(search).get('retryJobId')) return WIZARD_PATH;
  return '';
}

/**
 * Where signing in lands, in this order: the family or invite return; a parent's home; for the wizard, its kept
 * set-up (`keptPath`) or Home; otherwise the page that sent them; the plans page while a voucher email's code is kept
 * (Phase 1.67, SOT-7.2: sign-up has no sending page); or Home.
 * - `next`: the `?next=` value, which is used only when it is safe or exactly the wizard's address;
 * - `from`: the location ProtectedRoute sent here (`{ pathname, search }`), if any;
 * - `keptPath`: `wizardDraft.returnPath()` for the user who signed in;
 * - `voucher`: whether this tab keeps a voucher's code (voucherLink.js), read from the tab when not given.
 */
export function landingAfterSignIn({ next, from, user, keptPath, voucher = keptVoucher() !== '' }) {
  const familyReturn = safeFamilyReturn(next || (from ? from.pathname + (from.search || '') : ''));
  if (familyReturn) return familyReturn;
  if (user?.role === 'parent') return '/family';
  if (next === WIZARD_PATH || from?.pathname === WIZARD_PATH) return keptPath || '/';
  return from?.pathname || (voucher ? '/plans' : '/');
}
