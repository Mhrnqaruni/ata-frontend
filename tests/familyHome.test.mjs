// Home's one next step (Phase 1.71, design B2, C10): which of the server's steps is shown, what comes when the ready ones
// were opened, "Later", and where each button leads. The card's words are in familyHomeCard.test.mjs.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { stepCard } from '../src/areas/family/home/cardWords.js';
import { isLater, laterKey, putLater, readLater } from '../src/areas/family/home/later.js';
import {
  doingOf,
  homeTitle,
  lastOnes,
  nextStep,
  nothingYet,
  photoIsFirst,
  stepTarget,
} from '../src/areas/family/home/nextStep.js';
import { itemPath } from '../src/areas/family/familyPaths.js';

const NOW = new Date(2026, 11, 23, 19, 0);
const yesterday = new Date(2026, 11, 22, 20, 0).toISOString();
const step = (row, more = {}) => ({
  row,
  kind: 'homework',
  activityId: 'a1',
  materialIds: ['m1', 'm2'],
  title: 'Adding fractions',
  at: yesterday,
  ...more,
});

test('a serious thing and a piece of writing are left alone, once there is nothing to do with them', () => {
  for (const row of ['mistakes', 'gaps', 'again', 'together', 'harder']) {
    assert.equal(nextStep({ step: step(row, { writing: true }) }), null, `writing ${row}`);
    assert.equal(nextStep({ step: step(row, { serious: true }) }), null, `serious ${row}`);
  }
  assert.equal(nextStep({ step: step('today', { serious: true }) }), null);
  assert.equal(nextStep({ step: step('paper', { serious: true }) }), null);
  assert.equal(nextStep({ step: step('today', { writing: true }) }).row, 'today');
  assert.equal(nextStep({ step: step('ready', { serious: true }) }).row, 'ready');
  assert.equal(nextStep({ step: step('ready', { serious: true }) }, { opened: new Set(['a1']) }), null);
  assert.deepEqual(lastOnes({ last: [{ id: 1 }, { id: 2, serious: true }] }), [{ id: 1 }]);
  assert.deepEqual(lastOnes({}), []);
});

test('what is being made comes first, then what is ready and not opened, then what comes instead', () => {
  const home = {
    step: step('ready', { activityId: 'r2' }),
    ready: [step('ready', { activityId: 'r2' }), step('ready', { activityId: 'r1' })],
    then: step('goon', { kind: 'quiz', activityId: 'q1' }),
  };
  assert.equal(nextStep(home).activityId, 'r2');
  assert.equal(nextStep(home, { opened: new Set(['r2']) }).activityId, 'r1');
  assert.equal(nextStep(home, { opened: new Set(['r1', 'r2']) }).activityId, 'q1');
  assert.equal(nextStep({ ...home, then: null }, { opened: new Set(['r1', 'r2']) }), null);
  assert.equal(nextStep({ ...home, step: step('making', { activityId: 'm' }) }).activityId, 'm');
  assert.equal(nextStep({ step: step('ready'), ready: [] }, { opened: new Set(['a1']) }), null);
  // Opening a thing doesn't hide any other step, and an unknown row or no answer shows nothing.
  assert.equal(nextStep({ step: step('mistakes') }, { opened: new Set(['a1']) }).row, 'mistakes');
  assert.equal(nextStep({ step: step('something') }), null);
  assert.equal(nextStep({ step: null, ready: [] }), null);
  assert.equal(nextStep(undefined), null);
});

test('a marking is news by its own id, whenever the test itself was opened', () => {
  const cry = step('ready', { kind: 'test', serious: true, marking: 'k1' });
  const shown = (...ids) => nextStep({ step: cry, ready: [cry], then: null }, { opened: new Set(ids) });
  assert.equal(shown('a1').row, 'ready');
  assert.equal(shown('k1'), null);
  assert.equal(laterKey({ ...cry, row: 'failed' }), 'k1:failed'); // "Later" doesn't hide the next marking that fails
});

