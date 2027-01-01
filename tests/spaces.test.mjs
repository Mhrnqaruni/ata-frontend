// The space rules (Phase 1.51, S4.1; SOT-2 rounds 1-3, SOT-13): where a tab starts, when the X-MST-Space header is
// sent, what sign-out keeps, the refusal codes and where a switch lands.
// Area: organizations
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const ORG = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
const OTHER_ORG = '9b2e5f40-1c7a-4d1e-8a52-6c0f4b1d7a10';
const ANA = 'a1111111-1111-4111-8111-111111111111';
const BEN = 'b2222222-2222-4222-8222-222222222222';

// A browser's two storages, as a Map each, and a sign-in token for Ana, in place before the module loads.
const fake = () => {
  const map = new Map();
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
};
const token = (sub) => `x.${Buffer.from(JSON.stringify({ sub, authVersion: 1 })).toString('base64url')}.y`;
globalThis.sessionStorage = fake();
globalThis.localStorage = fake();
globalThis.localStorage.setItem('authToken', token(ANA));
globalThis.sessionStorage.setItem(`mst-space-tab:${ANA}`, JSON.stringify({ id: ORG, name: 'Oak Primary School' }));

const bundle = await build({
  stdin: { contents: "export * from './src/services/spaces.js';", resolveDir: process.cwd() },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'error',
});
const code = `data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`;
const s = await import(code);
const store = (session = {}, local = {}) => ({
  session: { getItem: (key) => session[key] ?? null },
  local: { getItem: (key) => local[key] ?? null },
});
const org = JSON.stringify({ id: ORG, name: 'Oak Primary School' });
const personal = JSON.stringify({ id: null, name: null });

test('a tab starts in its own space, then the last one used here, then Personal', () => {
  const tab = { [`mst-space-tab:${ANA}`]: org };
  const last = { [`mst-space-last:${ANA}`]: JSON.stringify({ id: OTHER_ORG, name: 'Maple Academy' }) };
  assert.deepEqual(s.startingSpace(store(tab, last), ANA), { id: ORG, name: 'Oak Primary School' });
  // A fresh tab has no key of its own, so it starts in the last space used.
  assert.deepEqual(s.startingSpace(store({}, last), ANA), { id: OTHER_ORG, name: 'Maple Academy' });
  assert.equal(s.startingSpace(store({}, {}), ANA), s.PERSONAL);
  assert.equal(s.startingSpace(store(tab, last), ''), s.PERSONAL, 'nobody signed in');
});

test('a tab opened from one in Personal starts in Personal, even when the last space used was the organisation', () => {
  const tab = { [`mst-space-tab:${ANA}`]: personal };
  const last = { [`mst-space-last:${ANA}`]: org };
  assert.equal(s.startingSpace(store(tab, last), ANA), s.PERSONAL);
});

test("after sign-out only the last space's bare id is kept, and the next sign-in opens it", () => {
  const last = { [`mst-space-last:${ANA}`]: ORG };
  assert.deepEqual(s.startingSpace(store({}, last), ANA), { id: ORG, name: null });
});

test("another account's keys are never read, and unreadable values start in Personal", () => {
  const theirs = { [`mst-space-tab:${BEN}`]: org, [`mst-space-last:${BEN}`]: org };
  assert.equal(s.startingSpace(store(theirs, theirs), ANA), s.PERSONAL);
  for (const bad of ['', 'not json', '{"id":5}', '{"id":"nope"}', '[]', 'null', '"nope"', '{"name":"x"}']) {
    assert.equal(s.startingSpace(store({ [`mst-space-tab:${ANA}`]: bad }, {}), ANA), s.PERSONAL, `bad: ${bad}`);
  }
  // A bad tab value falls through to the last one, rather than ignoring a good record.
  const good = { [`mst-space-last:${ANA}`]: org };
  assert.deepEqual(s.startingSpace(store({ [`mst-space-tab:${ANA}`]: 'junk' }, good), ANA).id, ORG);
  const blocked = {
    getItem: () => {
      throw new Error('blocked');
    },
  };
  assert.equal(s.startingSpace({ session: blocked, local: blocked }, ANA), s.PERSONAL, 'storage that throws');
});

