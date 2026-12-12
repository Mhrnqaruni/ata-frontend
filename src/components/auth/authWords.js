// The words of sign-up's form and code step (Phase 1.65, design.md §3.2, §4 and §5; S7). One place, so the copy is read
// and changed together; a function takes what the sentence names.
// Area: identity

// No-break spaces (\u00a0) keep "4 more tries" on one line on a phone (design §6, QD).
const tries = (n) => `You have ${n}\u00a0more\u00a0${n === 1 ? 'try' : 'tries'}.`;

export const CODE = {
  title: 'Check your email',
  sentTo: 'Enter the 6-digit code we sent to ', // then the address in bold, then "."
  field: 'Code',
  button: 'Create account',
  sendAgain: 'Send again',
  sendAgainIn: (time) => `Send again in ${time}`,
  differentEmail: 'Use a different email',
  // Under the field before any error (trial finding 1): how long the code works, from the API's `expires_in_minutes`,
  // and where else to look. After Send again, `sentAgain` says it instead.
  lasts: (minutes) =>
    `It works for ${minutes}\u00a0${minutes === 1 ? 'minute' : 'minutes'}. Not there? Check spam or junk.`,
  sentAgain: "New code sent. Check spam if it doesn't arrive.",
  // Create account pressed with fewer than 6 digits, under the field (trial finding 2).
  short: 'Enter the 6-digit code from your email',
  // A wrong code; after Send again it says to use the newest one (D19). Without a count, the count is left out.
  wrong: (left, newest) =>
    [
      "That code isn't right.",
      newest ? 'Use the newest code.' : '',
      Number.isInteger(left) && left > 0 ? tries(left) : '',
    ]
      .filter(Boolean)
      .join(' '),
  locked: 'Too many wrong tries. Send a new code.',
  expired: 'This code has expired. Send a new code.',
  used: 'This code has been used. Send a new code.',
  tooManyCodes: (wait) => `Too many codes. Try again in ${wait}.`,
  network: 'Too many tries from this network. Try again in a few minutes.',
  sendFailed: "Couldn't send the code. Try again.",
  // Under Email on the form: an address with a character outside ASCII (EMAIL_NOT_SUPPORTED).
  notSupported: "We can't send email to this address. Use one without accents or non-English letters.",
  // Under Email on the form: an address the server's address check refuses (its 422), in the form's own words.
  badAddress: 'Please enter a valid email address.',
  accountExists: 'An account with this email already exists.',
  signIn: 'Sign in',
  createFailed: "Couldn't create the account. Try again.",
};

// The sign-up form's button and the words its own checks say (since October 2026). While email is on, the button only
// sends the code, so it says Continue; the code step's button makes the account (trial finding 3). A press says what
// each field and the box need (trial finding 16).
export const FORM = {
  continue: 'Continue',
  create: 'Create account',
  name: 'Full name must be at least 3 characters.',
  email: 'Please enter a valid email address.',
  password: 'Password must be at least 8 characters.',
  terms: 'Tick the box to accept the terms',
};
