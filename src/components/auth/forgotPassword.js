// "Forgot your password?": the address that opens it, and whether an email address is one worth sending to. Plain rules.
// Area: identity

/** An address worth sending to, after trimming: the school's sign-up form tests with it. */
export const isEmailAddress = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? '').trim());

/** `/login?forgot=1` (the new-password pages and the "changed" email) opens the window. */
export const askedByLink = (search) => new URLSearchParams(search ?? '').get('forgot') === '1';

/** The address's query without `forgot`, every other parameter kept: closing the window takes it out (design §3.3). */
export function withoutForgot(search) {
  const params = new URLSearchParams(search ?? '');
  params.delete('forgot');
  const rest = params.toString();
  return rest ? `?${rest}` : '';
}
