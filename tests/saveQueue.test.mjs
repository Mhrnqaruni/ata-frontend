// The quiz editor's save queue (Phase 1.52 S1.2; SOT-1, QA round Q1 to Q4): saves and uploads run one at a time, and
// a quiz that has no id yet is created exactly once, even when more saves are waiting behind the create and React
// hasn't yet shown the new id (the cause of the double quiz, found in dev's logs on 23 Nov).
// Area: quizzes
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSaveQueue } from '../src/areas/quizzes/editor/saveQueue.js';

const later = () => new Promise((resolve) => setImmediate(resolve));

// The editor's side of a save, as useEditor.saveNow does it, against a fake server whose replies come late. `view` is
// what read() gives: it only changes when a test changes it, as the editor's state only changes when React renders.
function editor({ quiz, version, failFirst = false }) {
  const calls = []; // what the server got: 'create', or 'replace <id>'
  const view = { quiz, version };
  const queue = createSaveQueue(() => view);
  let made = 0;
  let failures = failFirst ? 1 : 0;
  const attempt = async (turn) => {
    calls.push(turn.id ? `replace ${turn.id}` : 'create');
    await later();
    if (failures > 0) {
      failures -= 1;
      return { ok: false, error: new Error('offline') };
    }
    made += turn.id ? 0 : 1;
    const id = turn.id ?? `q${made}`;
    turn.saved(id, turn.version);
    return { ok: true, id, ids: {} };
  };
  return { calls, view, queue, save: () => queue.save(attempt) };
}

test('Next from Details and the autosave timer together make one quiz, not two (the L1 scene)', async () => {
  const { calls, save } = editor({ quiz: { id: null }, version: 1 });
  // The first save is the create. Two more are waiting when it comes back, and the view still has no id.
  const results = await Promise.all([save(), save(), save()]);
  assert.deepEqual(calls, ['create']);
  assert.ok(results.every((result) => result.ok && result.id === 'q1'));
});

test('control: the same scene with the queue as it was (no id kept) makes two quizzes', async () => {
  const view = { quiz: { id: null }, version: 1 };
  const calls = [];
  let busy = null;
  let savedVersion = 0;
  const exclusive = async (work) => {
    while (busy) await busy;
    const run = work();
    busy = run;
    try {
      return await run;
    } finally {
      busy = null;
    }
  };
  const before = () =>
    exclusive(async () => {
      const { quiz, version } = view;
      if (quiz.id && version <= savedVersion) return;
      calls.push(quiz.id ? 'replace' : 'create');
      await later();
      savedVersion = Math.max(savedVersion, version);
    });
  await Promise.all([before(), before()]);
  assert.deepEqual(calls, ['create', 'create']);
});

test('a change made while the create is on its way replaces the new quiz, and never creates another', async () => {
  const { calls, view, save } = editor({ quiz: { id: null }, version: 1 });
  const first = save();
  view.version = 2; // the teacher types on while the first save is away
  const second = save();
  await Promise.all([first, second]);
  assert.deepEqual(calls, ['create', 'replace q1']);
});

test('a save after the page is gone still finds the id, because nothing renders any more', async () => {
  const { calls, queue, save } = editor({ quiz: { id: null }, version: 3 });
  const create = save();
  const leaving = save(); // saveOnLeaving: the page has gone, so the view never gets the id
  await Promise.all([create, leaving]);
  assert.deepEqual(calls, ['create']);
  assert.equal(queue.savedVersion(), 3);
});

test('a create that failed is tried again, and the quiz is then made once', async () => {
  const { calls, save } = editor({ quiz: { id: null }, version: 1, failFirst: true });
  assert.equal((await save()).ok, false);
  const again = await save();
  assert.equal(again.ok, true);
  await save(); // nothing newer than what the server has
  assert.deepEqual(calls, ['create', 'create']);
});

test("a saved quiz isn't saved again until it changes, and the editor can say what the server has", async () => {
  const { calls, view, queue, save } = editor({ quiz: { id: 'q9' }, version: 0 });
  await save(); // a quiz just opened has nothing to save
  assert.deepEqual(calls, []);
  view.version = 1;
  await save();
  await save(); // the same version again
  assert.deepEqual(calls, ['replace q9']);
  view.version = 2;
  queue.know(2); // a picture the server stored: the editor's state counts it as saved
  await save();
  assert.deepEqual(calls, ['replace q9']);
  view.version = 3;
  await save();
  assert.deepEqual(calls, ['replace q9', 'replace q9']);
});

test('saves and uploads run one at a time, in the order asked, even after one of them fails', async () => {
  const queue = createSaveQueue(() => ({ quiz: { id: 'q1' }, version: 1 }));
  const order = [];
  let running = 0;
  let most = 0;
  const job = (name, { fail = false } = {}) =>
    queue.exclusive(async () => {
      running += 1;
      most = Math.max(most, running);
      await later();
      running -= 1;
      order.push(name);
      if (fail) throw new Error(name);
    });
  const results = await Promise.allSettled([job('save'), job('picture', { fail: true }), job('save again')]);
  assert.deepEqual(order, ['save', 'picture', 'save again']);
  assert.equal(most, 1);
  assert.deepEqual(
    results.map((result) => result.status),
    ['fulfilled', 'rejected', 'fulfilled']
  );
});
