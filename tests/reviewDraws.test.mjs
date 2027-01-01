// What the two review pages draw again, as they are written, with react-test-renderer (Phase 1.73): a key and a press on
// the map draw only the card that changed (all 58 of a paper were drawn, and the page froze for up to 0.7 s), and that
// card still follows what is typed, saved and read again.
// Area: platform
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window = Object.assign(new EventTarget(), {
  location: { origin: 'https://app.example.org', pathname: '/' },
  history: { state: null },
});
const card = { scrollIntoView() {}, focus() {} };
globalThis.document = Object.assign(new EventTarget(), { getElementById: () => card });

// MUI is plain elements. Stand-ins take the server's calls, what stands round the cards, and the frame of a card, which
// writes down that its card was drawn.
const names = 'Alert AlertTitle Box Button Chip CircularProgress InputAdornment LinearProgress Skeleton TextField';
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': Object.fromEntries(`${names} Typography`.split(' ').map((name) => [name, name])),
  'react-router-dom': {
    Link: 'a',
    useNavigate: () => () => {},
    useParams: () => ({ job_id: 'job', entity_id: 'ann', quizId: 'quiz', runId: 'run', pupilId: 'ann' }),
    useSearchParams: () => [new URLSearchParams()],
  },
};
const none = 'export default () => null;';
const standIns = {
  ReviewCard: `import { createElement } from 'react';
export default ({ id, chip, marking, status }) => {
  globalThis.drawn.push(id);
  return createElement('article', { id }, chip, marking, status);
};`,
  MathInputWithPreview: 'export default "TextField";',
  MathTextDisplay: none,
  ReviewHeader: none,
  UndoToast: none,
  OriginalScriptDialog: none,
  ReportDownloadMenu: none,
  DownloadMenu: none,
  ErrorAlert: none,
  MatchButton: none,
  MatchedBox: none,
  paperMoved: 'export const useFollowPaper = () => {};',
  FeedbackLines: 'export const PaperFeedbackLine = () => null;',
  useFeedback: 'export const usePaperReady = () => false;',
  useKnownPaper: 'export default () => ({});',
  useSnackbar: 'const showSnackbar = () => {}; export const useSnackbar = () => ({ showSnackbar });',
  queryCache: 'export const cacheFamilies = {}; export const invalidateTeacher = async () => {};',
  realisticService: 'export default {};',
  reviewService: `export default {
  getStudentReview: async () => globalThis.server.read(),
  saveQuestion: async (job, student, id, body) => globalThis.server.save(id, body) };`,
  api: `export const saveMark = async (quiz, run, pupil, id, body) => globalThis.server.save(id, body);
export const downloadReport = async () => {};`,
  queries: 'export const useAnswers = () => globalThis.answers; export const useRunSummary = () => ({ data: null });',
  config: 'export const config = { apiBaseUrl: "" };',
  css: '',
};
const STANDING_IN = new RegExp(`/(${Object.keys(standIns).join('|')})$`);
const bundle = await build({
  stdin: {
    contents: `export { default as AssessmentPage } from './src/pages/assessments/AssessmentReviewPage.jsx';
export { default as QuizPage } from './src/areas/quizzes/review/ReviewPage.jsx';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  logLevel: 'error',
  resolveExtensions: ['.js', '.jsx'], // rosterImport.js, not RosterImport.jsx
  external: Object.keys(packages),
  define: { 'import.meta.env': '{}' },
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        b.onResolve({ filter: /^@mui\/icons-material\// }, (args) => ({ path: args.path, namespace: 'icon' }));
        b.onLoad({ filter: /.*/, namespace: 'icon' }, () => ({ contents: none }));
        b.onResolve({ filter: /\.css$/ }, () => ({ path: 'css', namespace: 'stand-in' }));
        b.onResolve({ filter: STANDING_IN }, (args) => ({
          path: args.path.split('/').pop(),
          namespace: 'stand-in',
        }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({
          contents: standIns[args.path],
          resolveDir: process.cwd(),
        }));
      },
    },
  ],
});
const loaded = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], loaded, loaded.exports);

// One paper of six questions on each page. `mark(n, points)` is question n as the server gives it with that mark.
const NUMBERS = [1, 2, 3, 4, 5, 6];
const REVISION = { 3: 'r3' };
const PAGES = {
  AssessmentPage: {
    mark: (n, points) => ({
      questionId: `q${n}`,
      printedLabel: String(n),
      questionText: `Text ${n}`,
      maxScore: 4,
      status: 'AI_GRADED',
      grade: points,
      feedback: '',
      revisionHash: REVISION[n] ?? 'r1',
    }),
    read: (questions) => ({ studentName: 'Ann', assessmentName: 'Cells', perQuestion: questions }),
    saved: () => ({ resultRevision: 'r9' }),
    changedElsewhere: () => new Error('This mark changed after you opened it.'),
    sent: (body) => body.grade,
  },
  QuizPage: {
    mark: (n, points) => ({
      question_id: `q${n}`,
      number: n,
      type: n === 6 ? 'poll' : 'short_answer', // a poll has no mark
      text: `Text ${n}`,
      points: 4,
      correct_answer: ['x'],
      answer: { state: 'answered', points, comment: '', value: ['x'], marked_by: 'ai', revision: 'r1' },
    }),
    read: (questions) => ({
      run: { kind: 'live', quiz_title: 'Cells' },
      pupil: { name: 'Ann', score: 6, max_points: 24, finished: true },
      can_mark: true,
      requested_at: 1,
      questions,
    }),
    saved: (body) => ({
      score: 7,
      answer: {
        state: 'answered',
        points: body.points,
        comment: '',
        value: ['x'],
        marked_by: 'teacher',
        revision: 'r9',
      },
    }),
    changedElsewhere: () => Object.assign(new Error('Changed.'), { status: 409 }),
    sent: (body) => body.points,
  },
};
const flush = async () => {
  for (let i = 0; i < 10; i += 1) await new Promise((resolve) => setImmediate(resolve));
};

async function open(t, name) {
  const page = PAGES[name];
  let questions = NUMBERS.map((n) => page.mark(n, 1));
  const sent = [];
  globalThis.server = {
    read: () => page.read(questions),
    save: (id, body) => {
      sent.push([id, page.sent(body)]);
      return page.saved(body);
    },
  };
  const data = page.read(questions);
  globalThis.answers = { data, isPending: false, refetch: async () => ({ data: page.read(questions) }) };
  globalThis.drawn = [];
  let view;
  await act(async () => {
    view = create(React.createElement(loaded.exports[name]));
    await flush();
  });
  t.after(() => act(() => view.unmount()));
  const cardOf = (n) => view.root.findByProps({ id: `q${n}` }, { deep: false });
  const field = (n) => cardOf(n).findAll((node) => node.type === 'TextField')[0].props;
  const square = (n) => view.root.findAll((node) => node.props.className === 'mst-rv-square')[n - 1].props;
  return {
    sent,
    field,
    square,
    // What a deed draws: the ids of the cards, each once.
    async drawnBy(deed) {
      globalThis.drawn = [];
      await act(async () => {
        await deed();
        await flush();
      });
      return [...new Set(globalThis.drawn)];
    },
    type: (n, value) => field(n).onChange({ target: { value } }),
    button: (n, words) => cardOf(n).findAll((node) => node.type === 'Button' && node.props.children === words)[0],
    refuse: (error) => (globalThis.server.save = () => Promise.reject(error)),
    change: (n, points) => (questions = questions.map((q, at) => (at === n - 1 ? page.mark(n, points) : q))),
  };
}

for (const name of Object.keys(PAGES)) {
  test(`${name}: a key draws only its own card, and a press on the map draws none`, async (t) => {
    const page = await open(t, name);
    assert.deepEqual(await page.drawnBy(() => page.type(3, '2')), ['q3']);
    assert.equal(page.field(3).value, '2');
    assert.deepEqual(await page.drawnBy(() => page.square(5).onClick()), []);
    assert.equal(page.square(5)['aria-current'], 'true');
    // Leaving the field saves: the card and its number on the map follow, and nothing else is drawn.
    assert.deepEqual(await page.drawnBy(() => page.field(3).onBlur()), ['q3']);
    assert.deepEqual(page.sent, [['q3', 2]]);
    assert.equal(page.square(3)['data-changed'], 'true');
  });

  test(`${name}: "Reload this question" puts what somebody else saved on its card alone`, async (t) => {
    const page = await open(t, name);
    page.refuse(PAGES[name].changedElsewhere());
    await page.drawnBy(() => page.type(2, '3'));
    await page.drawnBy(() => page.field(2).onBlur());
    page.change(2, 4);
    assert.equal(page.field(2).value, '3', 'what was typed stays until the teacher asks');
    assert.deepEqual(await page.drawnBy(() => page.button(2, 'Reload this question').props.onClick()), ['q2']);
    assert.equal(page.field(2).value, '4');
  });
}
