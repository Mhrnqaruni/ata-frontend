// A paper that matched nobody goes to a student of the class, and back (Phase 1.73, W4; design.md part 5): every word the
// window, the list and the paper's page say, and the three calls with their refusals, the API stubbed.
// Area: assessments
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// The API client notes each call and answers with globalThis.apiReply(), which a test sets.
const STAND_INS = {
  api: `const call = async (...sent) => { globalThis.apiCalls.push(sent); return globalThis.apiReply(); };
  export default {
    get: (url) => call('get', url),
    post: (url, body) => call('post', url, body),
    delete: (url) => call('delete', url),
  };
  export const apiError = (error, fallback) => {
    const detail = error?.response?.data?.detail;
    return Object.assign(new Error(typeof detail === 'string' && detail ? detail : fallback), { status: error?.response?.status });
  };`,
  queryCache: `export const cacheFamilies = { assessment: ['assessments', 'class'] };
  export const invalidateTeacher = async (families) => { globalThis.asked.push(families); };`,
  react: 'export const useEffect = () => {}; export const useRef = () => ({});',
  'react-router-dom': 'export const useNavigate = () => () => {};',
};
const SERVICE = `export { default as service } from './src/areas/assessments/matching/matchingService.js';`;
// `contents` with a stand-in for each file or package that `names` finds, and everything else real.
async function load(contents, names) {
  const bundle = await build({
    stdin: { contents, resolveDir: process.cwd() },
    bundle: true,
    format: 'esm',
    platform: 'node',
    write: false,
    logLevel: 'error',
    plugins: [
      {
        name: 'stand-ins',
        setup(b) {
          b.onResolve({ filter: names }, (args) => ({ path: args.path.split('/').pop(), namespace: 'stand-in' }));
          b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: STAND_INS[args.path] }));
        },
      },
    ],
  });
  return import(`data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`);
}
const m = await load(
  `export * from './src/areas/assessments/matching/words.js'; ${SERVICE}`,
  /(^|\/)(api|queryCache|react|react-router-dom)$/
);
// The same calls with the app's real cache. It's loaded while there's no window, so it opens no channel to other tabs.
const real = await load(
  `${SERVICE} export { feedbackQuery } from './src/areas/assessments/progress/useFeedback.js';
  export { queryClient } from './src/services/queryCache.js'; export { QueryObserver } from '@tanstack/react-query';`,
  /(^|\/)(api|react-router-dom)$/
);

const CHARLOTTE = { id: 'p1', name: 'Charlotte Jones', number: '23102' };
const UNREAD = { id: 'p2', name: null, number: null };
let moves = [];
beforeEach(() => {
  globalThis.apiCalls = [];
  globalThis.asked = [];
  moves = [];
  globalThis.window = new EventTarget();
  window.addEventListener('mst-paper-moved', ({ detail }) => moves.push(detail));
});

test('a paper is read from its row in the list and from its own page', () => {
  const row = { entityId: 'p1', studentId: 'Outsider', studentName: 'Charlotte Jones', paperNumber: '23102' };
  assert.deepEqual(m.paperOf(row), CHARLOTTE);
  const review = { studentId: 'p1', studentName: 'Charlotte Jones', paperNumber: null };
  assert.deepEqual(m.paperOf(review), { ...CHARLOTTE, number: null });
  assert.deepEqual(m.paperOf({ entityId: 'p2', studentName: 'Unknown student', paperNumber: null }), UNREAD);
});

test("the window says what the paper says, or that its name couldn't be read", () => {
  assert.equal(m.WORDS.title(CHARLOTTE), 'Match Charlotte Jones to a student?');
  assert.equal(
    m.WORDS.text(CHARLOTTE),
    'The paper says Charlotte Jones, 23102. Its marks and feedback go to the student you choose. You can take it back later.'
  );
  assert.match(m.WORDS.text({ ...CHARLOTTE, number: null }), /^The paper says Charlotte Jones\. Its marks/);
  assert.equal(m.WORDS.title(UNREAD), 'Match this paper to a student?');
  assert.equal(
    m.WORDS.text(UNREAD),
    "The name on the paper couldn't be read. Its marks and feedback go to the student you choose. You can take it back later."
  );
});

test('a student in the list: name and number, and why they stand first or are grey', () => {
  const charlot = { id: 's1', name: 'Charlot Jones', number: '23105', hasPaper: false, similar: true };
  assert.equal(m.label(charlot), 'Charlot Jones · 23105');
  assert.equal(m.label({ name: 'Ben Sample', number: null }), 'Ben Sample');
  assert.equal(m.secondLine(charlot), 'Similar name');
  assert.equal(m.secondLine({ ...charlot, hasPaper: true }), 'Has a paper already');
  assert.equal(m.secondLine({ ...charlot, similar: false }), null);
});