test('"Later" hides that step until tomorrow, on this device', () => {
  const kept = new Map();
  const storage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
  const failed = step('failed');
  const list = putLater('u1', 'c1', failed, { now: NOW, storage });
  assert.deepEqual(list, readLater('u1', 'c1', storage));
  assert.equal(isLater(list, failed, NOW), true);
  assert.equal(isLater(list, failed, new Date(2026, 11, 24, 7, 0)), false);
  assert.equal(isLater(list, step('mistakes'), NOW), false);
  assert.equal(nextStep({ step: failed }, { later: (s) => isLater(list, s, NOW) }), null);
  assert.equal(laterKey(failed), 'a1:failed');
  // Yesterday's entries go when a new one is put.
  const next = putLater('u1', 'c1', step('onemore'), { now: new Date(2026, 11, 24, 8, 0), storage });
  assert.deepEqual(Object.keys(next), ['a1:onemore']);
  assert.deepEqual(readLater('u1', 'c1', { getItem: () => '{broken' }), {});
});

test('each button leads somewhere: a page, a quiz made at once, or the same thing again', () => {
  const at = (row, more, home = {}) => {
    const s = step(row, more);
    return stepTarget(s, stepCard(s, { displayName: 'Kai' }, NOW).action, { childId: 'c1', home });
  };
  assert.deepEqual(at('ready'), { to: '/family/children/c1/homework/a1' });
  assert.deepEqual(at('goon', { kind: 'quiz' }), { to: '/family/children/c1/quizzes/a1' });
  assert.deepEqual(at('onemore'), { to: '/family/children/c1/homework/a1' });
  assert.deepEqual(at('paper', { kind: 'test' }), { to: '/family/children/c1/tests/a1' });
  assert.deepEqual(at('failed'), { again: 'a1' });
  // A marking that failed: the test is still there, so its own page marks it once more.
  for (const row of ['making', 'failed', 'onemore'])
    assert.deepEqual(at(row, { kind: 'test', marking: 'k1' }), { to: '/family/children/c1/tests/a1' });
  // These two open the thing's own chat beside it (K24), not a new one.
  assert.deepEqual(at('gaps'), {
    to: '/family/children/c1/homework/a1?chat',
    state: { ask: 'Please explain this one to me.', isGap: true },
  });
  assert.deepEqual(at('together', { kind: 'quiz' }), {
    to: '/family/children/c1/quizzes/a1?chat',
    state: { ask: 'Explain adding fractions in another way.' },
  });
  assert.deepEqual(at('mistakes'), {
    wish: {
      kind: 'quiz',
      materialIds: ['m1', 'm2'], // what was hard may stand in any of them
      topic: 'Adding fractions',
      focus: 'Adding fractions',
      from: 'a1',
      level: 'Standard',
    },
  });
  assert.equal(at('harder').wish.level, 'Challenge');
  // Less than half of the homework right: the quiz after it is an easy one.
  assert.equal(at('mistakes', { right: 2, of: 6 }).wish.level, 'Easy');
  assert.equal(at('mistakes', { right: 2, of: 5 }).wish.level, 'Standard'); // 40 %, as under the result
  assert.equal(at('mistakes', { right: 3, of: 6 }).wish.level, 'Standard');
  assert.equal(at('again', { materialIds: [], title: '' }, { topic: 'Shapes' }).wish.topic, 'Shapes');
  assert.deepEqual(at('mistakes', { materialIds: [], title: '' }, {}), { to: '/family/children/c1/practise' });
  assert.equal(itemPath('c1', 'question', 'k1'), '/family/children/c1/ask/k1');
  assert.equal(itemPath('c1', 'explanation', 'e1'), '/family/children/c1/notebook/explanations/e1');
  assert.equal(itemPath('c1', 'mindmap', 'm'), '/family/children/c1/mind-maps/m');
});

