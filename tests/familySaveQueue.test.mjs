// A child's place is saved one request at a time: a save that got no answer can't end up over newer answers
// (Phase 1.71). The stand-in server keeps the real rules of family/progress.py.
import test from 'node:test';
import assert from 'node:assert/strict';
import { saveQueue } from '../src/areas/family/saveQueue.js';

function server() {
  const at = { revision: 0, data: {}, requestId: null, log: [], fail: [] };
  at.send = async (body) => {
    const fail = at.fail.shift(); // 'lost': never arrives; 'deaf': arrives, the answer doesn't come back
    if (fail === 'lost') throw new Error('Network Error');
    at.log.push(body);
    if (body.requestId !== at.requestId) {
      if (body.revision !== at.revision) throw Object.assign(new Error('409'), { response: { status: 409 } });
      Object.assign(at, { data: body.data, requestId: body.requestId, revision: at.revision + 1 });
    }
    if (fail === 'deaf') throw new Error('timeout');
    return { revision: at.revision, data: at.data };
  };
  at.read = async () => ({ revision: at.revision, data: at.data });
  return at;
}

const ids = () => {
  let n = 0;
  return () => `r${++n}`;
};

test('a save that never arrived goes again first, and the newest place wins', async () => {
  const at = server();
  const queue = saveQueue({ send: at.send, read: at.read, newId: ids() });
  at.fail = ['lost'];
  queue.put({ index: 1 });
  assert.match((await queue.flush()).message, /Network/);
  assert.equal(queue.waiting, true);
  queue.put({ index: 2 });
  assert.equal(await queue.flush(), null);
  assert.deepEqual(at.data, { index: 2 });
  assert.deepEqual(
    at.log.map((body) => [body.requestId, body.revision, body.data.index]),
    [
      ['r1', 0, 1],
      ['r2', 1, 2],
    ]
  );
  assert.equal(queue.waiting, false);
});

test('a save that did arrive isn’t taken for another phone’s, and nothing older comes after it', async () => {
  const at = server();
  let taken = 0;
  const queue = saveQueue({
    send: at.send,
    read: at.read,
    further: (mine, theirs) => theirs,
    take: () => taken++,
    newId: ids(),
  });
  at.fail = ['deaf'];
  queue.put({ index: 1 });
  await queue.flush();
  queue.put({ index: 2 });
  queue.put({ index: 3 });
  assert.equal(await queue.flush(), null);
  assert.deepEqual(at.data, { index: 3 });
  assert.equal(at.revision, 2);
  assert.equal(taken, 0);
  assert.deepEqual(
    at.log.map((body) => body.data.index),
    [1, 1, 3]
  );
});

test('a press while a save is on its way goes after it', async () => {
  const at = server();
  let release;
  const slow = (body) => new Promise((done) => (release = () => done(at.send(body))));
  const queue = saveQueue({ send: slow, read: at.read, newId: ids() });
  queue.put({ index: 1 });
  const first = queue.flush();
  queue.put({ index: 2 });
  assert.equal(await queue.flush(), undefined);
  release();
  await new Promise((done) => setTimeout(done));
  release();
  assert.equal(await first, null);
  assert.deepEqual(at.data, { index: 2 });
});

test('on two phones the one that’s further goes on', async () => {
  const at = server();
  const taken = [];
  const further = (mine, theirs) => (theirs.index >= mine.index ? theirs : mine);
  const queue = saveQueue({ send: at.send, read: at.read, further, take: (place) => taken.push(place), newId: ids() });
  Object.assign(at, { revision: 5, data: { index: 3 } });
  queue.put({ index: 1 });
  assert.equal(await queue.flush(), null);
  assert.deepEqual(taken, [{ index: 3 }]);
  assert.deepEqual(at.data, { index: 3 });
  queue.put({ index: 4 }); // this phone goes past the other
  assert.equal(await queue.flush(), null);
  assert.deepEqual(at.data, { index: 4 });
});

test('a page without a rule for two phones is told, and nothing is written over', async () => {
  const at = server();
  const queue = saveQueue({ send: at.send, read: at.read, newId: ids() });
  Object.assign(at, { revision: 2, data: { index: 3 } });
  queue.put({ index: 1 });
  assert.equal((await queue.flush()).response.status, 409);
  assert.deepEqual(at.data, { index: 3 });
});