test('when nobody can be chosen the window says so', () => {
  const free = { hasPaper: false };
  const taken = { hasPaper: true };
  assert.equal(m.nobody([taken, free]), null);
  assert.equal(m.nobody([taken, taken]), 'Every student on the list has a paper already.');
  assert.equal(m.nobody([]), 'There are no students on the class list.');
});

test('after a match the message, the row and the box name both', () => {
  assert.equal(m.WORDS.matched(CHARLOTTE, 'Charlot Jones'), 'Charlotte Jones matched to Charlot Jones');
  assert.equal(m.WORDS.matched(UNREAD, 'Charlot Jones'), 'Paper matched to Charlot Jones');
  assert.equal(m.WORDS.onThePaper(CHARLOTTE), 'On the paper: Charlotte Jones, 23102');
  assert.equal(m.WORDS.onThePaper(UNREAD), "The name on the paper couldn't be read");
  assert.equal(
    m.WORDS.youMatched(CHARLOTTE, 'Charlot Jones'),
    'The paper says Charlotte Jones, 23102. You matched it to Charlot Jones.'
  );
  assert.equal(
    m.WORDS.youMatched(UNREAD, 'Charlot Jones'),
    "The name on the paper couldn't be read. You matched the paper to Charlot Jones."
  );
});

test('giving and taking back: the call, what is read again, and where the paper is now', async () => {
  globalThis.apiReply = () => ({ data: { entityId: 's1' } });
  assert.equal(await m.service.give('j1', 'p1', 's1'), 's1');
  globalThis.apiReply = () => ({ data: { entityId: 'p1' } });
  assert.equal(await m.service.takeBack('j1', 's1'), 'p1');
  assert.deepEqual(globalThis.apiCalls, [
    ['post', '/api/assessments/j1/students/p1/match', { studentId: 's1' }],
    ['delete', '/api/assessments/j1/students/s1/match'],
  ]);
  assert.deepEqual(globalThis.asked, [
    ['assessments', 'class'],
    ['assessments', 'class'],
  ]);
  assert.deepEqual(moves, [
    { jobId: 'j1', from: 'p1', to: 's1' },
    { jobId: 'j1', from: 's1', to: 'p1' },
  ]);
});

test('after a match, and after taking it back, how the feedback stands is asked again at once', async () => {
  let holder = 'p1'; // who has the paper on the server, and its feedback with it
  globalThis.apiReply = () => {
    const [method, url] = globalThis.apiCalls.at(-1);
    if (url.endsWith('/realistic/progress')) return { data: { students: { [holder]: { state: 'ready' } } } };
    holder = method === 'post' ? 's1' : 'p1';
    return { data: { entityId: holder } };
  };
  const seen = []; // what a page that shows the feedback has in its hand, each time that changes
  const stop = new real.QueryObserver(real.queryClient, real.feedbackQuery('j1')).subscribe(({ data }) => {
    const now = data ? Object.keys(data.students).join() : 'nothing';
    if (seen.at(-1) !== now) seen.push(now);
  });
  const until = async (id) => {
    for (let tries = 0; seen.at(-1) !== id && tries < 400; tries += 1) await new Promise((go) => setTimeout(go, 5));
  };
  await until('p1');
  await real.service.give('j1', 'p1', 's1');
  await until('s1');
  await real.service.takeBack('j1', 's1');
  await until('p1');
  stop();
  real.queryClient.clear();
  assert.deepEqual(seen, ['nothing', 'p1', 's1', 'p1'], 'the old answer stands until the new one is there');
  assert.deepEqual(
    globalThis.apiCalls.map(([method, url]) => `${method} ${url.split('/').pop()}`),
    ['get progress', 'post match', 'get progress', 'delete match', 'get progress']
  );
});

test("a refusal says the server's words; when it broke or wasn't reached, ours; and nothing moves", async () => {
  const refuse = (status, detail) => () => {
    throw { response: { status, data: { detail } } };
  };
  globalThis.apiReply = refuse(409, 'Charlot Jones has a paper in this assessment already.');
  await assert.rejects(m.service.give('j1', 'p1', 's1'), {
    message: 'Charlot Jones has a paper in this assessment already.',
  });
  globalThis.apiReply = refuse(500, 'Something went wrong.');
  await assert.rejects(m.service.give('j1', 'p1', 's1'), {
    message: "Couldn't match them. Nothing has changed, so try again.",
  });
  await assert.rejects(m.service.takeBack('j1', 's1'), {
    message: "Couldn't take it back. Nothing has changed, so try again.",
  });
  globalThis.apiReply = () => {
    throw new Error('Network Error');
  };
  await assert.rejects(m.service.students('j1', 'p1'), {
    message: "Couldn't load the class list. Check the connection, then try again.",
  });
  assert.deepEqual([globalThis.asked, moves], [[], []]);

  // the page behind the window is read again all the same: somebody else was quicker
  m.service.readAgain('j1', 'p1');
  assert.deepEqual([globalThis.asked, moves], [[['assessments', 'class']], [{ jobId: 'j1', from: 'p1', to: 'p1' }]]);
});
