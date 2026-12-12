// The new-assessment wizard's rules (Phase 1.59, SOT-4 and SOT-6): its steps, when each may go on, the one line that
// says why "Next" is grey, and whether a reading's model answers came from the paper itself. Plain functions.
// Area: assessments

import { shortList } from '../../utils/shortList.js';

// The wizard's four steps, and the line under each step's title.
export const steps = ['Set up', 'Define', 'Upload answers', 'Review & start'];

export const stepDescriptions = [
  'Name the assessment and choose the students using classes or tags.',
  "Add the blank question paper and, if you have one, the answer key or mark scheme. Students' answers come in the next step.",
  "Add your students' handwritten answer sheets.",
  'Check the details, then start grading. AI marks each answer three times; anything it disagrees on comes to you.',
];

// Start needs a marking scheme for every question (an answer or a rubric), and none from the library.
export const needsScheme = (config) =>
  config?.gradingMode === 'library' ||
  (config?.sections.flatMap((section) => section.questions) || []).some(
    (q) => !String(q.answer || '').trim() && !String(q.rubric || '').trim()
  );

// Whether the question paper and the answer key share a file, by content: both are kept, with a warning.
export async function sameDocument(questionFiles, keyFiles) {
  if (!keyFiles.length) return false;
  const digest = async (file) =>
    Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))).join(',');
  const papers = await Promise.all(questionFiles.map(digest));
  return (await Promise.all(keyFiles.map(digest))).some((hash) => papers.includes(hash));
}

// design.md §5's words.
const UPLOADING = 'Uploading documents…'; // Phase 1.64, D34
const READING = 'Reading your paper… This usually takes a minute or two.';
const DRAFTING = 'Drafting the model answers… This usually takes a minute or two.';
const NO_FILES = 'Add question-paper files to continue.';
const NOT_READ = 'Press Structure assessment first. AI reads the paper and lists its questions for you to check.';
const FILES_CHANGED = 'Press Read again to continue.'; // Phase 1.64, design §3.4
const NO_SHEETS = "Add the students' answer sheets to continue.";
const NO_NAME = "Add the assessment's name to continue.";
const NO_STUDENTS = 'Choose the classes or student groups to continue.';
const NO_NAME_OR_STUDENTS = 'Add a name and choose the students to continue.';

const blank = (value) => !String(value ?? '').trim();
const questionsOf = (config) => (config?.sections || []).flatMap((section) => section.questions || []);

/** Define may go on once the paper has been read and every question has its text and marks. */
export function defineReady(config) {
  return Boolean(config) && questionsOf(config).every((q) => !blank(q.text) && q.maxScore > 0);
}

// Set up may go on with a name and students: chosen ones, or for a retry its class or kept audience.
function setupReady(state, retry) {
  if (blank(state.assessmentName)) return false;
  return retry ? Boolean(state.classId || retry.audience) : Boolean(state.audienceStudents?.length);
}

// Upload answers may go on with at least one student's script.
function scriptsReady(state) {
  if (state.uploadMode === 'batch') return state.answerSheetFiles.length > 0;
  return state.uploadMode === 'manual' && Object.values(state.manualStudentFiles).some((files) => files.length > 0);
}

/**
 * Whether "Next" may go on from `step` (the page's isStepValid). `retry` is null for a new assessment, or, for a
 * retry, `{ ready, audience, scripts }`: the page's retryReady, whether the draft kept its audience, and how many
 * student scripts it has, saved and added. `filesDiffer`: the files differ from the files the questions were read
 * from, so Define waits for Read again (Phase 1.64).
 */
export function stepReady(step, { state, retry = null, filesDiffer = false }) {
  switch (step) {
    case 0:
      return setupReady(state, retry);
    case 1:
      return !filesDiffer && defineReady(state.config);
    case 2:
      return retry ? Boolean(retry.ready) : scriptsReady(state);
    case 3:
      return retry ? Boolean(retry.ready) : true;
    default:
      return true;
  }
}

// Set up: what's missing. A choice that matches no students has its own warning in the audience field, so only a
// choice not yet made counts here.
function setupBlocker(state, retry) {
  const name = blank(state.assessmentName);
  const students = retry ? !state.classId && !retry.audience : !Array.isArray(state.audienceStudents);
  if (name && students) return NO_NAME_OR_STUDENTS;
  if (name) return NO_NAME;
  return students ? NO_STUDENTS : '';
}

// Define: no paper, a paper not read yet, files changed since the reading (then only Read again helps: the questions
// are read-only), or the questions that lack their text or marks, by the label their rows show (the printed label,
// or the question's number).
// A printed label without its own full stop, so "1." reads "Question 1 needs its text." (QA P3-1).
const labelOf = (q, index) => String(q.printedLabel || '').replace(/\.+\s*$/, '') || String(index + 1);

function defineBlocker(state, filesDiffer) {
  if (!state.config) return state.questionFiles.length ? NOT_READ : NO_FILES;
  if (filesDiffer) return FILES_CHANGED;
  const missing = questionsOf(state.config)
    .map((q, index) => ({ label: labelOf(q, index), text: blank(q.text), marks: !(q.maxScore > 0) }))
    .filter((q) => q.text || q.marks);
  if (missing.length > 1) {
    return `${missing.length} questions need their text or marks: ${shortList(missing.map((q) => q.label))}.`;
  }
  const [q] = missing;
  return q ? `Question ${q.label} needs its ${q.text && q.marks ? 'text and marks' : q.text ? 'text' : 'marks'}.` : '';
}

// Upload answers: no scripts yet. A retry whose saved scripts are there but can't all be used shows its own warning
// on each one.
const uploadBlocker = (retry) => (retry?.scripts > 0 ? '' : NO_SHEETS);

/**
 * The line just above "Next" on Set up, Define and Upload answers, saying why it's grey, or '' when it's blue.
 * It's a sentence exactly when Next is disabled (`!stepReady || busy`), except where the page already shows the
 * reason: the audience field's "No students match" warning, and a retry's warning on a saved script it can't use.
 * `drafting` is true while "Draft with AI" runs, and `uploading` while a reading's files upload: while it runs, this is
 * the one working line, never two (Phase 1.64, D34). `filesDiffer` as for stepReady. Review & start has no line: its
 * own progress shows there.
 */
export function stepBlocker(step, { state, retry = null, drafting = false, uploading = false, filesDiffer = false }) {
  if (step > 2) return '';
  if (state.status === 'parsing') return drafting ? DRAFTING : uploading ? UPLOADING : READING;
  // Submitting happens only on Review & start.
  if (state.status === 'submitting' || stepReady(step, { state, retry, filesDiffer })) return '';
  if (step === 0) return setupBlocker(state, retry);
  return step === 1 ? defineBlocker(state, filesDiffer) : uploadBlocker(retry);
}

/**
 * Whether a reading's model answers came from the paper itself (SOT-6, D11): no answer-key file was read, it isn't
 * an AI draft, and at least one model answer was filled. It reads the reading's own result, never the edited config,
 * so the teacher's typing never sets it off.
 */
export function answersFromPaper(result) {
  const review = result?.extractionReview;
  if (!review || review.answerKeyDocumentType || result.referenceStatus) return false;
  return questionsOf(result).some((q) => !blank(q.answer));
}
