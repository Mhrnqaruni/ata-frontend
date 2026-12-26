// A question gets into its talk once (Phase 1.71, design B4, B12; follow-up 2, K14): over a bad line, with a photo that's
// still being read, and in a talk that changed on another phone. The stand-in server keeps the real rules of the talks.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { draftOf, stateAfter } from '../src/areas/family/ask/draft.js';
import { ANOTHER_WAY, EXPLAIN_THIS, hasFormula } from '../src/areas/family/ask/talkRules.js';
import { deliver } from '../src/areas/family/ask/talkSender.js';

const no = (status, detail) => Object.assign(new Error(detail), { response: { status, data: { detail } } });

/** `fail`: what happens to the next sends. 'lost' never arrives; 'deaf' arrives, and its answer doesn't come back. */
function server({ id = '', fail = [] } = {}) {
  const talk = { id, revision: 0 };
  const here = { talk, sent: [], waits: 0, reads: 0 };
  here.calls = {
    open: async () => (talk.id ||= 'one-from-before'),
    read: async () => {
      here.reads += 1;
      return { ...talk };
    },
    send: async (one, payload) => {
      const now = fail.shift();
      if (now === 'lost') throw new Error('Network Error');
      if (now?.response) throw now;
      if (here.sent.some(([its]) => its === one)) return;
      if (payload.revision !== talk.revision) throw no(409, 'Conversation changed. Refresh before sending again.');
      here.sent.push([one, payload]);
      talk.revision += 1;
      if (now === 'deaf') throw new Error('Network Error');
    },
    wait: async () => (here.waits += 1),
  };
  return here;
}
const question = { id: 'q1', text: EXPLAIN_THIS, materialIds: [], asked: { place: 2 } };

test('the first question makes the talk, or goes into the one that is there', async () => {
  const at = server();
  assert.equal(await deliver(question, undefined, at.calls), 'one-from-before');
  assert.deepEqual(at.sent, [
    [
      'q1',
      {
        conversationId: 'one-from-before',
        revision: 0,
        text: EXPLAIN_THIS,
        materialIds: [],
        detail: 'brief',
        asked: 2,
      },
    ],
  ]);
  const next = { id: 'q2', text: ANOTHER_WAY, materialIds: ['m'], asked: null };
  await deliver(next, { ...at.talk }, at.calls);
  assert.equal(at.reads, 1); // the page has the talk already
  const [, payload] = at.sent.at(-1);
  assert.deepEqual([payload.detail, payload.materialIds, 'asked' in payload], ['expanded', ['m'], false]);
});

test('one that got lost on its way is asked once, however often it is sent', async () => {
  for (const fail of ['lost', 'deaf']) {
    const at = server({ fail: [fail] });
    await assert.rejects(deliver(question, undefined, at.calls));
    await deliver(question, undefined, at.calls);
    assert.equal(at.sent.length, 1, fail);
  }
});

test('a photo that is still being read is waited for, and not for ever', async () => {
  const reading = no(409, 'Your materials are still being indexed. Check Materials for progress, then try again.');
  const at = server({ id: 't', fail: [reading, reading] });
  await deliver(question, at.talk, at.calls);
  assert.deepEqual([at.waits, at.sent.length], [2, 1]);
  const never = server({ id: 't', fail: Array(20).fill(reading) });
  await assert.rejects(deliver(question, never.talk, never.calls), reading);
  assert.equal(never.waits, 8);
});

test('a talk that changed elsewhere is read again, once', async () => {
  const at = server({ id: 't' });
  const old = { ...at.talk };
  at.talk.revision = 5;
  await deliver(question, old, at.calls);
  assert.deepEqual([at.reads, at.sent.length], [1, 1]);
  const changed = no(409, 'Conversation changed. Refresh before sending again.');
  const always = server({ id: 't', fail: [changed, changed] });
  await assert.rejects(deliver(question, always.talk, always.calls), changed);
});

test('what waits in the field of a new talk has a name of its own', () => {
  assert.equal(draftOf(null), 'new');
  assert.equal(draftOf({ back: '/x', ask: '' }), 'new');
  const asked = { ask: 'Help', materialIds: ['a', 'b'], back: '/x', listBelow: true };
  assert.notEqual(draftOf(asked), draftOf({ ...asked, materialIds: ['a'] }));
  const after = stateAfter(asked);
  assert.equal(after.ask, undefined);
  assert.deepEqual([after.back, after.listBelow, draftOf(after)], ['/x', true, draftOf(asked)]);
});

test('a formula in her question is drawn, a price never', () => {
  const drawn = [
    'Help us with this: “Work out $\\frac{3}{8} + \\frac{2}{8}$”',
    'Find $x$',
    'Solve $2x = 14$',
    'So \\(x\\) is 3?',
  ];
  assert.deepEqual(drawn.filter(hasFormula), drawn);
  const typed = [
    '5$ and 3$',
    '$5 and $3',
    'It costs 5$, 3$ each',
    'I have $5 and she has 3$.',
    '11/12?',
    'What is 3 + 4',
  ];
  assert.deepEqual(typed.filter(hasFormula), []);
});
