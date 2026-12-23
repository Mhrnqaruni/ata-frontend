// The new-assessment wizard's rules (Phase 1.59, SOT-4 and SOT-6): the line above "Next" shows exactly when Next is
// grey, with design.md §5's words on Set up, Define and Upload answers; and when a reading's answers came from the paper.
// Area: assessments
import test from 'node:test';
import assert from 'node:assert/strict';
import { initialStateV2 } from '../src/pages/assessments/NewAssessmentV2.state.js';
import {
  answersFromPaper,
  defineReady,
  needsScheme,
  sameDocument,
  stepBlocker,
  stepReady,
} from '../src/areas/assessments/wizardRules.js';
import { shortList } from '../src/utils/shortList.js';

const file = { name: 'paper.pdf', size: 10 };
const question = (extra = {}) => ({
  id: `q${Math.random()}`,
  text: 'Simplify 6/8.',
  maxScore: 2,
  answer: '',
  ...extra,
});
// Two sections, so a question's number counts across them, as its row shows it.
const config = (questions) => ({
  sections: [
    { id: 's1', title: 'A', questions: questions.slice(0, 2) },
    { id: 's2', title: 'B', questions: questions.slice(2) },
  ],
});
const wizard = (extra = {}) => ({ ...initialStateV2, ...extra });
const busy = (state) => state.status === 'parsing' || state.status === 'submitting';

test('the grid: a line shows exactly when Next is grey, apart from the two reasons the page already shows', () => {
  const configs = [
    null,
    config([question(), question(), question()]),
    config([question(), question({ text: ' ' })]),
    config([question({ maxScore: 0 })]),
    config([question({ text: '', maxScore: '' })]),
    config([question({ text: '' }), question({ text: '' }), question({ maxScore: 0 }), question({ maxScore: 0 })]),
  ];
  const uploads = [
    { uploadMode: 'batch', answerSheetFiles: [] },
    { uploadMode: 'batch', answerSheetFiles: [file] },
    { uploadMode: 'manual', manualStudentFiles: {} },
    { uploadMode: 'manual', manualStudentFiles: { a: [] } },
    { uploadMode: 'manual', manualStudentFiles: { a: [file] } },
  ];
  const retries = [
    null,
    { ready: true, audience: true, scripts: 1 },
    { ready: false, audience: true, scripts: 0 },
    { ready: false, audience: false, scripts: 2 },
  ];
  let checked = 0;
  for (const step of [0, 1, 2])
    for (const status of ['setup', 'parsing', 'reviewing'])
      for (const assessmentName of ['', '  ', 'Fractions'])
        for (const audienceStudents of [null, [], [{ id: 's1' }]])
          for (const questionFiles of [[], [file]])
            for (const conf of configs)
              for (const upload of uploads)
                for (const retry of retries)
                  for (const [drafting, filesDiffer] of [
                    [false, false],
                    [true, false],
                    [false, true],
                  ]) {
                    const state = wizard({
                      status,
                      assessmentName,
                      audienceStudents,
                      questionFiles,
                      config: conf,
                      ...upload,
                    });
                    const context = { state, retry, drafting, filesDiffer };
                    const disabled = !stepReady(step, context) || busy(state);
                    // Shown by the page itself: "No students match" in the audience field, and a retry's warning
                    // on a saved script it can't use.
                    const shownElsewhere =
                      !busy(state) &&
                      ((step === 0 && !retry && assessmentName.trim() && Array.isArray(audienceStudents)) ||
                        (step === 2 && retry && !retry.ready && retry.scripts > 0));
                    assert.equal(Boolean(stepBlocker(step, context)), disabled && !shownElsewhere);
                    checked += 1;
                  }
  assert.equal(checked, 3 * 3 * 3 * 3 * 2 * 6 * 5 * 4 * 3);
});

test('Set up names what is missing, and leaves an empty match to the audience field', () => {
  const blocker = (extra, retry = null) => stepBlocker(0, { state: wizard(extra), retry });
  assert.equal(
    blocker({ assessmentName: '', audienceStudents: null }),
    'Add a name and choose the students to continue.'
  );
  assert.equal(
    blocker({ assessmentName: ' ', audienceStudents: [{ id: 's1' }] }),
    "Add the assessment's name to continue."
  );
  assert.equal(blocker({ assessmentName: '', audienceStudents: [] }), "Add the assessment's name to continue.");
  assert.equal(
    blocker({ assessmentName: 'Fractions', audienceStudents: null }),
    'Choose the classes or student groups to continue.'
  );
  assert.equal(blocker({ assessmentName: 'Fractions', audienceStudents: [] }), '');
  assert.equal(blocker({ assessmentName: 'Fractions', audienceStudents: [{ id: 's1' }] }), '');
  assert.equal(
    blocker({ assessmentName: '' }, { ready: true, audience: true }),
    "Add the assessment's name to continue."
  );
  assert.equal(blocker({ assessmentName: 'Fractions', classId: 'c1' }, { ready: true, audience: false }), '');
});

