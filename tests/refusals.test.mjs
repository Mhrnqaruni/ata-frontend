// What a parent reads when signing in or up didn't work (Phase 1.71, design A12): each refusal in plain words, with the
// field it belongs to and whether only a new code helps; the school's words in the same shape; and the kept answers, for
// an hour, never with a password.
// Area: identity
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRefusal,
  emailProblem,
  noAnswer,
  sendRefusal,
  signInRefusal,
  typedWrong,
  waitWords,
} from '../src/areas/identity/refusals.js';
import * as school from '../src/areas/identity/refusalsSchool.js';
import {
  clearDraft,
  codeIsOut,
  keepDraft,
  keepDraftFor,
  readDraft,
  typedPassword,
} from '../src/areas/identity/signUpDraft.js';
import { NO_INTERNET, NOT_YOUR_FAULT } from '../src/areas/identity/words.js';

const refused = (status, code = '', extra = {}) => Object.assign(new Error('Refused'), { status, code, ...extra });
const offline = Object.assign(new Error('Network Error'), { isAxiosError: true });

test('an email that isn’t one is said with an example; spaces around it are fine', () => {
  assert.equal(emailProblem(' nadia@example.org '), '');
  for (const typed of ['', undefined, 'nadia', 'nadia@example', 'na dia@example.org'])
    assert.equal(emailProblem(typed), 'Type your email, like name@example.com.');
});

test('a refused sign-in: one sentence for a wrong email or password, and no answer is not the parent’s fault', () => {
  for (const status of [400, 401, 422])
    assert.match(signInRefusal(refused(status)), /^That email or password isn’t right/);
  assert.equal(signInRefusal(offline), NO_INTERNET);
  assert.equal(signInRefusal(refused(500)), NOT_YOUR_FAULT);
  assert.equal(signInRefusal(refused(429, '', { retryAfterSeconds: 61 })), 'Too many tries. Try again in 2 minutes.');
  // Only the first one is about what was typed, so only it stands at the password.
  assert.deepEqual([refused(401), offline, refused(500), refused(429), undefined].map(typedWrong), [
    true,
    false,
    false,
    false,
    false,
  ]);
});

test('the waiting time is the server’s own, in minutes, then hours, and never too early', () => {
  assert.deepEqual([1, 61, 3540, 3541, 7201].map(waitWords), [
    'Too many tries. Try again in 1 minute.',
    'Too many tries. Try again in 2 minutes.',
    'Too many tries. Try again in 59 minutes.',
    'Too many tries. Try again in 1 hour.',
    'Too many tries. Try again in 3 hours.',
  ]);
  for (const odd of [0, -5, undefined, NaN])
    assert.equal(waitWords(odd), 'Too many tries. Try again in a few minutes.');
});

test('a refused code: under the email when the address can’t get one, else over the button', () => {
  assert.match(sendRefusal(refused(400, 'EMAIL_NOT_SUPPORTED')).email, /English letters only/);
  assert.equal(sendRefusal(refused(422)).email, 'Type your email, like name@example.com.');
  assert.deepEqual(sendRefusal(refused(404)), { top: NOT_YOUR_FAULT, off: true });
  assert.deepEqual(sendRefusal(offline), { top: NO_INTERNET, off: false });
});

test('a refused account: the tries left only when two or one are left, and which codes need a new one', () => {
  const wrong = (left) => createRefusal(refused(400, 'CODE_WRONG', { triesLeft: left }));
  assert.deepEqual(wrong(4), { code: 'That code isn’t right. Look at the email again.' });
  assert.match(wrong(2).code, /You have 2 tries left\.$/);
  assert.match(wrong(1).code, /You have 1 try left\.$/);
  for (const code of ['CODE_LOCKED', 'CODE_EXPIRED', 'CODE_USED'])
    assert.equal(createRefusal(refused(400, code)).again, true, code);
  assert.deepEqual(createRefusal(refused(400, 'ACCOUNT_EXISTS')), { exists: true });
  assert.deepEqual(createRefusal(refused(500)), { top: NOT_YOUR_FAULT });
});

test('the school’s refusals have the same shape and keep their own words', () => {
  assert.deepEqual(school.createRefusal(refused(429, 'CODE_LOCKED')), {
    code: 'Too many wrong tries. Send a new code.',
    again: true,
  });
  assert.deepEqual(school.createRefusal(refused(400, 'ACCOUNT_EXISTS')), { exists: true });
  assert.deepEqual(school.sendRefusal(refused(500)), { top: "Couldn't send the code. Try again.", off: false });
  assert.ok(school.sendRefusal(refused(400, 'EMAIL_NOT_SUPPORTED')).email);
});

test('no answer is a call that got none, also behind another error', () => {
  assert.deepEqual(
    [
      noAnswer(offline),
      noAnswer(Object.assign(new Error('x'), { cause: offline })),
      noAnswer(refused(500)),
      noAnswer(),
    ],
    [true, true, false, false]
  );
});

test('the kept answers: one hour, only known fields, gone when somebody else signs in, and a typed password is taken once', () => {
  const kept = new Map();
  globalThis.localStorage = {
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => kept.set(key, value),
    removeItem: (key) => kept.delete(key),
  };
  keepDraft({ name: 'Nadia', email: 'Nadia@example.org', password: 'correct-horse', childName: 'Kai' }, 1000);
  const answers = { name: 'Nadia', email: 'Nadia@example.org', childName: 'Kai' };
  assert.deepEqual(readDraft(1000 + 59 * 60_000), answers);
  assert.deepEqual(readDraft(1000 + 61 * 60_000), {});
  keepDraft({ ...answers, year: 'Year 4' });
  keepDraftFor(' nadia@EXAMPLE.org');
  assert.equal(readDraft().year, 'Year 4');
  keepDraftFor('someone@example.org');
  assert.deepEqual(readDraft(), {});
  kept.set('mst.sign-up', 'not json');
  assert.doesNotThrow(() => readDraft());
  typedPassword.keep('correct-horse');
  assert.deepEqual([typedPassword.take(), typedPassword.take()], ['correct-horse', '']);
  clearDraft();
  assert.deepEqual(
    [codeIsOut({ sentAt: 0 }, 599_000), codeIsOut({ sentAt: 0 }, 600_000), codeIsOut({})],
    [true, false, false]
  );
});
