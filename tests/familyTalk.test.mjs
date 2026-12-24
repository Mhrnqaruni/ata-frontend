// A question gets into its talk once, with its own files and no others (Phase 1.71, design B4, B12; follow-up, D79). The
// stand-in server keeps the real rules of family/notebook.py; a "page" is one visit to Ask, and `tab` what the tab keeps.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { draftOf, filesOf, stateAfter } from '../src/areas/family/ask/draft.js';
import { hasFormula } from '../src/areas/family/ask/talkRules.js';
import { talkSender } from '../src/areas/family/ask/talkSender.js';

const no = (status, detail) => Object.assign(new Error(detail), { response: { status, data: { detail } } });

function server() {
  const talks = new Map();
  const here = { talks, fail: [], asked: [] };
  const view = (id) => ({ revision: talks.get(id).revision, materialIds: [...talks.get(id).files] });
  const turnsOf = (id) => talks.get(id).turns.map((turn) => ({ id: turn.id, activity: { materialIds: turn.files } }));
  // 'lost' never arrives; 'deaf' arrives, and its answer doesn't come back; a number is the server's "no" or its fault.
  async function through(act) {
    const fail = here.fail.shift();
    if (fail === 'lost') throw new Error('Network Error');
    if (Number(fail)) throw no(fail, 'x');
    const answer = act();
    if (fail === 'deaf') throw new Error('Network Error');
    return answer;
  }
  here.api = {
    newChat: async (child, id) => void (talks.has(id) || talks.set(id, { revision: 0, files: [], turns: [] })),
    chat: async (child, id) => ({ ...view(id), turns: turnsOf(id) }),
    attachMaterial: async (child, id, file) => {
      const talk = talks.get(id);
      if (talk.files.length >= 10) throw no(422, 'Choose at most ten materials.');
      talk.files.push(file);
      talk.revision += 1;
      return view(id);
    },
    sendMessage: (child, id, { conversationId, revision, text, materialIds }) =>
      through(() => {
        const talk = talks.get(conversationId);
        if (talk.turns.some((turn) => turn.id === id)) return;
        if (talk.revision !== revision) throw no(409, 'Conversation changed. Refresh before sending again.');
        talk.turns.push({ id, files: materialIds });
        talk.revision += 1;
        here.asked.push([text, materialIds.join()]);
      }),
  };
  return here;
}

/** Ask is opened with a question in the address, or with one in the field: whether it got through, and the talk's id. */
async function page(at, tab, { text = 'We need help with this.', files = [], typed = false, chatId = '' }) {
  const name = draftOf(typed ? null : { ask: text, materialIds: files });
  const sender = talkSender({ api: at.api, childId: 'kai', pending: tab[name]?.pending, wait: () => {} });
  const question = { chatId, text, materialIds: files, detail: 'brief', targetMessageId: null };
  try {
    const talkId = await sender.ask(question, (pending) => (tab[name] = JSON.parse(JSON.stringify({ pending })))).sent;
    delete tab[name];
    return talkId;
  } catch {
    tab[name] = { ...tab[name], pending: sender.pending() ?? undefined };
    return '';
  }
}

const A = { files: ['a'] };
const B = { files: ['b'] };

test('one that did not get through leaves its photo out of the next one', async () => {
  const at = server();
  const tab = {};
  at.fail = ['lost', 503];
  assert.equal(await page(at, tab, A), '');
  assert.equal(await page(at, tab, B), '');
  assert.ok(await page(at, tab, { files: ['c'] }));
  assert.deepEqual(at.asked, [['We need help with this.', 'c']]);
  // And both can still be asked, each with its own.
  assert.ok(await page(at, tab, A));
  assert.ok(await page(at, tab, B));
  assert.deepEqual(at.asked.slice(1).map(([, files]) => files), ['a', 'b']); // prettier-ignore
});

test('the same question pressed again is the same one, in the same talk', async () => {
  for (const fail of ['lost', 'deaf', 503]) {
    const at = server();
    const tab = {};
    at.fail = [fail];
    assert.equal(await page(at, tab, A), '');
    const talkId = await page(at, tab, A);
    assert.equal(at.talks.size, 1, `one talk (${fail})`);
    assert.equal(at.talks.get(talkId).turns.length, 1, `asked once (${fail})`);
    assert.deepEqual(at.asked, [['We need help with this.', 'a']]);
  }
});

test('after one that got through, the next one has a talk of its own', async () => {
  const at = server();
  const tab = {};
  const [first, second] = [await page(at, tab, A), await page(at, tab, B)];
  assert.notEqual(first, second);
  assert.deepEqual(at.asked.map(([, files]) => files), ['a', 'b']); // prettier-ignore
});

