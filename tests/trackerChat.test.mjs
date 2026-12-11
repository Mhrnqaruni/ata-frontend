// The class page's Progress tracker (Phase 1.63 R3, D13, D32; SOT-4): a student's tracker opens a chat about that
// student, keeping the class in its page context, and asks for the overview; Analytics with AI keeps the class chat.
// Area: chat
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chatSubject, trackerMessage } from '../src/components/classes/trackerChat.js';

const maple = { id: 'c7', name: 'Year 6 Maple' };
const amira = { id: 's42', name: 'Amira Test', studentId: 'MST-4200' };

test('Analytics with AI keeps the class chat', () => {
  assert.deepEqual(chatSubject(maple, null), {
    key: 'class-c7',
    props: { pageContext: 'class', entityType: 'class', entityId: 'c7', entityName: 'Year 6 Maple' },
  });
});

test("a student's tracker opens a chat about that student, with the class in its page context", () => {
  assert.deepEqual(chatSubject(maple, amira), {
    key: 'student-s42',
    props: { pageContext: 'class:c7', entityType: 'student', entityId: 's42', entityName: 'Amira Test' },
  });
  // a key per subject remounts the window, so each student, and the class, gets a fresh chat
  assert.notEqual(chatSubject(maple, amira).key, chatSubject(maple, { ...amira, id: 's43' }).key);
  assert.notEqual(chatSubject(maple, amira).key, chatSubject(maple, null).key);
});

test("the tracker asks for the empty chat's overview of that student (D32), with no class or quiz words", () => {
  const message = trackerMessage(amira);
  assert.equal(message, 'Give me a comprehensive overview of Amira Test.');
  assert.doesNotMatch(message.replace(amira.name, ''), /class|quiz|session|assessment|progress tracker/i);
});

test('the class page passes the subject, its key and the message to the floating chat', async () => {
  const page = await readFile(new URL('../src/pages/ClassDetails.jsx', import.meta.url), 'utf8');
  assert.match(page, /key=\{chat\.key\}/);
  assert.match(page, /\{\.\.\.chat\.props\}/);
  assert.match(page, /setAutoSendMessage\(trackerMessage\(student\)\)/);
  assert.doesNotMatch(page, /Give me Progress Tracker/);
});
