// The Assistant's first message (Phase 1.64, R6; T-D3): the page keeps the chat it has just made on screen for one
// load, a failed send marks its bubble and Try again clears the mark, and the reason shown is the server's own.
// Area: chat
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  keepOnScreen,
  markNotSent,
  markSending,
  notSentReason,
  userBubble,
  withBubble,
} from '../src/areas/chat/firstMessage.js';

test('keepOnScreen is true only for the chat the page has just made', () => {
  assert.equal(keepOnScreen('session_a', 'session_a'), true);
  // Another chat opened from the sidebar, or a second new chat with its own id.
  assert.equal(keepOnScreen('session_b', 'session_a'), false);
  // No chat was just made: a reload, or a chat opened from the history.
  assert.equal(keepOnScreen('session_a', null), false);
  assert.equal(keepOnScreen('session_a', undefined), false);
  // Nothing to compare is never a match: the empty new-chat page has no id and no just-made chat.
  assert.equal(keepOnScreen(undefined, undefined), false);
  assert.equal(keepOnScreen(null, null), false);
});

test('the page skips one load for the chat it just made, then loads that chat as usual (the ref is cleared)', () => {
  const justCreated = { current: null };
  justCreated.current = 'session_a'; // set just before navigate
  assert.equal(keepOnScreen('session_a', justCreated.current), true);
  justCreated.current = null; // cleared after that one skipped load
  // Opening the same chat again from the sidebar, or reloading it, now loads the history.
  assert.equal(keepOnScreen('session_a', justCreated.current), false);
});

test('a first message is a bubble at once, with the words it was sent with', () => {
  const first = userBubble('How did Year 6 do?');
  const second = userBubble('How did Year 6 do?', 'file_1');
  assert.equal(first.role, 'user');
  assert.equal(first.content, 'How did Year 6 do?');
  assert.equal(first.file_id, null);
  assert.equal(second.file_id, 'file_1');
  assert.notEqual(first.id, second.id, 'each bubble has its own id');
});

test('a failed send marks only its bubble, and Try again clears the mark from the same bubble', () => {
  const bubble = userBubble('Give me a comprehensive overview of my teaching data.');
  const other = userBubble('Another message');
  const list = [other, bubble];

  const failed = markNotSent(list, bubble.id, 'No chats today.');
  assert.deepEqual(failed[1].notSent, { reason: 'No chats today.' });
  assert.equal(failed[0], other, 'the other bubble is the same object');
  assert.equal(failed[1].content, bubble.content, 'the words are kept');
  assert.equal(failed.length, 2, 'no copy is made');

  const again = markSending(failed, bubble.id);
  assert.equal(again[1].notSent, null);
  assert.equal(again[1].id, bubble.id, 'the same bubble goes again');
  assert.equal(again.length, 2, 'still no second copy');
  assert.equal(list[1].notSent, undefined, 'the list the page held is never changed in place');
});

test('a new first message replaces one that did not go, and keeps everything else', () => {
  const welcome = { id: 'welcome', role: 'bot', content: 'Hello!' };
  const sent = userBubble('A message that went');
  const lost = { ...userBubble('A message that did not'), notSent: { reason: null } };
  const next = userBubble('Something else');
  assert.deepEqual(withBubble([welcome, lost], next), [welcome, next]);
  assert.deepEqual(withBubble([], next), [next]);
  assert.deepEqual(withBubble([sent], next), [sent, next], 'a message that did go is never dropped');
});

test('"Not sent." gives the server\'s reason only when the server gave one', () => {
  // chatService's apiError: the message is the response's detail, with the response's status.
  const refused = Object.assign(new Error('Selected entity not found or access denied.'), { status: 404 });
  assert.equal(notSentReason(refused), 'Selected entity not found or access denied.');
  // No reply at all (offline, timed out): nothing to add to "Not sent.".
  assert.equal(notSentReason(new Error('Failed to start new chat.')), null);
  // A reply with no usable detail (a 500, or a validation list): chatService's own words aren't a reason.
  assert.equal(notSentReason(Object.assign(new Error('Failed to start new chat.'), { status: 500 })), null);
  // The plan refusal comes back as the raw axios error, with its dialog already open.
  assert.equal(
    notSentReason(Object.assign(new Error('Request failed with status code 402'), { status: 402, isAxiosError: true })),
    null
  );
  assert.equal(notSentReason(undefined), null);
});

test('the words notSentReason ignores are the ones chatService throws', () => {
  const service = readFileSync(new URL('../src/services/chatService.js', import.meta.url), 'utf8');
  assert.ok(service.includes("'Failed to start new chat.'"), 'update OUR_WORDS in firstMessage.js with the service');
});