test('another photo in the field takes the place of the one that did not get through', async () => {
  const at = server();
  const sender = talkSender({ api: at.api, childId: 'kai' });
  const ask = (files) =>
    sender.ask({ chatId: '', text: 'Help', materialIds: files, detail: 'brief', targetMessageId: null });
  for (const fail of ['lost', 429]) {
    at.fail = [fail];
    await assert.rejects(ask(['a']).sent);
    await ask(['b']).sent;
    assert.deepEqual(at.asked.pop(), ['Help', 'b'], fail);
  }
  at.fail = ['lost'];
  await assert.rejects(ask(['a']).sent);
  await ask(['a', 'b']).sent;
  assert.deepEqual(at.asked.pop(), ['Help', 'a,b'], 'one that comes on top');
});

test('in a talk that is there, a photo she has taken out again stays out, and the talk keeps its own', async () => {
  const at = server();
  const chatId = await page(at, {}, A);
  const tab = {};
  const next = { chatId, text: 'And this?', typed: true };
  at.fail = [503];
  assert.equal(await page(at, tab, { ...next, files: ['wrong'] }), '');
  assert.deepEqual(at.talks.get(chatId).files, ['a', 'wrong'], 'it is in there already');
  assert.equal(await page(at, tab, { ...next, files: ['b'] }), chatId);
  assert.equal(await page(at, tab, next), chatId);
  assert.deepEqual(at.asked.slice(1), [['And this?', 'a,b'], ['And this?', 'a,b']]); // prettier-ignore
});

test('all files go along in their order, each once, and a talk that is there keeps its older ones', async () => {
  const at = server();
  const ten = Array.from({ length: 10 }, (_, n) => `f${n}`);
  const chatId = await page(at, {}, { files: ten });
  assert.deepEqual(at.asked.pop(), ['We need help with this.', ten.join()]);
  assert.equal(await page(at, {}, { chatId, text: 'And this?', typed: true }), chatId);
  assert.deepEqual(at.asked.pop(), ['And this?', ten.join()]);
  const other = await page(at, {}, A);
  await page(at, {}, { chatId: other, files: ['b'], typed: true });
  assert.deepEqual(at.talks.get(other).files, ['a', 'b']);
});

test('a talk that changed elsewhere is read again, once', async () => {
  const at = server();
  const chatId = await page(at, {}, A);
  const { chat } = at.api;
  let read = 0;
  at.api.chat = async (...args) => {
    read += 1;
    const talk = await chat(...args);
    if (read === 1) at.talks.get(chatId).revision += 1; // the other phone, right after we have read it
    return talk;
  };
  assert.equal(await page(at, {}, { chatId, text: 'And this?', typed: true }), chatId);
  assert.equal(read, 2);
});

test('what waits in the field has a name of its own, and a draft from before still counts', () => {
  assert.equal(draftOf(null), 'new');
  assert.equal(draftOf({ back: '/x', ask: '' }), 'new');
  const asked = { ask: 'Help', materialIds: ['a', 'b'], back: '/x', listBelow: true };
  assert.notEqual(draftOf(asked), draftOf({ ...asked, materialIds: ['a'] }));
  const after = stateAfter(asked);
  assert.equal(after.ask, undefined);
  assert.deepEqual([after.back, after.listBelow, draftOf(after)], ['/x', true, draftOf(asked)]);
  assert.deepEqual(filesOf({ files: ['a', 'b'], pending: { materialIds: ['c'] } }), ['a', 'b']);
  assert.deepEqual(filesOf({ files: [], pending: { materialIds: ['c'] } }), ['c']);
  assert.deepEqual(filesOf({ photo: 'old' }), ['old']);
  assert.deepEqual(filesOf({ photo: '', pending: { materialId: 'old' } }), ['old']);
  assert.deepEqual(filesOf({ pending: { materialId: '' } }), []);
  assert.deepEqual(filesOf({}), []);
});

test('a question that waited since before today is still the same one', async () => {
  const at = server();
  await at.api.newChat('kai', 't1');
  await at.api.attachMaterial('kai', 't1', 'a');
  const signature = JSON.stringify(['', 'Help', 'a', 'brief', null]); // as it was written then, with one file
  const payload = { conversationId: 't1', revision: 1, text: 'Help', materialIds: ['a'], detail: 'brief' };
  const pending = { id: 'q1', signature, talkId: 't1', materialId: 'a', payload };
  const sender = talkSender({ api: at.api, childId: 'kai', pending });
  const again = sender.ask({ chatId: '', text: 'Help', materialIds: ['a'], detail: 'brief', targetMessageId: null });
  assert.equal(again.id, 'q1');
  assert.equal(await again.sent, 't1');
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
