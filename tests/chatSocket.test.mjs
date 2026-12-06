// The assistant socket's rules (Phase 1.54, #63): what each close tells the teacher, and what a send does.
// Area: chat
import test from 'node:test';
import assert from 'node:assert/strict';
import { closeRule, sendRule } from '../src/hooks/chatSocketRules.js';

// The words are written out here, so a change to them is a change to this test too.
const SIGNED_OUT = 'Your sign-in has ended. Sign in again to keep chatting.';
const LOST = 'The connection to the assistant was lost. Reload the page to keep chatting.';
const ENDED = "This chat can't continue. Start a new chat.";

test('a close because the sign-in has ended says so and asks for the sign-in check', () => {
  for (const reason of ['Invalid or missing token', 'Please sign in again']) {
    assert.deepEqual(closeRule(1008, reason), { words: SIGNED_OUT, checkSignIn: true, spaceEnded: false });
  }
});

test('a missing authentication message says the connection was lost, with no sign-in check', () => {
  assert.deepEqual(closeRule(1008, 'Authentication required'), { words: LOST, checkSignIn: false, spaceEnded: false });
});

test('a space that is gone ends the chat and the space, for its two close codes only', () => {
  const gone = { words: ENDED, checkSignIn: false, spaceEnded: true };
  assert.deepEqual(closeRule(1008, 'SPACE_INVALID'), gone);
  assert.deepEqual(closeRule(4403, 'SPACE_ACCESS_ENDED'), gone);
});

test('any other policy close ends the chat without ending the space or checking the sign-in', () => {
  const ended = { words: ENDED, checkSignIn: false, spaceEnded: false };
  assert.deepEqual(closeRule(1008, 'Session not found or access denied'), ended);
  assert.deepEqual(closeRule(1008, ''), ended);
  assert.deepEqual(closeRule(1008, undefined), ended);
  // The space reasons count only with their own codes.
  assert.deepEqual(closeRule(1008, 'SPACE_ACCESS_ENDED'), ended);
});

test('any other close says nothing, so a later send says the connection was lost', () => {
  for (const [code, reason] of [
    [1000, ''],
    [1000, 'Normal'],
    [1001, 'Going away'],
    [1006, ''],
    [1011, 'Server error'],
    [4403, 'SPACE_INVALID'],
    [4403, ''],
    [undefined, undefined],
  ]) {
    assert.equal(closeRule(code, reason), null, `${code} ${reason}`);
  }
});

test('a sign-in check and the space ending each come only from their own closes', () => {
  const reasons = [
    [1008, 'Invalid or missing token'],
    [1008, 'Please sign in again'],
    [1008, 'Authentication required'],
    [1008, 'SPACE_INVALID'],
    [4403, 'SPACE_ACCESS_ENDED'],
    [1008, 'Session not found or access denied'],
    [1006, ''],
  ];
  const checks = reasons.filter(([code, reason]) => closeRule(code, reason)?.checkSignIn).map(([, reason]) => reason);
  const spaces = reasons.filter(([code, reason]) => closeRule(code, reason)?.spaceEnded).map(([, reason]) => reason);
  assert.deepEqual(checks, ['Invalid or missing token', 'Please sign in again']);
  assert.deepEqual(spaces, ['SPACE_INVALID', 'SPACE_ACCESS_ENDED']);
});

test('a send goes out on an open socket, waits on a connecting one, and is lost on any other', () => {
  assert.equal(sendRule(1), 'send'); // OPEN
  assert.equal(sendRule(0), 'queue'); // CONNECTING
  assert.equal(sendRule(2), 'lost'); // CLOSING
  assert.equal(sendRule(3), 'lost'); // CLOSED
  assert.equal(sendRule(undefined), 'lost'); // no socket yet
  assert.equal(sendRule(null), 'lost');
});
