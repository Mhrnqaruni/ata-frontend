// A voucher code from an email's link, /plans#voucher=CODE (Phase 1.67, SOT-7.2, design §3.1): kept for this tab at
// start-up, before any page or sign-in, so it survives signing in or up; the fragment then leaves the address bar.
// Area: settings

import { VOUCHER } from './voucherWords.js';

const KEY = 'mst-voucher';
const FRAGMENT = /^#voucher=([^&]*)$/;
// MST makes every code from these 30 symbols, 6 to 8 of them (D14; the backend's vouchers/services/codes.py).
const CODE = /^[ABCDEFGHJKMNPQRSTVWXYZ23456789]{6,8}$/;

/** The code in a link's fragment value, as the server reads codes (no spaces or dashes, upper case), or '' for none. */
export function codeFromFragment(hash) {
  const match = FRAGMENT.exec(String(hash ?? ''));
  if (!match) return '';
  let value;
  try {
    value = decodeURIComponent(match[1]);
  } catch {
    return '';
  }
  const code = value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return CODE.test(code) ? code : '';
}

/** The kept code, or '' for none. */
export function keptVoucher() {
  try {
    return globalThis.sessionStorage?.getItem(KEY) || '';
  } catch {
    return '';
  }
}

/** The sign-in and sign-up pages' line while a code waits (design §5.1, in 1.66's place for an invite), or null. */
export const voucherLead = () => (keptVoucher() ? VOUCHER.signIn : null);

/** Forgets the kept code: the box has taken it. */
export function clearVoucher() {
  try {
    globalThis.sessionStorage?.removeItem(KEY);
  } catch {
    /* storage is optional */
  }
}

/**
 * At start-up (main.jsx, before the first render): a `#voucher=CODE` fragment whose code has the code's shape is kept
 * for this tab, and the fragment leaves the address bar and its history entry, so the code isn't left in view or logged.
 * Anything else in the fragment is left alone; `#voucher` alone is the box's own link and stays for the page.
 */
export function keepVoucherLink() {
  const { hash, pathname, search } = window.location;
  if (!FRAGMENT.test(hash)) return;
  const code = codeFromFragment(hash);
  try {
    if (code) sessionStorage.setItem(KEY, code);
  } catch {
    return; // without storage the fragment stays, and the plans page reads the code there
  }
  window.history.replaceState(window.history.state, '', pathname + search);
}