test("the header carries the organisation's id only in the organisation, and only while the teacher shell is open", () => {
  assert.equal(s.headerValue({ id: ORG, name: 'Oak' }, true), ORG);
  assert.equal(s.headerValue(s.PERSONAL, true), null, 'Personal sends none');
  assert.equal(s.headerValue({ id: ORG, name: 'Oak' }, false), null, 'a family or pupil page sends none');
  assert.equal(s.headerValue(null, true), null);
});

test('the user is read from the stored token, and a token that cannot be read gives none', () => {
  assert.equal(s.tokenSubject(token(ANA)), ANA);
  const unpadded = `x.${Buffer.from('{"sub":"u1"}').toString('base64url')}.y`;
  assert.equal(s.tokenSubject(unpadded), 'u1');
  for (const bad of [
    null,
    undefined,
    '',
    'abc',
    'a.b.c',
    'a..c',
    `x.${Buffer.from('{"sub":7}').toString('base64url')}.y`,
  ]) {
    assert.equal(s.tokenSubject(bad), null, `bad: ${bad}`);
  }
});

test('a refusal is read from the code beside the detail, and a save is known from the method', () => {
  const failed = (code, method) => ({ response: { status: 403, data: { detail: 'x', code } }, config: { method } });
  assert.deepEqual(s.spaceRefusal(failed('SPACE_ACCESS_ENDED', 'post')), { code: 'SPACE_ACCESS_ENDED', saved: true });
  assert.deepEqual(s.spaceRefusal(failed('SPACE_ACCESS_ENDED', 'GET')), { code: 'SPACE_ACCESS_ENDED', saved: false });
  assert.deepEqual(s.spaceRefusal(failed('SPACE_INVALID', 'get')), { code: 'SPACE_INVALID', saved: false });
  assert.deepEqual(s.spaceRefusal(failed('ORGANIZATION_DELETED', 'get')), {
    code: 'ORGANIZATION_DELETED',
    saved: false,
  }); // an admin deleted the organisation (Phase 1.52): it ends the space too, with its own dialog
  assert.deepEqual(s.spaceRefusal(failed('SPACE_ACCESS_ENDED', 'delete')).saved, true);
  assert.equal(s.spaceRefusal(failed('ADMIN_ONLY', 'post')), null);
  assert.equal(s.spaceRefusal({ response: { status: 403, data: { detail: { code: 'SPACE_ACCESS_ENDED' } } } }), null);
  assert.equal(s.spaceRefusal(new Error('network')), null);
  assert.equal(s.spaceRefusal(undefined), null);
});

test("switching lands on the same section's main page", () => {
  const lands = {
    '/classes': '/classes',
    '/classes/c1': '/classes',
    '/students': '/students',
    '/students/s1': '/students',
    '/studentsx': '/',
    '/assessments': '/assessments',
    '/assessments/j1/results': '/assessments',
    '/assessments/j1/review/e1': '/assessments',
    '/quizzes': '/quizzes',
    '/quizzes/q1/edit': '/quizzes',
    '/quizzes/sessions/x1/host': '/quizzes',
    '/tools': '/tools',
    '/tools/question-generator': '/tools/question-generator',
    '/tools/slide-generator/extra': '/tools/slide-generator',
    '/chat': '/chat',
    '/chat/abc': '/chat',
    '/': '/',
    '/organisation': '/',
    '/toolsfoo': '/',
    '/classesx': '/',
    '': '/',
  };
  for (const [from, to] of Object.entries(lands)) assert.equal(s.landingPath(from), to, from);
});

test('at load the tab is in its stored space, but no header goes out until the teacher shell opens it', () => {
  assert.deepEqual(s.currentSpace(), { id: ORG, name: 'Oak Primary School' });
  assert.equal(s.spaceHeader(), null, 'a login or pupil page sends none');
  const close = s.openShell();
  assert.equal(s.spaceHeader(), ORG);
  close();
  assert.equal(s.spaceHeader(), null, 'and the shell going closes it');
});

