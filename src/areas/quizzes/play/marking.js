// What the pupil's screens say while marks are still to come (Phase 1.68 design.md §3.1–§3.3, D13): the score line's
// stage and words, and what the server's replies say about the marks. Plain functions, with no screen in them.
// Area: quizzes

import { PLAY } from './words';

// The first of these that is a number, or null: a missing score is never 0.
const firstNumber = (...values) => values.find((value) => Number.isFinite(value)) ?? null;

// The four stages of a score line. teacher: an answer the AI gave up on, whose words win while others still wait;
// checking: the AI is marking, shown for up to 4 minutes; late: still marking after that; marked: nothing waits.
export function markingStage({ pending, needsTeacher, expired }) {
  if (needsTeacher) return 'teacher';
  if (!pending) return 'marked';
  return expired ? 'late' : 'checking';
}

// A waiting stage's words, or null for marked, whose line is the score. answersShown: See my answers is there; the late
// line points to it, or to this screen when feedback is off (homework only).
export function stageWords(stage, { answersShown = true } = {}) {
  if (stage === 'teacher') return PLAY.markingPending;
  if (stage === 'checking') return PLAY.checkingAnswers;
  if (stage === 'late') return answersShown ? PLAY.scoreLaterAnswers : PLAY.scoreLaterHere;
  return null;
}

// A homework reply ends the asking when nothing waits any more, or an answer needs the teacher (design.md §3.1).
export const markingDone = (reply) => reply?.marking_pending !== true || reply?.needs_teacher === true;

// The homework's total points, added up from its questions, for a pupil who came back (the hand-in's own total is gone).
// Null when any question's points are unknown: a wrong total is worse than none.
export function questionsTotal(run) {
  const questions = run?.questions ?? [];
  if (!questions.length || !questions.every((question) => Number.isFinite(question.points))) return null;
  return questions.reduce((sum, question) => sum + question.points, 0);
}

// Homework: what the hand-in reply (result) and the latest progress reply (asked) say about the marks now, the later
// reply first. known: the server said whether marks wait; a pupil who came back has only { submitted_at }, so the
// screen asks. The score is final_score in the hand-in reply and score in the progress reply.
export function homeworkMarks(result, asked, run) {
  const read = (key) => (asked?.[key] !== undefined ? asked[key] : result?.[key]);
  const pending = read('marking_pending');
  return {
    known: typeof pending === 'boolean',
    pending: pending === true,
    needsTeacher: read('needs_teacher') === true,
    score: firstNumber(asked?.score, asked?.final_score, result?.final_score),
    total: firstNumber(asked?.total_possible_points, result?.total_possible_points, questionsTotal(run)),
  };
}

// Live's end: what the pupil's review says about the marks. marking_pending is true while ANY answer is unmarked, the
// teacher's included, so it can't tell the two waits apart; each item's marking_status can: "pending" is still with the
// AI (landing), "teacher" is one the AI gave up on (needsTeacher), "graded" is marked.
export function liveMarks(review) {
  const items = review?.reviews ?? [];
  return {
    pending: Boolean(review?.marking_pending),
    needsTeacher: items.some((item) => item.marking_status === 'teacher'),
    landing: items.some((item) => item.marking_status === 'pending'),
  };
}

// The review ends the asking when nothing more can land: all marked, or what is left is the teacher's. An answer the AI
// gave up on does not end it while another is still pending, or that mark would never arrive (design.md §3.3).
export function liveDone(review) {
  const marks = liveMarks(review);
  return !marks.pending || (marks.needsTeacher && !marks.landing);
}

// A waiting answer's line in the pupil's answers (design.md §3.2): the AI is still marking it, or the teacher will.
export function waitingVerdict(item) {
  if (item?.marking_status === 'pending') return PLAY.waitingMark;
  if (item?.marking_status === 'teacher') return PLAY.teacherWillMark;
  return null;
}

// Whether any answer in a review still waits for a mark, whoever will give it.
export function marksWait(review) {
  return Boolean(review?.marking_pending) || (review?.reviews ?? []).some((item) => waitingVerdict(item) !== null);
}

// The pupil's answers are read again each time they open while marks wait (design.md §3.2), and never otherwise.
export const reviewStaleTime = (query) => (marksWait(query.state.data) ? 0 : Infinity);
