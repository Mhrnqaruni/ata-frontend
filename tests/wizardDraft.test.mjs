// The kept set-up's storage (Phase 1.59, SOT-5): save and read, another account or space, a space switch from the
// open wizard, a day's age, forget, the return address, and storage that throws. Since Phase 1.64 (Step 17) it keeps
// only the set-up from before a reading is done, never its questions, and an older record with questions isn't offered.
// Area: assessments
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WIZARD_PATH,
  clear,
  follow,
  forget,
  keepSetUp,
  read,
  returnPath,
  save,
  setUpBefore,
} from '../src/areas/assessments/wizardDraft.js';

const KEY = 'mst.wizard.draft';
const DAY = 24 * 60 * 60 * 1000;

// A plain in-memory sessionStorage; `fail` makes one method throw, as a full or blocked store does.
function memoryStorage(fail = {}) {
  const items = new Map();
  return {
    items,
    getItem(key) {
      if (fail.get) throw new Error('blocked');
      return items.has(key) ? items.get(key) : null;
    },
    setItem(key, value) {
      if (fail.set) throw new Error('quota');
      items.set(key, String(value));
    },
    removeItem(key) {
      items.delete(key);
    },
  };
}

const draft = (extra = {}) => ({
  userId: 'u1',
  spaceId: 'personal',
  analysisId: 'a1',
  resultOf: 'a1',
  step: 2,
  config: { questions: [{ label: '1', marks: 3 }] },
  uploadMode: 'single',
  assessmentName: 'Fractions test',
  outsiders: ['Sam'],
  ...extra,
});

test('a saved set-up reads back for the same teacher in the same space, stamped with its time', () => {
  globalThis.sessionStorage = memoryStorage();
  const before = Date.now();
  save(draft());
  const kept = read('u1', 'personal');
  assert.equal(kept.analysisId, 'a1');
  assert.equal(kept.config, undefined, "a reading's questions aren't kept: the server keeps the draft");
  assert.equal(kept.resultOf, undefined);
  assert.deepEqual(kept.outsiders, ['Sam']);
  assert.ok(kept.savedAt >= before && kept.savedAt <= Date.now());
  assert.equal(returnPath('u1', 'personal'), `${WIZARD_PATH}?analysisId=a1`);
});

test("another account's set-up is dropped, not just hidden", () => {
  globalThis.sessionStorage = memoryStorage();
  save(draft());
  assert.equal(read('u2', 'personal'), null);
  assert.equal(sessionStorage.items.has(KEY), false);
  assert.equal(read('u1', 'personal'), null);
});

test("another space's set-up isn't offered, but waits for its own space", () => {
  globalThis.sessionStorage = memoryStorage();
  save(draft({ spaceId: 'org-1' }));
  assert.equal(read('u1', 'personal'), null);
  assert.equal(returnPath('u1', 'personal'), '');
  assert.equal(read('u1', 'org-1').analysisId, 'a1');
});

test('a space switch from the open wizard keeps the set-up in its own space (QA P2-1)', () => {
  globalThis.sessionStorage = memoryStorage();
  save(draft());
  // The wizard, mounted again in the new space at the same address, saves its empty first record at once.
  save(draft({ spaceId: 'org-1', resultOf: null, step: 0, config: null, assessmentName: '', outsiders: [] }));
  assert.equal(read('u1', 'org-1'), null, "the organisation's wizard offers nothing");
  assert.equal(returnPath('u1', 'org-1'), '');
  const kept = read('u1', 'personal');
  assert.equal(kept.assessmentName, 'Fractions test', 'Personal keeps the set-up');
  assert.equal(kept.step, 2);
  assert.equal(kept.config, undefined);
  save(draft({ step: 1 }));
  assert.equal(read('u1', 'personal').step, 1, 'its own space still saves it');
  save(draft({ spaceId: 'org-1', analysisId: 'a2' }));
  assert.equal(read('u1', 'org-1').analysisId, 'a2', 'a new reading in the new space is kept, as before');
});

test("when the teacher's work moves into the organisation, a set-up kept in Personal goes along (Phase 1.58)", () => {
  globalThis.sessionStorage = memoryStorage();
  keepSetUp('u1', null, { assessmentName: 'Autumn test', audience: { class_ids: ['c1'], tag_ids: [] } });
  follow('org-1');
  assert.equal(setUpBefore('u1', null), null);
  assert.equal(setUpBefore('u1', 'org-1').assessmentName, 'Autumn test');
  keepSetUp('u1', 'org-1', { assessmentName: 'Autumn test, part 2', audience: null });
  follow('org-2');
  assert.equal(setUpBefore('u1', 'org-1').assessmentName, 'Autumn test, part 2', 'only what was kept in Personal');
  follow(null, 'org-1'); // the way back
  assert.equal(setUpBefore('u1', null).assessmentName, 'Autumn test, part 2');
  clear();
  follow('org-1'); // nothing kept
  assert.equal(setUpBefore('u1', 'org-1'), null);
});

