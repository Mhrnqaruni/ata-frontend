// The words for removing students (Phase 1.63 R2, design.md §3.3–3.5 and §5.2): the selection bar, the class-removal
// confirmation, the Delete for good dialog with every reason, and the messages. Pure, so tested (studentRemoval).
// Area: academics

export const MAX_SELECTED = 200; // the removal routes take 1–200 ids (SOT-7)

const number = (n) => n.toLocaleString('en-GB');
export const studentsWord = (n) => `${number(n)} ${n === 1 ? 'student' : 'students'}`;

export const REMOVAL = {
  selectAll: 'Select all',
  selected: (n) => `${number(n)} selected`,
  selectedBar: 'Selected students',
  removeFromClass: 'Remove from class',
  deleteForGood: 'Delete for good',
  clearSelection: 'Clear selection',
  tooMany: 'Select up to 200 at a time',
  selectOne: (name) => `Select ${name}`,
  removeOne: (name) => `Remove ${name} from this class`,
  removed: (n, className) => `Removed ${studentsWord(n)} from ${className}.`,
  removing: 'Removing…',
  removeFailed: "Couldn't remove the students. Try again.",
  changed: 'Some of these students have changed since the page opened. Refresh and try again.',
  checking: (n) => `Checking ${studentsWord(n)}…`,
  checkFailed: "Couldn't check these students.",
  tryAgain: 'Try again',
  forGood: "They leave your account and all their classes. This can't be undone.",
  stayTicked: 'They stay ticked, so you can remove them from this class instead.',
  deleting: 'Deleting…',
  deleteFailed: "Couldn't delete the students. Try again.",
  cancel: 'Cancel',
  close: 'Close',
};

// "Ben Sample, Eli Mock and Gus Unmatched".
export const joinAnd = (items) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

// Up to 3 names, then "and N more" (the class confirmation names who leaves).
const someNames = (names) =>
  names.length <= 3 ? joinAnd(names) : `${names.slice(0, 3).join(', ')} and ${number(names.length - 3)} more`;

// In name order, so a teacher can check a list before it changes.
export const byName = (students) => [...students].sort((a, b) => a.name.localeCompare(b.name, 'en-GB'));

/**
 * The class-removal confirmation's title and text (§3.5a), worded for the space: in an organisation a student in no
 * class is hidden from everyone, so "stays in your student list" would be false there (Q2-4).
 */
export function classRemovalWords(students, className, inOrganization) {
  const names = byName(students).map((student) => student.name);
  const one = names.length === 1;
  const who = someNames(names);
  const title = `Remove ${one ? names[0] : studentsWord(names.length)} from ${className}?`;
  if (!inOrganization) {
    const stay = one ? 'stays' : 'stay';
    return {
      title,
      text: `${who} ${stay} in your student list with their marks and quiz answers. You can add them back to this class at any time.`,
    };
  }
  const hidden = one
    ? 'leaves this class. If they are in no other class, they will be hidden'
    : 'leave this class. Anyone who is in no other class will be hidden';
  return {
    title,
    text: `${who} ${hidden} from every list in your organisation, with their marks kept. For a wrong list, use Delete for good.`,
  };
}

// The check's reason codes in their words (SOT-7), in this order, so the "has" words sit together.
const REASONS = [
  ['marks', 'has marks'],
  ['quiz_answers', 'has quiz answers'],
  ['parent_link', 'is linked to a parent'],
  ['shared', "is in another teacher's class"],
  ['other_class', 'is in another of your classes'],
];
const UNEXPECTED = "couldn't be deleted"; // `other`, or a code this page doesn't know (Q2-24: no "try again")

/** Every reason, joined with "and", with a repeated "has" dropped: "has marks and quiz answers". */
export function reasonWords(codes = []) {
  const words = REASONS.filter(([code]) => codes.includes(code)).map(([, word]) => word);
  if (!words.length) return UNEXPECTED;
  return words
    .map((word, i) => (i && word.startsWith('has ') && words[i - 1].startsWith('has ') ? word.slice(4) : word))
    .join(' and ');
}

/**
 * The Delete for good dialog's words (§3.5b) from the check's answer: who goes, by every name, and who stays, each
 * with every reason. `students` are the ticked ones; `classPage` adds the line about the ticks that stay.
 */
export function deleteWords(students, check, classPage) {
  const keptIds = new Set((check.kept || []).map((item) => String(item.id)));
  const going = byName(students.filter((student) => !keptIds.has(String(student.id))));
  const named = Object.fromEntries(students.map((student) => [String(student.id), student.name]));
  const kept = byName((check.kept || []).map((item) => ({ ...item, name: item.name || named[String(item.id)] || '' })));
  const past = check.named_in_past || 0;
  let title = `Delete ${going.length === 1 ? going[0]?.name : studentsWord(going.length)} for good?`;
  if (!going.length)
    title =
      kept.length === 1 ? `${kept[0].name} can't be deleted` : `These ${number(kept.length)} students can't be deleted`;
  let pastLine = null;
  if (past > 0) {
    pastLine =
      going.length === 1 ? `${going[0].name} is named` : `${number(past)} of them ${past === 1 ? 'is' : 'are'} named`;
    pastLine += ' in past assessments or quizzes, which will still list them as absent.';
  }
  return {
    allKept: !going.length,
    title,
    names: going.length ? `${joinAnd(going.map((student) => student.name))}.` : null,
    pastLine,
    keptHeading: kept.length ? `${number(kept.length)} can't be deleted` : null,
    keptLines: kept.map((item) => ({ id: item.id, words: `${item.name} · ${reasonWords(item.reasons)}` })),
    classLine: classPage && kept.length ? REMOVAL.stayTicked : null,
    button: `Delete ${studentsWord(going.length)}`,
  };
}

// The title while the check runs: the ticked count, as the teacher asked.
export const checkingTitle = (students) =>
  `Delete ${students.length === 1 ? students[0].name : studentsWord(students.length)} for good?`;

/** "Deleted 11 students. 3 stayed." from `/remove`'s answer, which wins over the check's (SOT-3). */
export function doneWords({ removed = 0, kept = [] }) {
  return `Deleted ${studentsWord(removed)}.${kept.length ? ` ${number(kept.length)} stayed.` : ''}`;
}

// A refused call in words: a 404 means the list changed since the page opened (Q1-23); anything else, the fallback.
export const failureWords = (error, fallback) => (error?.status === 404 ? REMOVAL.changed : fallback);
