// The chat beside a result (Phase 1.71's follow-up 2, K14, D98, D101, QA 27): her newest day when it opens, the small buttons
// under an answer, which question comes next, and what the page's buttons say while it's closed.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { closedState, comingOf } from '../src/areas/family/chat/closedRules.js';
import { earlierWords, foldAt, newestDay, shownDays } from '../src/areas/family/chat/dayRules.js';
import { askedIn, buttonsOf, isOnPage, moreLike, nextPlace } from '../src/areas/family/chat/nextRules.js';

const NOW = new Date(2026, 11, 26, 9, 0);
const at = (day, hour, id = `${day}-${hour}`) => ({
  id,
  state: 'answer',
  at: new Date(2026, 11, day, hour).toISOString(),
});
const ids = (messages) => messages.map(({ id }) => id);
const talk = [at(22, 18), at(24, 8), at(25, 19), at(25, 23)];

test('the newest day stays open, also when it was yesterday', () => {
  const { shown, earlier } = foldAt(talk, newestDay(talk));
  assert.deepEqual([ids(earlier), ids(shown)], [['22-18', '24-8'], ['25-19', '25-23']]); // prettier-ignore
  assert.deepEqual(shownDays(shown, NOW).map(({ day }) => day), ['Yesterday']); // prettier-ignore
  const both = foldAt([...talk, at(26, 8)], newestDay(talk)).shown; // she asks on: yesterday's stay
  assert.deepEqual(shownDays(both, NOW).map(({ day }) => day), ['Yesterday', 'Today']); // prettier-ignore
});

test('today alone needs no name, and with everything open each day has one', () => {
  assert.deepEqual(shownDays([at(26, 8)], NOW).map(({ day }) => day), ['']); // prettier-ignore
  const days = shownDays(foldAt(talk, 0).shown, NOW).map(({ day, items }) => [
    day.replaceAll('\u00A0', ' '),
    items.length,
  ]);
  assert.deepEqual(days, [
    ['Tuesday, 22 December', 1],
    ['Thursday, 24 December', 1],
    ['Yesterday', 2],
  ]);
});

test('the button says how many are before it, also those that aren’t loaded yet', () => {
  const words = (start, more) => earlierWords(foldAt(talk, start), { hasOlder: false, answered: 4, ...more });
  assert.equal(words(newestDay(talk)), 'Show your 2 earlier questions');
  assert.equal(words(newestDay(talk), { hasOlder: true, answered: 30 }), 'Show your 28 earlier questions');
  assert.equal(words(0, { hasOlder: true, answered: 30 }), 'Show your 26 earlier questions');
  assert.equal(words(0), '');
  assert.equal(words(newestDay(talk.slice(0, 2)), {}), 'Show your earlier question');
});

const about = (text, more) => ({
  text,
  asked: { place: 0, number: '3(b)', state: 'not' },
  parts: { text: 'So.' },
  ...more,
});
const EXPLAIN = 'Please explain this one to me.';

test('after an answer about one question there are three ways on, after any other none', () => {
  assert.deepEqual(buttonsOf(about(EXPLAIN), null, true), ['another', 'more', 'next']);
  assert.deepEqual(buttonsOf(about(EXPLAIN), null, false), []); // only under the newest
  assert.deepEqual(buttonsOf(about(moreLike('3(b)')), null, true), ['quiz']);
  assert.deepEqual(buttonsOf(about('Is it a one-off?', { asked: null }), null, true), []);
  assert.deepEqual(buttonsOf(about('Make a test', { asked: null, parts: { text: 'I can.', wants: 'test' } }), null, true), ['test']); // prettier-ignore
  assert.deepEqual(buttonsOf(about(EXPLAIN, { parts: { text: 'Call 999.', serious: true } }), null, true), []);
  const sentence = { place: 0, number: '1', state: '' }; // of a piece of writing: it has no number on the page
  assert.deepEqual(buttonsOf(about(EXPLAIN, { asked: sentence }), null, true), ['another', 'next']);
});

