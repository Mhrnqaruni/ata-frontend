// The pupils' screens' words (design.md §3.12, §4; ST1–ST14, SP5–SP10; Phase 1.47 design.md §3.5, §5): plain and
// kind, for a phone in a bright room. Words more than one quiz page says are in ../words.js.
// Area: quizzes

import { formatDate, formatDateTime } from '../../../utils/dates';

// "point" for exactly 1 and "points" for any other count: the noun follows the number it counts.
const pts = (n) => (Number(n) === 1 ? 'point' : 'points');

export const PLAY = {
  joinTitle: 'Join a quiz',
  joinCodeLine: 'Type the code your teacher shows you.',
  code: 'Code',
  findQuiz: 'Next',
  finding: 'Checking…',
  // "Joining", the quiz's name on its own line, then "with Ms Patel" (Phase 1.47 design.md §3.5).
  joiningLabel: 'Joining',
  withTeacher: (teacher) => `with ${teacher}`,
  changeCode: 'Change code',
  name: 'Your first name and surname',
  number: 'Your school number · ask your teacher',
  join: 'Join',
  joiningNow: 'Joining…',
  joinHint: 'Type your name and school number to join.',
  aiMarks: 'An AI helps mark typed answers and writes comments. Your teacher can change both.',
  notOnList: (number) => `We couldn't find ${number} on the class list.`,
  notOnListLine: 'Check the number with your teacher, or join anyway.',
  changeIt: 'Change it',
  joinAnyway: 'Join anyway',
  inTitle: "You're in!",
  inLine: 'Wait for your teacher to start. Keep this page open.',
  notYou: 'Not you?',
  change: 'Change',
  questionOf: (number, total) => (total ? `Question ${number} of ${total}` : `Question ${number}`),
  // The points line by type (Phase 1.47 R5, C10): never "if right" on a typed answer.
  points: (points) => `${points} ${pts(points)}`,
  upTo: (points) => `Up to ${points} ${pts(points)}`,
  poll: 'A poll · no points',
  typeAnswer: 'Type your answer',
  send: 'Send',
  sending: 'Sending…',
  chooseFirst: 'Tap an answer, then Send.',
  typeFirst: 'Type your answer, then Send.',
  sentTitle: 'Sent',
  waitForTeacher: 'Wait for your teacher',
  answerSent: 'Answer sent ✓',
  notSent: 'Not sent. Try again',
  tryAgain: 'Try again',
  timeUp: 'Time was up',
  noAnswerSent: "Time's up. No answer was sent.",
  right: 'Right!',
  notQuite: 'Not quite.',
  answerWas: (answer) => `The answer was ${answer}.`,
  // A typed answer once marked: its points at Close or Same meaning, and the accepted answer when it wasn't right.
  rightPoints: (earned, max) => `Right · ${earned} of ${max} ${pts(max)}`,
  notRightPoints: (earned, max) => `Not quite · ${earned} of ${max} ${pts(max)}`,
  accepted: (answer) => `Accepted: ${answer}`,
  pointsEarned: (points) => `+${points} ${pts(points)}`,
  checking: 'Checking your answer…',
  nextSoon: 'Next question…',
  nextIn: (seconds) => `Next question in ${seconds} s`,
  reconnecting: 'Reconnecting…',
  slow: 'Still trying. Check your Wi-Fi or mobile data.',
  gettingBack: 'Getting you back in…',
  rejectedTitle: "Couldn't get you back in",
  rejectedLine: 'This quiz may have finished. Join again with the code, or ask your teacher.',
  joinWithCode: 'Join with a code',
  rightLine: (right, total) => `You got ${right} of ${total} right`,
  // "2 right · 1 partly right · 1 no answer" (design.md §3.5): only the kinds there are.
  answerKinds: ({ right, partly, wrong, blank }) =>
    [
      right ? `${right} right` : null,
      partly ? `${partly} partly right` : null,
      wrong ? `${wrong} wrong` : null,
      blank ? `${blank} no answer` : null,
    ]
      .filter(Boolean)
      .join(' · '),
  wellDone: 'Well done!',
  goodTry: 'Good try. See what you missed.',
  markingPending: 'Your score shows when your teacher finishes marking.',
  // The score line while the AI still marks typed answers (Phase 1.68 design.md §3.1, §3.3): the first 4 minutes, then
  // the plain line, with See my answers there or (feedback off, homework only) without it.
  checkingAnswers: 'Checking your answers…',
  scoreLaterAnswers: "Your score isn't ready yet. Your marks will show in your answers once marking is done.",
  scoreLaterHere: "Your score isn't ready yet. It will show here once marking is done.",
  seeAnswers: 'See my answers',
  back: 'Back',
  allDone: 'All done!',
  answersWithTeacher: 'Your answers are with your teacher.',
  top5: 'Top 5',
  you: 'You',
  youPoints: (score) => `You: ${score} ${pts(score)}`,
  yourAnswer: 'Your answer',
  rightAnswer: 'Right answer',
  noAnswer: 'No answer',
  pointsOf: (earned, max) => `${earned} of ${max} ${pts(max)}`,
  rightWord: 'Right',
  partlyRight: 'Partly right',
  notQuiteWord: 'Not quite',
  waitingMark: 'Waiting for a mark',
  // An answer the AI gave up on (Phase 1.68 design.md §3.2, §3.3): the teacher marks it.
  teacherWillMark: 'Your teacher will mark this',
  teacherChanged: 'Your teacher changed this',
  explanation: 'Why',
  reviewFailed: "Couldn't load your answers. Try again.",
  later: 'Your teacher will share the answers later.',
  homeworkLine: ({ count, deadline, now }) =>
    [
      'Homework',
      `${count} question${count === 1 ? '' : 's'}`,
      deadline ? `due ${formatDate(deadline, { year: 'auto', weekday: true, now })}` : null,
      'you can stop and come back',
    ]
      .filter(Boolean)
      .join(' · '),
  homeworkJoinLine: 'Homework · you can stop and come back',
  dueAt: (when) => `Due ${when}`,
  previous: 'Back',
  next: 'Next',
  allQuestions: 'All questions',
  saved: 'Saved ✓ · you can change it until you hand in',
  savedEarlier: 'Answered earlier ✓ · choose again to change it',
  saving: 'Saving…',
  notSaved: 'Not saved. Try again',
  checkAnswers: 'Check answers',
  answered: 'Answered',
  notAnswered: 'Not answered',
  emptyOnes: (count) => `${count} question${count === 1 ? '' : 's'} not answered yet. Tap one to answer it.`,
  allAnswered: 'Every question has an answer.',
  answerAll: 'Answer every question to hand in.',
  handIn: 'Hand in',
  handInTitle: 'Hand in?',
  handInLine: "You can't change your answers after.",
  keepWorking: 'Keep working',
  handingIn: 'Handing in…',
  // The heading: "Handed in to Ms Patel", or just "Handed in"; the time goes on its own line under it.
  handedIn: (teacher) => `Handed in${teacher ? ` to ${teacher}` : ''}`,
  yourPoints: (score, max) => `You got ${score} of ${max} ${pts(max)}`,
  done: 'Done',
  closedNow: 'This homework has closed. Your saved answers went to your teacher.',
};

// "Fri 14 Nov, 11:52": when it was handed in.
export const handedInWhen = (value, now) => formatDateTime(value, { now });