test('choosing a space is kept for this tab and as the last one used, and Personal sends no header', () => {
  const heard = [];
  const stop = s.subscribeSpace(() => heard.push(s.currentSpace().id));
  const close = s.openShell();
  s.chooseSpace({ id: OTHER_ORG, name: 'Maple Academy' });
  assert.equal(s.spaceHeader(), OTHER_ORG);
  assert.deepEqual(JSON.parse(globalThis.sessionStorage.getItem(`mst-space-tab:${ANA}`)), {
    id: OTHER_ORG,
    name: 'Maple Academy',
  });
  assert.deepEqual(JSON.parse(globalThis.localStorage.getItem(`mst-space-last:${ANA}`)), {
    id: OTHER_ORG,
    name: 'Maple Academy',
  });
  s.chooseSpace({ id: OTHER_ORG, name: 'Maple Academy' });
  s.chooseSpace(null);
  assert.equal(s.spaceHeader(), null);
  assert.deepEqual(JSON.parse(globalThis.sessionStorage.getItem(`mst-space-tab:${ANA}`)), { id: null, name: null });
  assert.deepEqual(heard, [OTHER_ORG, null], 'one announcement per real change');
  close();
  stop();
});

test('a new user starts from their own keys, and keeps the space in this tab', () => {
  globalThis.localStorage.setItem(`mst-space-last:${BEN}`, JSON.stringify({ id: OTHER_ORG, name: 'Maple Academy' }));
  const anasLast = globalThis.localStorage.getItem(`mst-space-last:${ANA}`);
  s.enterUser({ id: BEN });
  assert.deepEqual(s.currentSpace(), { id: OTHER_ORG, name: 'Maple Academy' });
  assert.deepEqual(JSON.parse(globalThis.sessionStorage.getItem(`mst-space-tab:${BEN}`)), {
    id: OTHER_ORG,
    name: 'Maple Academy',
  });
  s.enterUser({ id: BEN }); // the same user again does nothing
  s.enterUser(null);
  assert.equal(s.currentSpace().id, OTHER_ORG);
  s.chooseSpace({ id: ORG, name: 'Oak Primary School' });
  assert.equal(globalThis.localStorage.getItem(`mst-space-last:${ANA}`), anasLast, "Ana's keys stay as they were");
});

test("sign-out removes the tab key and the name, and keeps only the last space's id", () => {
  s.leaveSpaces();
  assert.equal(globalThis.sessionStorage.getItem(`mst-space-tab:${BEN}`), null);
  assert.equal(globalThis.localStorage.getItem(`mst-space-last:${BEN}`), ORG, 'the bare id');
  const everything = [...globalThis.sessionStorage.map.values(), ...globalThis.localStorage.map.values()].join('|');
  assert.ok(!everything.includes('Oak Primary School'), 'no organisation name is left for Ben');
  assert.equal(s.currentSpace(), s.PERSONAL);
  assert.equal(s.spaceHeader(), null);
  // The next sign-in reads the id, and the name comes from the server.
  s.enterUser({ id: BEN });
  assert.deepEqual(s.currentSpace(), { id: ORG, name: null });
  // Signing out with Personal as the last space leaves nothing for the key.
  s.chooseSpace(null);
  s.leaveSpaces();
  assert.equal(globalThis.localStorage.getItem(`mst-space-last:${BEN}`), null);
});

test('a refusal ends the space once: back in Personal, the listener told, and nothing for a bad id', () => {
  s.enterUser({ id: ANA });
  s.chooseSpace({ id: ORG, name: 'Oak Primary School' });
  const heard = [];
  const stop = s.onSpaceEnded((info) => heard.push(info));
  assert.equal(s.endSpace({ code: 'SPACE_ACCESS_ENDED', saved: true }), true);
  assert.deepEqual(heard, [{ id: ORG, name: 'Oak Primary School', saved: true, silent: false, deleted: false }]);
  assert.equal(s.currentSpace(), s.PERSONAL);
  assert.equal(s.endSpace({ code: 'SPACE_ACCESS_ENDED' }), false, 'a second refusal in the same generation is ignored');
  assert.equal(heard.length, 1, 'one dialog');
  s.chooseSpace({ id: ORG, name: null });
  s.endSpace({ code: 'SPACE_INVALID' });
  assert.deepEqual(heard[1], { id: ORG, name: null, saved: false, silent: true, deleted: false });
  stop();
});