test('an answer that says “Count it as right” has that button until it is counted', () => {
  const ours = about(EXPLAIN, { parts: { text: 'To był nasz błąd. Naciśnij “Count it as right”.' } });
  const buttons = (said, isNewest = true) => buttonsOf(ours, { said }, isNewest);
  assert.deepEqual(buttons(''), ['count', 'next']);
  assert.deepEqual(buttons('You counted this as right.'), ['back', 'next']);
  assert.deepEqual(buttons('', false), ['count']);
  assert.deepEqual(buttons('You counted this as right.', false), []);
  assert.deepEqual(buttonsOf(ours, null, true), ['another', 'more', 'next']); // it's right already, by our own mark
});

test('an answer to what she typed is about the question whose number it gives', () => {
  const rows = [
    { number: '1(a)', state: 'right' },
    { number: '1(b)', state: 'not' },
    { number: 2, state: 'none' }, // a test and a quiz count by themselves
  ];
  const typed = (number) => askedIn({ asked: null, parts: { text: 'So.', number } }, rows);
  assert.deepEqual(typed('1(b)'), { place: 1, number: '1(b)', state: 'not' });
  assert.deepEqual(typed('2'), { place: 2, number: '2', state: 'none' });
  assert.deepEqual([typed(''), typed(undefined), typed('7')], [null, null, null]);
  assert.equal(askedIn({ asked: null }, rows), null); // while it thinks
  const pressed = (place, number) => askedIn({ asked: { place, number, state: 'not' }, parts: { number: '2' } }, rows);
  assert.deepEqual(pressed(1, '1(b)'), { place: 1, number: '1(b)', state: 'not' }); // hers is the word on it
  assert.deepEqual(pressed(0, '1(b)').place, 1); // checked again with one more photo
  assert.equal(pressed(9, '9'), null);
  const twice = [rows[1], rows[0], rows[1]]; // two sheets with the same number
  assert.equal(askedIn({ asked: { place: 2, number: '1(b)' } }, twice).place, 2);
});

test('an answer that names the button for nobody knows which question says where it stands', () => {
  const said = 'That was our mistake. Press “Count it as right” below.'.replace(/[“”]/g, '"');
  assert.equal(isOnPage({ asked: null, parts: { text: said } }), true);
  assert.equal(isOnPage({ asked: { place: 0 }, parts: { text: said } }), false);
  assert.equal(isOnPage({ asked: null, parts: { text: 'So.' } }), false);
  assert.equal(isOnPage({ asked: null, parts: { text: said, serious: true } }), false);
});

test('the next question is one that isn’t right and that she hasn’t asked about', () => {
  const rows = ['not', 'right', 'not', 'none', 'unsure'].map((state) => ({ state }));
  const asked = (...places) => places.map((place) => ({ asked: { place } }));
  assert.equal(nextPlace(rows, 0, asked(0)), 2);
  assert.equal(nextPlace(rows, 0, asked(0, 2)), 3);
  assert.equal(nextPlace(rows, 4, [...asked(4, 2), { asked: null }]), 0); // then from the top
  assert.equal(nextPlace(rows, 0, asked(0, 2, 3, 4)), -1);
  const counted = rows.map((row, place) => (place === 2 ? { state: 'right' } : row)); // as the page stands now
  assert.equal(nextPlace(counted, 0, asked(0)), 3);
});

test('closed while it thinks, the button says how far it is', () => {
  const one = (id, state) => ({ id, state });
  assert.deepEqual(comingOf([one('a', 'answer'), one('b', 'waiting'), one('c', 'next'), one('d', 'failed')]), [
    'b',
    'c',
  ]);
  const words = (...its) => closedState(its)?.words;
  assert.equal(words(one('b', 'waiting')), 'Thinking about it…');
  assert.equal(words(one('b', 'answer'), one('c', 'waiting')), 'Your answer is here');
  assert.equal(words(one('b', 'answer'), one('c', 'answer')), '2 answers are here');
  assert.equal(closedState([one('b', 'answer'), one('c', 'answer')]).id, 'b'); // there it opens
  assert.equal(words(one('b', 'failed')), undefined); // a press asks it again
  assert.equal(words(), undefined);
});