test('a set-up older than a day is dropped', () => {
  globalThis.sessionStorage = memoryStorage();
  sessionStorage.setItem(KEY, JSON.stringify({ ...draft(), savedAt: Date.now() - DAY - 1000 }));
  assert.equal(read('u1', 'personal'), null);
  assert.equal(sessionStorage.items.has(KEY), false);
  sessionStorage.setItem(KEY, JSON.stringify({ ...draft(), savedAt: Date.now() - DAY + 60000 }));
  assert.equal(read('u1', 'personal').analysisId, 'a1');
});

test('a record without a time or that is not JSON is never offered', () => {
  globalThis.sessionStorage = memoryStorage();
  sessionStorage.setItem(KEY, JSON.stringify(draft()));
  assert.equal(read('u1', 'personal'), null);
  sessionStorage.setItem(KEY, '{not json');
  assert.equal(read('u1', 'personal'), null);
});

test('reading with no user offers nothing and keeps the record', () => {
  globalThis.sessionStorage = memoryStorage();
  save(draft());
  assert.equal(read(undefined, 'personal'), null);
  assert.equal(read('u1', 'personal').analysisId, 'a1');
});

test('forget clears the set-up only when it is for that reading; clear always does', () => {
  globalThis.sessionStorage = memoryStorage();
  save(draft());
  forget('a2');
  forget('');
  assert.equal(read('u1', 'personal').analysisId, 'a1');
  forget('a1');
  assert.equal(read('u1', 'personal'), null);
  save(draft());
  clear();
  assert.equal(read('u1', 'personal'), null);
});

test('the return address encodes the id', () => {
  globalThis.sessionStorage = memoryStorage();
  save(draft({ analysisId: 'a 1&x=2' }));
  assert.equal(returnPath('u1', 'personal'), `${WIZARD_PATH}?analysisId=a%201%26x%3D2`);
  save(draft({ analysisId: '' }));
  assert.equal(returnPath('u1', 'personal'), '');
});

test('a write that throws removes the old set-up, so a stale one is never offered', () => {
  globalThis.sessionStorage = memoryStorage({ set: true });
  sessionStorage.items.set(KEY, JSON.stringify({ ...draft(), savedAt: Date.now() }));
  assert.equal(read('u1', 'personal').analysisId, 'a1');
  assert.doesNotThrow(() => save(draft({ analysisId: 'a2' })));
  assert.equal(sessionStorage.items.has(KEY), false);
  assert.equal(read('u1', 'personal'), null);
});

test('storage that throws or is missing never breaks the wizard', () => {
  globalThis.sessionStorage = memoryStorage({ get: true, set: true });
  assert.doesNotThrow(() => save(draft()));
  assert.equal(read('u1', 'personal'), null);
  assert.equal(returnPath('u1', 'personal'), '');
  assert.doesNotThrow(() => forget('a1'));
  assert.doesNotThrow(() => clear());
  globalThis.sessionStorage = undefined;
  assert.doesNotThrow(() => save(draft()));
  assert.equal(read('u1', 'personal'), null);
  assert.doesNotThrow(() => clear());
});

test("a record from before Phase 1.64 with a reading's questions is read without an error, but not offered (Q2-30)", () => {
  globalThis.sessionStorage = memoryStorage();
  sessionStorage.setItem(KEY, JSON.stringify({ ...draft(), savedAt: Date.now() }));
  assert.equal(read('u1', 'personal').analysisId, 'a1');
  assert.equal(returnPath('u1', 'personal'), '', 'that reading is a draft card now');
  sessionStorage.setItem(KEY, JSON.stringify({ ...draft({ resultOf: null, config: null }), savedAt: Date.now() }));
  assert.equal(returnPath('u1', 'personal'), `${WIZARD_PATH}?analysisId=a1`, 'a reading that was still running');
});

test('a set-up from before any reading comes back for Create new assessment; an empty one keeps nothing (D44)', () => {
  globalThis.sessionStorage = memoryStorage();
  const audience = { class_ids: ['c1'], tag_ids: [], mode: 'any' };
  keepSetUp('u1', 'personal', { assessmentName: 'Year 9 Science', audience });
  const kept = setUpBefore('u1', 'personal');
  assert.equal(kept.assessmentName, 'Year 9 Science');
  assert.deepEqual(kept.audience, audience);
  assert.equal(returnPath('u1', 'personal'), '', 'no reading to go back to: the wizard brings it back itself');
  assert.equal(setUpBefore('u1', 'org-1'), null, "another space's wizard doesn't get it");
  keepSetUp('u1', 'org-1', { assessmentName: '', audience: null });
  assert.equal(setUpBefore('u1', 'personal').assessmentName, 'Year 9 Science', 'nor clears it');
  keepSetUp('u1', 'personal', { assessmentName: '  ', audience: { class_ids: [], tag_ids: [] } });
  assert.equal(setUpBefore('u1', 'personal'), null, 'emptied: nothing comes back');
  save(draft({ resultOf: null, config: null }));
  keepSetUp('u1', 'personal', { assessmentName: '', audience: null });
  assert.equal(read('u1', 'personal').analysisId, 'a1', "an empty set-up never removes a reading's record");
  assert.equal(setUpBefore('u1', 'personal'), null, 'a reading is never a set-up from before one (D12)');
});
