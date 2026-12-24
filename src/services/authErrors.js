// How the sign-in pages read the auth answers (Phase 1.65, SOT-4.5, SOT-10, D21): a refusal keeps the server's code and
// its extra fields in camelCase, and `options` is false for any answer but a clear yes. Pure, so each is tested.
// Area: identity

const numberOrNull = (value) => (Number.isFinite(value) ? value : null);

/**
 * The error an auth call throws: the server's words (or `fallback`), with `status`, the server's `code` ('' for none),
 * `triesLeft` (CODE_WRONG), `retryAfterSeconds` (TOO_MANY_CODES) and the request's `reference`. The code is read from the
 * answer's body only, never from axios's own `error.code` ('ERR_BAD_REQUEST', 'ERR_NETWORK' and the like).
 */
export function authError(error, fallback) {
  const data = error?.response?.data;
  const detail = data?.detail;
  const message = typeof detail === 'string' && detail ? detail : fallback;
  return Object.assign(new Error(message, { cause: error }), {
    status: error?.response?.status,
    code: typeof data?.code === 'string' ? data.code : '',
    triesLeft: numberOrNull(data?.tries_left),
    retryAfterSeconds: numberOrNull(data?.retry_after_seconds),
    reference: error?.reference,
  });
}

/** `GET /api/auth/options` as the pages hold it: { accountEmails }, true only for `{"account_emails": true}`. */
export const readOptions = (data) => ({
  accountEmails: data?.account_emails === true,
  supportContact: String(data?.support_contact ?? ''),
});

/** A sent code (202): { expiresInMinutes, resendAfterSeconds }, with D1's 10 minutes and 60 seconds when unsaid. */
export const readCodeSent = (data) => ({
  expiresInMinutes: numberOrNull(data?.expires_in_minutes) ?? 10,
  resendAfterSeconds: numberOrNull(data?.resend_after_seconds) ?? 60,
});
