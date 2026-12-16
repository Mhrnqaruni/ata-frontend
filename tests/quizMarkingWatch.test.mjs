// The pupil's asking for marks still to come (Phase 1.68 S2.9; design.md §3.1–§3.3, D13): every 5 s for up to 4 minutes,
// stopping at the score, at an answer the teacher must mark and at 4 minutes, and a failed ask silent (fake timers). Plus
// the stage and the words each reply puts the score line in, and the waiting lines of the pupil's answers.
// Area: quizzes
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({
  stdin: {
    contents: `export * from './src/areas/quizzes/play/markingWatch.js';
export * from './src/areas/quizzes/play/marking.js';
export { answerKinds } from './src/areas/quizzes/play/playState.js';
export { PLAY } from './src/areas/quizzes/play/words.js';
export { neverShownIn } from './src/areas/quizzes/words.js';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'error',
});
const mod = await import(`data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`);
const { watchMarking, markingDone, markingStage, stageWords, homeworkMarks, questionsTotal, answerKinds, PLAY } = mod;
const { waitingVerdict, marksWait, reviewStaleTime, liveMarks, liveDone, neverShownIn } = mod;

const WAITING = { marking_pending: true, needs_teacher: false, score: null };
const settle = () => new Promise((resolve) => setImmediate(resolve)); // setImmediate isn't faked: the asks' promises finish

// A watch on a fake clock that moves only when the test says. `replies` answers the asks in order (an Error fails the
// ask); once they run out, the answer is "still marking".
function start(t, { replies = [], ...options } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
  const log = { asks: 0, replies: [], expired: 0 };
  const stop = watchMarking({
    ask: async () => {
      const next = replies[log.asks++] ?? WAITING;
      if (next instanceof Error) throw next;
      return next;
    },
    onReply: (reply) => log.replies.push(reply),
    isDone: markingDone,
    onExpire: () => (log.expired += 1),
    ...options,
  });
  // Moves the clock on in steps, letting each ask finish (and set the next timer) before the next step.
  const advance = async (ms, step = 5000) => {
    for (let left = ms; left > 0; left -= step) {
      t.mock.timers.tick(Math.min(step, left));
      await settle();
    }
  };
  return { log, stop, advance };
}

test('the hand-in asks every 5 s, the first after 5 s', async (t) => {
  const { log, advance } = start(t);
  await advance(4999, 4999);
  assert.equal(log.asks, 0);
  await advance(1, 1);
  assert.equal(log.asks, 1);
  await advance(5000);
  assert.equal(log.asks, 2);
  await advance(15000);
  assert.equal(log.asks, 5);
  assert.equal(log.replies.length, 5, 'every reply goes to the screen');
});

test('it stops at 4 minutes: the last ask at 240 s, then the page is told once, and nothing more is asked', async (t) => {
  const { log, advance } = start(t);
  await advance(235000);
  assert.deepEqual([log.asks, log.expired], [47, 0]);
  await advance(5000);
  assert.deepEqual([log.asks, log.expired], [48, 1]);
  await advance(120000);
  assert.deepEqual([log.asks, log.expired], [48, 1], 'no ask after 4 minutes, and the page is told only once');
});

test('it stops at the score: the reply with nothing waiting is the last ask, and the page is not told "late"', async (t) => {
  const marked = { marking_pending: false, needs_teacher: false, score: 7 };
  const { log, advance } = start(t, { replies: [WAITING, WAITING, marked] });
  await advance(15000);
  assert.equal(log.asks, 3);
  assert.equal(log.replies.at(-1), marked);
  await advance(60000);
  assert.deepEqual([log.asks, log.expired], [3, 0]);
});

test('it stops at needs_teacher, even while another mark is still to come', async (t) => {
  const teacher = { marking_pending: true, needs_teacher: true, score: null };
  const { log, advance } = start(t, { replies: [WAITING, teacher] });
  await advance(10000);
  assert.equal(log.asks, 2);
  await advance(60000);
  assert.deepEqual([log.asks, log.expired], [2, 0]);
});

test('a failed ask is silent: nothing reaches the screen, and the next ask tries again', async (t) => {
  const marked = { marking_pending: false, score: 7 };
  const { log, advance } = start(t, { replies: [new Error('offline'), new Error('500'), WAITING, marked] });
  await advance(10000);
  assert.deepEqual([log.asks, log.replies.length], [2, 0], 'two failures: the row stays as it was');
  await advance(10000);
  assert.deepEqual([log.asks, log.replies.length], [4, 2]);
  assert.equal(log.replies.at(-1), marked);
});

test('a failing server still ends at 4 minutes', async (t) => {
  const { log, advance } = start(t, { ask: async () => Promise.reject(new Error('offline')) });
  await advance(240000);
  assert.equal(log.expired, 1);
  assert.equal(log.replies.length, 0);
});

test('stop() ends it at once, and a reply still on its way is dropped', async (t) => {
  let release;
  const slow = new Promise((resolve) => (release = resolve));
  const { log, stop, advance } = start(t, { ask: () => slow });
  await advance(5000);
  stop();
  release({ marking_pending: false });
  await settle();
  await advance(60000);
  assert.deepEqual([log.replies.length, log.expired], [0, 0]);
});

test('a slow answer never piles asks up: the next ask waits for the one before', async (t) => {
  let asks = 0;
  const { advance } = start(t, { ask: () => (asks += 1) && new Promise(() => {}) });
  await advance(60000);
  assert.equal(asks, 1);
});

test('a pupil coming back is asked at once (firstAfter 0)', async (t) => {
  const { log, advance } = start(t, { firstAfter: 0, replies: [{ marking_pending: false, score: 7 }] });
  await advance(1, 1);
  assert.deepEqual([log.asks, log.replies.length], [1, 1]);
  await advance(60000);
  assert.equal(log.asks, 1, 'and nothing waits, so nothing more is asked');
});

test("the score line has four stages, and the teacher's words win over a mark still to come", () => {
  assert.equal(markingStage({ pending: false, needsTeacher: false, expired: false }), 'marked');
  assert.equal(markingStage({ pending: true, needsTeacher: false, expired: false }), 'checking');
  assert.equal(markingStage({ pending: true, needsTeacher: false, expired: true }), 'late');
  assert.equal(markingStage({ pending: true, needsTeacher: true, expired: false }), 'teacher');
  assert.equal(markingStage({ pending: true, needsTeacher: true, expired: true }), 'teacher');
  assert.equal(markingStage({ pending: false, needsTeacher: true, expired: false }), 'teacher');
});

test('each stage in its words (design.md §5.1), and "here" when See my answers is not there', () => {
  assert.equal(stageWords('checking'), 'Checking your answers…');
  assert.equal(
    stageWords('late'),
    "Your score isn't ready yet. Your marks will show in your answers once marking is done."
  );
  assert.equal(
    stageWords('late', { answersShown: false }),
    "Your score isn't ready yet. It will show here once marking is done."
  );
  assert.equal(stageWords('teacher'), 'Your score shows when your teacher finishes marking.');
  assert.equal(stageWords('marked'), null, 'the marked line is the score itself');
  const words = [PLAY.checkingAnswers, PLAY.scoreLaterAnswers, PLAY.scoreLaterHere, PLAY.teacherWillMark];
  assert.deepEqual(neverShownIn(words.join(' ')), []);
});

test('the hand-in reply and the progress reply: the later one wins, the score is final_score or score', () => {
  const run = { questions: [{ points: 4 }, { points: 6 }] };
  const handedIn = { final_score: null, total_possible_points: 10, marking_pending: true, needs_teacher: false };
  const first = homeworkMarks(handedIn, null, run);
  assert.deepEqual(first, { known: true, pending: true, needsTeacher: false, score: null, total: 10 });
  const later = homeworkMarks(handedIn, { marking_pending: false, needs_teacher: false, score: 7 }, run);
  assert.deepEqual(later, { known: true, pending: false, needsTeacher: false, score: 7, total: 10 });
  const gaveUp = homeworkMarks(handedIn, { marking_pending: true, needs_teacher: true, score: null }, run);
  assert.deepEqual([gaveUp.pending, gaveUp.needsTeacher], [true, true]);
  const taught = homeworkMarks(
    { ...handedIn, needs_teacher: true },
    { marking_pending: false, needs_teacher: false },
    run
  );
  assert.equal(taught.needsTeacher, false, "the teacher marked it since: the later reply's word stands");
});

test('a pupil coming back has only { submitted_at }: the marks are not known, and the total comes from the questions', () => {
  const run = { questions: [{ points: 4 }, { points: 6 }] };
  const back = homeworkMarks({ submitted_at: '2026-12-16T09:00:00Z' }, null, run);
  assert.deepEqual(back, { known: false, pending: false, needsTeacher: false, score: null, total: 10 });
  const asked = homeworkMarks({ submitted_at: '2026-12-16T09:00:00Z' }, { marking_pending: false, score: 7 }, run);
  assert.deepEqual([asked.known, asked.score, asked.total], [true, 7, 10]);
  assert.equal(
    questionsTotal({ questions: [{ points: 4 }, { points: null }] }),
    null,
    'a wrong total is worse than none'
  );
  assert.equal(questionsTotal({ questions: [] }), null);
  assert.equal(homeworkMarks({ final_score: 0, total_possible_points: 10 }, null, run).score, 0, 'a real 0 stays 0');
  assert.equal(homeworkMarks({ final_score: null }, null, run).score, null, 'a missing score is never 0');
});

test('asking ends when nothing waits any more or the teacher must mark', () => {
  assert.equal(markingDone({ marking_pending: true, needs_teacher: false }), false);
  assert.equal(markingDone({ marking_pending: false }), true);
  assert.equal(markingDone({ marking_pending: true, needs_teacher: true }), true);
  assert.equal(markingDone({}), true, 'a server that does not say is not asked again and again');
});

test("the pupil's answers: waiting for the AI, or for the teacher, and neither counts in the kinds", () => {
  assert.equal(waitingVerdict({ marking_status: 'pending' }), 'Waiting for a mark');
  assert.equal(waitingVerdict({ marking_status: 'teacher' }), 'Your teacher will mark this');
  assert.equal(waitingVerdict({ marking_status: 'graded' }), null);
  assert.equal(waitingVerdict({ is_correct: true }), null);
  const right = {
    question_type: 'multiple_choice',
    student_answer: [0],
    is_correct: true,
    points_earned: 2,
    max_points: 2,
  };
  const typed = { question_type: 'short_answer', student_answer: ['x'], is_correct: null };
  assert.deepEqual(
    answerKinds([right, { ...typed, marking_status: 'pending' }, { ...typed, marking_status: 'teacher' }]),
    {
      right: 1,
      partly: 0,
      wrong: 0,
      blank: 0,
    }
  );
});

test('the answers are read again each time they open while marks wait, and never when nothing waits', () => {
  const settled = { reviews: [{ marking_status: 'graded' }, { marking_status: null }] };
  const waiting = { reviews: [{ marking_status: 'pending' }] };
  const gaveUp = { reviews: [{ marking_status: 'teacher' }] };
  assert.equal(marksWait(waiting) && marksWait(gaveUp) && marksWait({ marking_pending: true }), true);
  assert.equal(marksWait(settled) || marksWait(undefined) || marksWait({ reviews: [] }), false);
  const stale = (data) => reviewStaleTime({ state: { data } });
  assert.deepEqual([stale(waiting), stale(gaveUp), stale(settled), stale(undefined)], [0, 0, Infinity, Infinity]);
});

test("live's end: the items say whether marks still land or an answer needs the teacher, since marking_pending can't", () => {
  const item = (status) => ({ marking_status: status });
  const landing = { marking_pending: true, reviews: [item('graded'), item('pending')] };
  const both = { marking_pending: true, reviews: [item('pending'), item('teacher')] };
  const gaveUp = { marking_pending: true, reviews: [item('graded'), item('teacher')] };
  const marked = { marking_pending: false, reviews: [item('graded')] };
  const unsaid = { marking_pending: true, reviews: [{}, {}] };
  assert.deepEqual(liveMarks(landing), { pending: true, needsTeacher: false, landing: true });
  assert.deepEqual(liveMarks(both), { pending: true, needsTeacher: true, landing: true });
  assert.deepEqual(liveMarks(gaveUp), { pending: true, needsTeacher: true, landing: false });
  assert.deepEqual(liveMarks(marked), { pending: false, needsTeacher: false, landing: false });
  assert.deepEqual(
    liveMarks(undefined),
    { pending: false, needsTeacher: false, landing: false },
    'before the first read'
  );
  // The asking goes on while any item is pending, a "teacher" one beside it or not, and stops when none is.
  const done = [landing, both, gaveUp, marked, unsaid].map(liveDone);
  assert.deepEqual(done, [false, false, true, true, false], 'a server that sends no item states is still asked');
  // The teacher's words win at once, even while the others still land.
  const stages = [landing, both, gaveUp, marked].map((review) =>
    markingStage({ ...liveMarks(review), expired: false })
  );
  assert.deepEqual(stages, ['checking', 'teacher', 'teacher', 'marked']);
});