test('Define before a reading: no paper, a paper not read, a reading or a restore running, a failed reading', () => {
  const blocker = (extra, drafting = false) => stepBlocker(1, { state: wizard(extra), drafting });
  assert.equal(blocker({}), 'Add question-paper files to continue.');
  assert.equal(
    blocker({ questionFiles: [file] }),
    'Press Structure assessment first. AI reads the paper and lists its questions for you to check.'
  );
  assert.equal(
    blocker({ questionFiles: [file], status: 'parsing' }),
    'Reading your paper… This usually takes a minute or two.'
  );
  // A restore running: the files come back with the saved reading, still parsing.
  assert.equal(
    blocker({ questionFiles: [], status: 'parsing' }),
    'Reading your paper… This usually takes a minute or two.'
  );
  // After PARSE_FAILURE the files stay and there are no questions: press it again.
  assert.equal(
    blocker({ questionFiles: [file], status: 'setup', error: 'Reading failed.' }),
    'Press Structure assessment first. AI reads the paper and lists its questions for you to check.'
  );
});

// Phase 1.64, D34: while a reading runs, one working line: the upload first, then the reading, never both.
test('Define while the files upload says so, then that the paper is being read', () => {
  const state = wizard({ questionFiles: [file], status: 'parsing' });
  assert.equal(stepBlocker(1, { state, uploading: true }), 'Uploading documents…');
  assert.equal(stepBlocker(1, { state, uploading: false }), 'Reading your paper… This usually takes a minute or two.');
  const read = wizard({ questionFiles: [file], config: config([question()]), status: 'reviewing' });
  assert.equal(stepBlocker(1, { state: read, uploading: true }), '', 'only while it runs');
});

// Phase 1.64, design §3.4: after a file change the questions are read-only, so only Read again helps.
test('Define while the files differ from the files that were read: Next waits, with "Press Read again to continue."', () => {
  const state = wizard({ questionFiles: [file], config: config([question()]), status: 'reviewing' });
  assert.equal(stepReady(1, { state, filesDiffer: true }), false);
  assert.equal(stepBlocker(1, { state, filesDiffer: true }), 'Press Read again to continue.');
  const gaps = wizard({ ...state, config: config([question({ text: '' })]) });
  assert.equal(stepBlocker(1, { state: gaps, filesDiffer: true }), 'Press Read again to continue.', 'before the gaps');
  const running = { ...state, status: 'parsing' };
  assert.equal(stepBlocker(1, { state: running, filesDiffer: true, uploading: true }), 'Uploading documents…');
  assert.equal(stepReady(1, { state, filesDiffer: false }), true, 'the same files again: Next goes on');
  assert.equal(stepBlocker(1, { state, filesDiffer: false }), '');
});

test('Define while "Draft with AI" runs keeps the old questions and says it is drafting', () => {
  const state = wizard({ questionFiles: [file], config: config([question()]), status: 'parsing' });
  assert.equal(
    stepBlocker(1, { state, drafting: true }),
    'Drafting the model answers… This usually takes a minute or two.'
  );
  assert.equal(stepBlocker(1, { state, drafting: false }), 'Reading your paper… This usually takes a minute or two.');
});

test('Define after a reading names the questions that lack their text or marks, by the label their rows show', () => {
  const blocker = (questions) => stepBlocker(1, { state: wizard({ config: config(questions), status: 'reviewing' }) });
  assert.equal(blocker([question(), question({ text: '' })]), 'Question 2 needs its text.');
  assert.equal(blocker([question(), question(), question({ maxScore: 0 })]), 'Question 3 needs its marks.');
  assert.equal(blocker([question({ text: ' ', maxScore: null })]), 'Question 1 needs its text and marks.');
  assert.equal(blocker([question({ printedLabel: '1(a)', maxScore: 0 })]), 'Question 1(a) needs its marks.');
  assert.equal(
    blocker([question({ text: '' }), question(), question({ maxScore: 0 })]),
    '2 questions need their text or marks: 1 and 3.'
  );
  const four = [
    question({ text: '' }),
    question({ text: '' }),
    question({ maxScore: 0 }),
    question({ printedLabel: '4b', text: '' }),
  ];
  assert.equal(blocker(four), '4 questions need their text or marks: 1, 2, 3 and 1 more.');
  assert.equal(blocker([question(), question()]), '');
  // QA P3-1: a printed label's own full stop goes.
  assert.equal(blocker([question({ printedLabel: '1.', text: '' })]), 'Question 1 needs its text.');
  assert.equal(
    blocker([question({ printedLabel: '1.', text: '' }), question({ printedLabel: '2.', maxScore: 0 })]),
    '2 questions need their text or marks: 1 and 2.'
  );
  assert.equal(blocker([question({ printedLabel: '.', text: '' })]), 'Question 1 needs its text.');
  // The word "Question" once only, and two sections that both start at 1 count on (Phase 1.70's follow-up, A2).
  assert.equal(blocker([question({ printedLabel: 'Question 4', maxScore: 0 })]), 'Question 4 needs its marks.');
  assert.equal(
    blocker([question({ printedLabel: 'A/Q1' }), question({ printedLabel: 'B/Q1', maxScore: 0 })]),
    'Question 2 needs its marks.'
  );
});

