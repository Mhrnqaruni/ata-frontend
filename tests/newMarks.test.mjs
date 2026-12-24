// Parent mode's "new" marks (Phase 1.37 S4.1; design §3.12; SOT C-24): the browser's store and C-24's rule.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { newDots, newMarks, readSeen, rememberOpened, startSeen, subscribeSeen } from '../src/areas/family/newMarks.js';

// A stand-in localStorage. `storage` is 'ok'; 'blocked', where every use throws, as when a browser refuses storage;
// or 'full', where reads work and writes throw.
const stored = new Map();
let storage = 'ok';
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  get() {
    if (storage === 'blocked') throw new DOMException('The operation is insecure.', 'SecurityError');
    return {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => {
        if (storage === 'full') throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
        stored.set(key, String(value));
      },
    };
  },
});

const KEY = 'mst.family.seen.parent-1.child-1';
const SINCE = '2026-11-08T10:00:00.000000+00:00';
const done = (id, kind, finishedAt) => ({ id, kind, status: 'completed', createdAt: finishedAt, finishedAt });
const ready = (opened = []) => ({ since: SINCE, opened });
const none = { check: 0, quiz: 0, flashcards: 0, mindmap: 0, story: 0, learn: 0, activities: 0 };
// The notebook home at the first visit, 10:00, and at 12:30, as the server sends them: activities newest first,
// without results, and attempts. Cut to the fields the rule reads.
const earlier = {
  serverTime: SINCE,
  materials: [],
  activities: [done('map-before', 'mindmap', '2026-11-07T18:00:00+00:00'), done('quiz-untried', 'quiz', SINCE)],
  attempts: [],
};
const home = {
  serverTime: '2026-11-08T12:30:00.000000+00:00',
  materials: [],
  activities: [
    done('check-after', 'check', '2026-11-08T12:00:00.250000+00:00'),
    { id: 'cards-making', kind: 'flashcards', status: 'running', createdAt: '2026-11-08T12:10:00+00:00' },
    done('story-after', 'story', '2026-11-08T11:30:00.123456+00:00'),
    done('quiz-tried', 'quiz', '2026-11-08T11:00:00+00:00'),
    { ...done('check-pages', 'check', '2026-11-08T10:30:00+00:00'), status: 'needs_input' },
    ...earlier.activities,
  ],
  attempts: [{ id: 'attempt-1', activityId: 'quiz-tried', score: 3, total: 5 }],
};
function reset() {
  stored.clear();
  storage = 'ok';
}

test("an attempted quiz isn't new", () => {
  assert.equal(newMarks(home, ready()).ids.has('quiz-tried'), false);
  // Before its attempt, the same quiz was new.
  assert.equal(newMarks({ ...home, attempts: [] }, ready()).ids.has('quiz-tried'), true);
});

test("an item finished before `since` isn't new, but an untried quiz is", () => {
  const { ids, counts } = newMarks(home, ready());
  // map-before finished before `since`; cards-making and check-pages haven't completed; quiz-tried was tried.
  assert.deepEqual([...ids], ['check-after', 'story-after', 'quiz-untried']);
  assert.deepEqual(counts, { ...none, check: 1, quiz: 1, story: 1, activities: 2 });
});

test('opening an item tells every listener, and opening the newest again writes nothing', () => {
  reset();
  startSeen('parent-1', 'child-1', SINCE);
  let told = 0;
  const stop = subscribeSeen(() => (told += 1));
  rememberOpened('parent-1', 'child-1', 'story-after');
  rememberOpened('parent-1', 'child-1', 'story-after');
  assert.equal(told, 1);
  stop();
  rememberOpened('parent-1', 'child-1', 'quiz-untried');
  assert.equal(told, 1);
  assert.deepEqual(JSON.parse(stored.get(KEY)), ready(['quiz-untried', 'story-after']));
});

test('the store keeps the newest 300 ids', () => {
  reset();
  startSeen('parent-1', 'child-1', SINCE);
  for (let i = 1; i <= 305; i += 1) rememberOpened('parent-1', 'child-1', `item-${i}`);
  let { since, opened } = readSeen('parent-1', 'child-1');
  assert.equal(since, SINCE);
  assert.equal(opened.length, 300);
  assert.deepEqual([opened[0], opened.at(-1)], ['item-305', 'item-6']);
  // Opening one again moves it to the front, once.
  rememberOpened('parent-1', 'child-1', 'item-100');
  ({ opened } = readSeen('parent-1', 'child-1'));
  assert.equal(opened.length, 300);
  assert.equal(opened[0], 'item-100');
  assert.equal(opened.filter((id) => id === 'item-100').length, 1);
  // Reading again without a change gives the same object, as useSyncExternalStore needs.
  assert.equal(readSeen('parent-1', 'child-1'), readSeen('parent-1', 'child-1'));
});

test('with storage blocked or full there are no marks and no error', () => {
  for (const mode of ['blocked', 'full']) {
    reset();
    storage = mode;
    startSeen('parent-1', 'child-1', SINCE);
    rememberOpened('parent-1', 'child-1', 'story-after');
    assert.equal(readSeen('parent-1', 'child-1'), null, mode);
  }
});

test('`since` is set once, so a later visit keeps the first one', () => {
  reset();
  startSeen('parent-1', 'child-1', SINCE);
  startSeen('parent-1', 'child-1', home.serverTime);
  assert.deepEqual(readSeen('parent-1', 'child-1'), ready());
});

test("the dots: a list section when its kind has new items, and the phone's Activities for any of its four", () => {
  // sections.js's shape, cut to what the dots read.
  const sections = [
    { id: 'child' },
    { id: 'notebook' },
    { id: 'homework', kind: 'check' },
    { id: 'activities' },
    { id: 'quizzes', kind: 'quiz', group: 'activities' },
    { id: 'flashcards', kind: 'flashcards', group: 'activities' },
    { id: 'mind-maps', kind: 'mindmap', group: 'activities' },
    { id: 'stories', kind: 'story', group: 'activities' },
  ];
  assert.deepEqual(newDots({ ...none, story: 1, activities: 1 }, sections), { stories: 1, activities: 1 });
  assert.deepEqual(newDots({ ...none, check: 2 }, sections), { homework: 2 });
  // A new explanation has no list section, so it marks only its own row (in Recent).
  assert.deepEqual(newDots({ ...none, learn: 1 }, sections), {});
});