test('"Practise this with Kai" makes what the card promises', () => {
  const wished = (more) => {
    const s = step('again', {
      kind: 'quiz',
      right: 4,
      of: 5,
      next: 'fractions with different bottom numbers',
      ...more,
    });
    return stepTarget(s, stepCard(s, { displayName: 'Kai' }, NOW).action, { childId: 'c1', home: {} }).wish;
  };
  const topic = 'Fractions with different bottom numbers';
  const quiz = { kind: 'quiz', topic, focus: topic, from: 'a1' };
  assert.deepEqual(wished(), { ...quiz, materialIds: ['m1', 'm2'], level: 'Standard' });
  assert.deepEqual(wished({ row: 'together', right: 1 }), { ...quiz, materialIds: ['m1', 'm2'], level: 'Easy' });
  // All was right: what comes next is new and not on the photo, so it's made from the topic alone.
  assert.deepEqual(wished({ row: 'harder', right: 5 }), { ...quiz, materialIds: [], level: 'Standard' });
  assert.deepEqual(wished({ row: 'harder', right: 5, next: null }).materialIds, ['m1', 'm2']);
  // Too long for the card, so the card promises what was hard, and that's what is made.
  const long = 'adding fractions where one bottom number is a multiple of the other';
  assert.equal(wished({ next: long }).focus, 'Adding fractions');
});

test('“How Kai is doing” says a topic only where the button on top doesn’t offer it', () => {
  const topics = (...titles) => titles.map((title) => ({ title, activityId: 'a9' }));
  const home = { can: topics('Angles', 'Adding fractions'), more: topics('The 7 times table', 'Silent letters') };
  const said = (one) => {
    const { can, more } = doingOf(home, one, { id: 'c1', displayName: 'Kai' });
    return [...can, '|', ...more].map((topic) => topic.title ?? topic).join(', ');
  };
  const all = 'Angles, Adding fractions, |, The 7 times table, Silent letters';
  assert.equal(said(null), all); // no card, or "Later" was pressed
  assert.equal(said(step('mistakes')), 'Angles, |, The 7 times table, Silent letters');
  assert.equal(said(step('mistakes', { next: 'silent letters' })), 'Angles, Adding fractions, |, The 7 times table');
  assert.equal(said(step('together')), 'Angles, |, The 7 times table, Silent letters'); // "See how"
  // The quiz that waits is about it, and so is the one that couldn't be made.
  const quiz = { kind: 'quiz', title: 'The 7 Times Table' };
  for (const row of ['ready', 'goon', 'failed'])
    assert.equal(said(step(row, quiz)), 'Angles, Adding fractions, |, Silent letters', row);
  // A homework is only looked at, and a day that's over has no button.
  for (const row of ['ready', 'gaps', 'today']) assert.equal(said(step(row)), all, row);
  // One without a name can't be said, and a server that doesn't send them yet leaves the part out.
  assert.deepEqual(doingOf({ can: topics('', 'Angles') }, null, {}), { can: topics('Angles'), more: [] });
});

test('one blue thing, and the first time', () => {
  assert.equal(photoIsFirst(null), true);
  assert.equal(photoIsFirst(step('today')), true);
  assert.equal(photoIsFirst(step('making')), false);
  assert.equal(photoIsFirst(step('mistakes')), false);
  assert.equal(nothingYet({ step: null, ready: [], last: [] }), true);
  assert.equal(nothingYet({ step: null, ready: [], last: [{}] }), false);
  assert.equal(homeTitle('Kai', { first: true, fullName: 'Donna Hughes' }), 'Hello Donna. What does Kai need?');
  assert.equal(homeTitle('Kai', { fullName: 'Donna Hughes' }), 'What does Kai need?');
  assert.equal(homeTitle('Kai', { first: true, fullName: '' }), 'What does Kai need?');
});