test('defineReady is the button rule: a reading, and every question with its text and marks', () => {
  assert.equal(defineReady(null), false);
  assert.equal(defineReady(config([question(), question({ maxScore: '3' })])), true);
  assert.equal(defineReady(config([question({ text: '' })])), false);
  assert.equal(defineReady(config([question({ maxScore: 0 })])), false);
  assert.equal(defineReady({ sections: [] }), true);
});

test("Upload answers asks for the students' answer sheets, in both modes and for a retry with none", () => {
  const line = "Add the students' answer sheets to continue.";
  const blocker = (extra, retry = null) => stepBlocker(2, { state: wizard(extra), retry });
  assert.equal(blocker({ uploadMode: 'batch' }), line);
  assert.equal(blocker({ uploadMode: 'batch', answerSheetFiles: [file] }), '');
  assert.equal(blocker({ uploadMode: 'manual', manualStudentFiles: { a: [], b: [] } }), line);
  assert.equal(blocker({ uploadMode: 'manual', manualStudentFiles: { a: [file] } }), '');
  assert.equal(blocker({}, { ready: false, audience: true, scripts: 0 }), line);
  assert.equal(blocker({}, { ready: false, audience: true, scripts: 3 }), '');
  assert.equal(blocker({}, { ready: true, audience: true, scripts: 3 }), '');
});

test('stepReady keeps the page’s rules for a retry and for Review & start', () => {
  const state = wizard({ assessmentName: 'Fractions', classId: '', audienceStudents: null });
  assert.equal(stepReady(0, { state, retry: { ready: true, audience: true } }), true);
  assert.equal(stepReady(0, { state, retry: { ready: true, audience: false } }), false);
  assert.equal(stepReady(0, { state: { ...state, classId: 'c1' }, retry: { ready: false, audience: false } }), true);
  assert.equal(stepReady(3, { state }), true);
  assert.equal(stepReady(3, { state, retry: { ready: false } }), false);
  assert.equal(stepReady(2, { state: wizard({ uploadMode: 'other' }) }), false);
  assert.equal(stepBlocker(3, { state: wizard() }), '');
});

test('answersFromPaper: no key with answers read; not without answers, with a key, or for an AI draft', () => {
  const reading = (questions, review = {}, extra = {}) => ({
    ...config(questions),
    extractionReview: { questionDocumentType: 'mixed', answerKeyDocumentType: null, issues: [], ...review },
    ...extra,
  });
  assert.equal(answersFromPaper(reading([question(), question({ answer: 'x = 4' })])), true);
  assert.equal(answersFromPaper(reading([question({ answer: '' }), question({ answer: '  ' })])), false);
  assert.equal(answersFromPaper(reading([question({ answer: 'x = 4' })], { answerKeyDocumentType: 'printed' })), false);
  assert.equal(
    answersFromPaper(reading([question({ answer: 'x = 4' })], {}, { referenceStatus: 'draft_ready' })),
    false
  );
  assert.equal(answersFromPaper({ ...config([question({ answer: 'x = 4' })]) }), false);
  assert.equal(answersFromPaper(null), false);
});

test('shortList joins up to three names, then counts the rest', () => {
  assert.equal(shortList([]), '');
  assert.equal(shortList(['a']), 'a');
  assert.equal(shortList(['a', 'b']), 'a and b');
  assert.equal(shortList(['a', 'b', 'c']), 'a, b and c');
  assert.equal(shortList(['a', 'b', 'c', 'd', 'e']), 'a, b, c and 2 more');
});

test('Start needs a marking scheme: an answer or a rubric for every question, and none from the library', () => {
  const config = (questions, extra = {}) => ({ sections: [{ id: 's1', questions }], ...extra });
  assert.equal(needsScheme(config([{ answer: '42' }, { rubric: 'Any gas' }])), false);
  assert.equal(needsScheme(config([{ answer: '42' }, { answer: '  ', rubric: '' }])), true);
  assert.equal(needsScheme(config([{ answer: '42' }], { gradingMode: 'library' })), true);
  assert.equal(needsScheme(null), false, 'nothing read yet: Start is grey anyway');
});

test('the same file in both groups is found by its content, whatever its name', async () => {
  const file = (text, name) => new File([text], name, { type: 'application/pdf' });
  assert.equal(await sameDocument([file('paper', 'q.pdf')], [file('paper', 'key.pdf')]), true);
  assert.equal(await sameDocument([file('paper', 'q.pdf')], [file('answers', 'q.pdf')]), false);
  assert.equal(await sameDocument([file('paper', 'q.pdf')], []), false, 'no answer key');
});
