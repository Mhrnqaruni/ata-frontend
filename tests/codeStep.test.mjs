// The code page's rules (Phase 1.65, S4.2; SOT-4.2, SOT-4.5; design.md §3.2, §4, §5; T-13): the code field's cleaning, the
// countdown's words, the refusal words and the three kinds of 429. The pages themselves: entryPages.test.mjs.
// S6.1 (the Designer's QD fixes): a number keeps its word with a no-break space (\u00a0).
// Area: identity
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanCode,
  clockLabel,
  isAccountExists,
  registerRefusal,
  sendRefusal,
  waitWords,
} from '../src/components/auth/codeRules.js';

const NETWORK = 'Too many tries from this network. Try again in a few minutes.';
const NOT_SUPPORTED = "We can't send email to this address. Use one without accents or non-English letters.";

// An auth refusal as authService throws it (S4.1): the status, the server's code and its extra fields.
const refusal = (status, code = '', extra = {}) =>
  Object.assign(new Error('Refused'), { status, code, triesLeft: null, retryAfterSeconds: null, ...extra });

test('the code field keeps the digits, the first six: a pasted " 123456", "123456\\n" or "123 456" is the code', () => {
  assert.deepEqual([' 123456', '123456\n', '123 456', '1234567', '12a34', '', undefined].map(cleanCode), [
    '123456',
    '123456',
    '123456',
    '123456',
    '1234',
    '',
    '',
  ]);
});

test('the countdown: "M:SS", then "H:MM:SS" from an hour, and never below 0', () => {
  assert.deepEqual([60, 59, 42, 9, 0, -3, 3600, 3725].map(clockLabel), [
    '1:00',
    '0:59',
    '0:42',
    '0:09',
    '0:00',
    '0:00',
    '1:00:00',
    '1:02:05',
  ]);
});

test('"Too many codes" says how long, rounded up so never too early: minutes, then hours from 60 minutes', () => {
  // A no-break space holds the number to its word, so a phone never breaks between them (design §6, QD).
  assert.deepEqual([1, 61, 1800, 3540, 3541, 3600, 3601, 86_400].map(waitWords), [
    '1\u00a0minute',
    '2\u00a0minutes',
    '30\u00a0minutes',
    '59\u00a0minutes',
    '1\u00a0hour',
    '1\u00a0hour',
    '2\u00a0hours',
    '24\u00a0hours',
  ]);
});

test("a refused code is said on the field in design §5's words; locked, expired and used wait for a new code", () => {
  assert.deepEqual(registerRefusal(refusal(400, 'CODE_WRONG', { triesLeft: 4 })), {
    place: 'field',
    words: "That code isn't right. You have 4\u00a0more\u00a0tries.",
    lock: false,
    signIn: false,
  });
  // "1 more try" stays on one line: no-break spaces between the number and its words (design §6, QD).
  assert.equal(
    registerRefusal(refusal(400, 'CODE_WRONG', { triesLeft: 1 })).words,
    "That code isn't right. You have 1\u00a0more\u00a0try."
  );
  assert.equal(
    registerRefusal(refusal(400, 'CODE_WRONG', { triesLeft: 1 }), { sentAgain: true }).words,
    "That code isn't right. Use the newest code. You have 1\u00a0more\u00a0try."
  );
  for (const [status, code, words] of [
    [429, 'CODE_LOCKED', 'Too many wrong tries. Send a new code.'],
    [410, 'CODE_EXPIRED', 'This code has expired. Send a new code.'],
    [410, 'CODE_USED', 'This code has been used. Send a new code.'],
  ]) {
    assert.deepEqual(registerRefusal(refusal(status, code)), { place: 'field', words, lock: true, signIn: false });
  }
});

test('the rest go at the top: ACCOUNT_EXISTS, read by its code and never its status, offers Sign in', () => {
  const exists = { place: 'top', words: 'An account with this email already exists.', lock: false, signIn: true };
  assert.deepEqual(registerRefusal(refusal(400, 'ACCOUNT_EXISTS')), exists);
  assert.deepEqual(registerRefusal(refusal(409, 'ACCOUNT_EXISTS')), exists);
  const anythingElse = { place: 'top', words: "Couldn't create the account. Try again.", lock: false, signIn: false };
  assert.deepEqual(registerRefusal(Object.assign(refusal(400), { message: 'Email already in use' })), anythingElse);
  assert.deepEqual(registerRefusal(refusal(422)), anythingElse);
  assert.deepEqual(registerRefusal(refusal(500)), anythingElse);
  assert.deepEqual(registerRefusal(new Error('Network Error')), anythingElse);
  assert.deepEqual(
    [isAccountExists(refusal(400, 'ACCOUNT_EXISTS')), isAccountExists(refusal(400)), isAccountExists(undefined)],
    [true, false, false]
  );
});

test('the three kinds of 429: CODE_LOCKED is locked, TOO_MANY_CODES counts down or waits, any other is the network', () => {
  // Making the account.
  assert.equal(registerRefusal(refusal(429, 'CODE_LOCKED')).words, 'Too many wrong tries. Send a new code.');
  assert.deepEqual(registerRefusal(refusal(429)), { place: 'top', words: NETWORK, lock: false, signIn: false });
  // Sending the code: 60 s or less counts down; more waits at the top, Send again muted that long.
  const tooMany = (seconds) => refusal(429, 'TOO_MANY_CODES', { retryAfterSeconds: seconds });
  assert.deepEqual(sendRefusal(tooMany(42)), { kind: 'countdown', seconds: 42 });
  assert.deepEqual(sendRefusal(tooMany(60)), { kind: 'countdown', seconds: 60 });
  assert.deepEqual(sendRefusal(tooMany(1800)), {
    kind: 'top',
    words: 'Too many codes. Try again in 30\u00a0minutes.',
    wait: 1800,
    off: false,
  });
  assert.equal(sendRefusal(tooMany(5400)).words, 'Too many codes. Try again in 2\u00a0hours.');
  assert.deepEqual(sendRefusal(refusal(429)), { kind: 'top', words: NETWORK, wait: 0, off: false });
  // A failed send; a server that stopped emailing (404); an address it can't email, said under Email.
  const failed = { kind: 'top', words: "Couldn't send the code. Try again.", wait: 0, off: false };
  assert.deepEqual(sendRefusal(refusal(500)), failed);
  assert.deepEqual(sendRefusal(new Error('Network Error')), failed);
  assert.deepEqual(sendRefusal(refusal(404)), { ...failed, off: true });
  // design §5's words, never the server's detail.
  const notSupported = Object.assign(refusal(400, 'EMAIL_NOT_SUPPORTED'), { message: "We can't email this address." });
  assert.deepEqual(sendRefusal(notSupported), { kind: 'email', words: NOT_SUPPORTED });
  // An address the server's address check refuses (422, S6.2): under Email, in the sign-up form's own words.
  assert.deepEqual(sendRefusal(refusal(422)), { kind: 'email', words: 'Please enter a valid email address.' });
});
