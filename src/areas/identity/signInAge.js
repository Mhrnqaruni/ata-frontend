// How old this browser's sign-in is (Phase 1.71, QA R2-1). A parent stays signed in for weeks, but the school's pages want
// a sign-in of today; opening the school side with an old one would throw the person out in the middle of the form.
// Area: identity

const FRESH_FOR = 170 * 60; // seconds; the server takes a sign-in of 180 minutes on the school's side (SOT A-5)

/** Whether the kept sign-in is too old for the school's side. Its age is readable in the sign-in itself (`iat`). */
export function signInIsOld(now = Date.now()) {
  try {
    const [, part] = localStorage.getItem('authToken').split('.');
    const { iat } = JSON.parse(atob(part.replaceAll('-', '+').replaceAll('_', '/')));
    return now / 1000 - iat > FRESH_FOR;
  } catch {
    return false; // no sign-in, or one from before Phase 1.71, which never lives longer than 180 minutes
  }
}