test('a deleted organisation ends the space once and says it was deleted, not that the teacher was removed', () => {
  s.enterUser({ id: ANA });
  s.chooseSpace({ id: ORG, name: 'Oak Primary School' });
  const heard = [];
  const stop = s.onSpaceEnded((info) => heard.push(info));
  assert.equal(s.endSpace({ code: 'ORGANIZATION_DELETED' }), true);
  assert.deepEqual(heard, [{ id: ORG, name: 'Oak Primary School', saved: false, silent: false, deleted: true }]);
  assert.equal(s.currentSpace(), s.PERSONAL);
  assert.equal(
    s.endSpace(),
    false,
    'the probe that follows a missing organisation in the list finds the space ended, and adds no second dialog'
  );
  assert.equal(heard.length, 1);
  stop();
});

// The page starts in a tab, whose sessionStorage a reload finds again: a saved sign-in, then the shell's first render.
let starts = 0;
async function open(tab, user) {
  globalThis.sessionStorage = tab;
  globalThis.localStorage.setItem('authToken', token(user.id));
  starts += 1;
  const page = await import(`${code}//${starts}`);
  page.enterUser(user);
  return page;
}

test('a tab keeps its own place: a reload never takes it along when another tab has switched (Phase 1.58)', async () => {
  const dan = { id: 'd4444444-4444-4444-8444-444444444444' };
  const oak = { id: ORG, name: 'Oak Primary School' };
  for (const [here, elsewhere] of [
    [oak, null],
    [s.PERSONAL, oak],
  ]) {
    globalThis.localStorage.setItem(`mst-space-last:${dan.id}`, JSON.stringify(here));
    const one = fake();
    assert.equal((await open(one, dan)).currentSpace().id, here.id);
    (await open(fake(), dan)).chooseSpace(elsewhere);
    assert.equal((await open(one, dan)).currentSpace().id, here.id, 'the first tab after its reload');
    assert.equal(
      (await open(fake(), dan)).currentSpace().id,
      elsewhere?.id ?? null,
      'a new tab starts in the last one used'
    );
  }
});

test('where nobody ever chose a space, a tab starts where all the work is; a choice and an open tab stay (Phase 1.58)', async () => {
  const oak = { id: ORG, name: 'Oak Primary School' };
  const cara = { id: 'c3333333-3333-4333-8333-333333333333', startSpace: oak };
  const setUp = (tab) => JSON.parse(tab.getItem('mst.wizard.draft')).spaceId;
  const withSetUp = () => {
    const tab = fake();
    tab.setItem('mst.wizard.draft', JSON.stringify({ userId: cara.id, spaceId: null, savedAt: Date.now() }));
    return tab;
  };

  const before = withSetUp(); // open in Personal when the work moves
  assert.equal((await open(before, { ...cara, startSpace: null })).currentSpace().id, null);
  assert.equal((await open(before, cara)).currentSpace().id, null, 'an open page never changes its space by itself');
  assert.equal(setUp(before), null);

  const first = withSetUp();
  const page = await open(first, cara);
  assert.deepEqual(page.currentSpace(), oak);
  assert.equal(setUp(first), ORG, 'a set-up kept in Personal goes along');
  assert.equal(globalThis.localStorage.getItem(`mst-space-last:${cara.id}`), null, 'that was nobody’s choice');

  page.chooseSpace(null);
  assert.equal((await open(fake(), cara)).currentSpace().id, null, 'Personal by hand is a choice');
  const chosen = await open(fake(), cara);
  chosen.leaveSpaces();
  assert.deepEqual((await open(fake(), cara)).currentSpace(), oak, 'signing out from Personal counts as never chose');
});
