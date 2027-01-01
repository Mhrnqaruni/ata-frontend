// The Quick and review screens rendered to HTML from the real components: the upload panel, the one ask and the
// failed state (Phase 1.33 S2.4), the held questions and the AI-written key (S2.5), the review notes (S3.3), the
// wizard's reading summary with its answers-from-the-paper warning (Phase 1.59, SOT-6), and Define's fewer words: the
// drop areas and the question rows (Phase 1.64, R5), and their labels (Phase 1.70's follow-up, A2).
// Area: assessments
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import React from 'react';
import ReactDOMServer from 'react-dom/server';

// Bundle the components with MUI, but share this React, so the hooks see one copy.
const dir = await mkdtemp(path.join(process.cwd(), '.quick-pages-test-'));
after(() => rm(dir, { recursive: true, force: true }));
const outfile = path.join(dir, 'runtime.mjs');
await build({
  stdin: {
    contents: `export { QuickUploadPanel, QuickProgress, QuickSchemeReview } from './src/components/assessments/QuickAssessmentParts.jsx';
export { default as QuickPaperAsk, QuickPaperSkip } from './src/areas/assessments/QuickPaperAsk.jsx';
export { default as HeldQuestionsAlert } from './src/areas/assessments/HeldQuestionsAlert.jsx';
export { AnswerKeyNote } from './src/areas/assessments/QuickAnswerKey.jsx';
export { default as HeldReason, reasonFromFeedback } from './src/areas/assessments/HeldReason.jsx';
export { default as AgreementHint } from './src/areas/assessments/AgreementHint.jsx';
export { default as CheckNotices } from './src/areas/assessments/CheckNotices.jsx';
export { default as OrderedDocumentUploader } from './src/components/assessments/uploader/OrderedDocumentUploader.jsx';
export { default as StructureReviewer } from './src/components/assessments/uploader/StructureReviewer.jsx';
export { default as QuestionMap } from './src/components/review/QuestionMap.jsx';
export { MemoryRouter } from 'react-router-dom';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  jsx: 'automatic',
  mainFields: ['module', 'main'],
  external: ['react', 'react-dom', 'react/*', 'react-dom/*'],
  loader: { '.css': 'empty' },
  define: { 'import.meta.env.VITE_API_BASE_URL': '"http://offline.invalid"' }, // the answer key's service
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  plugins: [
    {
      // Each icon's own file is CommonJS, which Node's rules import as an object; its ESM copy is the component.
      name: 'esm-icons',
      setup(build) {
        build.onResolve({ filter: /^@mui\/icons-material\/\w+$/ }, ({ path: icon, kind, resolveDir }) =>
          build.resolve(icon.replace('icons-material/', 'icons-material/esm/'), { kind, resolveDir })
        );
      },
    },
    {
      // The cost line reads the signed-in plan (costLine.test.mjs tests its words); here a stand-in only shows where it sits.
      name: 'cost-line-stand-in',
      setup(build) {
        build.onResolve({ filter: /\/CostLine$/ }, () => ({ path: 'CostLine', namespace: 'stand-in' }));
        build.onLoad({ filter: /.*/, namespace: 'stand-in' }, () => ({
          contents:
            "import React from 'react'; export default ({ kind }) => React.createElement('i', { 'data-cost': kind });",
          resolveDir: process.cwd(),
        }));
      },
    },
  ],
  outfile,
  logLevel: 'error',
});
const {
  QuickUploadPanel,
  QuickProgress,
  QuickPaperAsk,
  QuickPaperSkip,
  QuickSchemeReview,
  HeldQuestionsAlert,
  AnswerKeyNote,
  HeldReason,
  reasonFromFeedback,
  AgreementHint,
  CheckNotices,
  OrderedDocumentUploader,
  StructureReviewer,
  QuestionMap,
  MemoryRouter,
} = await import(pathToFileURL(outfile));

const markup = (component, props) => ReactDOMServer.renderToStaticMarkup(React.createElement(component, props));
// The page's words in reading order, without markup or the styles MUI writes inline.
const text = (html) =>
  html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');
const words = (component, props) => text(markup(component, props));
const none = { students: [], questions: [], keys: [] };
const sheets = { ...none, students: [{ name: 'sheets.pdf', size: 2048 }] };
const panel = (files, reviewBeforeGrading) => ({
  files,
  pick: () => () => {},
  settings: { assessmentName: 'Quick', classId: '', reviewBeforeGrading },
  setSettings() {},
  classes: [],
  busy: false,
  start() {},
});

test('the upload panel needs only answer sheets, with the paper and key as Optional extras under the limits', () => {
  const page = words(QuickUploadPanel, panel(none, false));
  assert.match(
    page,
    /Up to 50 files, 100 pages and 50 MB Question paper and answer key Optional If you have them, they make the marks more accurate\./
  );
  assert.match(page, /Add answer key Answer key or mark scheme · PDF or images/);
  assert.match(page, /No class · Grade automatically Optional/);
  assert.match(page, /Check the answer key first Grading waits until you’ve checked it\./);
  assert.match(page, /Add answer sheets to get started\./);
  assert.doesNotMatch(page, /Sources added|marking scheme|pause if anything/);
  assert.doesNotMatch(markup(QuickUploadPanel, panel(none, false)), /File requirements and how grading works/);
});

test('Quick shows its cost as "At least …" from the answer sheets, beside Start grading (D25)', () => {
  const html = markup(QuickUploadPanel, panel(sheets, false)).replace(/<style[^>]*>[\s\S]*?<\/style>/g, '');
  assert.match(html, /<i data-cost="atLeast"><\/i><button[^>]*>Start grading/);
});

test('the upload note appears only when the answer key is checked first', () => {
  assert.match(words(QuickUploadPanel, panel(sheets, true)), /You’ll check the answer key before grading\./);
  assert.doesNotMatch(words(QuickUploadPanel, panel(sheets, false)), /You’ll check|We’ll pause/);
});

test('the one ask asks for the question paper, says the sheets are kept, and offers the answer key as optional', () => {
  const ask = words(QuickPaperAsk, { files: none, pick: () => () => {}, busy: false });
  assert.match(
    ask,
    /Add the question paper The answer sheets seem to show the answers but not the questions, so they can’t be marked yet\. Your answer sheets are saved\. Choose the question paper/
  );
  assert.doesNotMatch(ask, /Marking carries on/); // choosing a file sends nothing (design review B1)
  assert.match(ask, /Choose the question paper PDF or images Browse files/);
  assert.match(ask, /Answer key \(optional\) Add answer key Answer key or mark scheme · PDF or images/);
});

test('a preparation that couldn’t finish shows its job’s reference', () => {
  const record = { id: '0a1b2c3d4e5f60718293a4b5c6d7e8f9', status: 'failed', stage: null, clock: null };
  assert.match(words(QuickProgress, { record, running: false, message: 'm' }), /Reference: 0A1B-2C3D/);
  assert.doesNotMatch(words(QuickProgress, { record: { ...record, status: 'running' }, running: true }), /Reference/);
});

// S2.5: the results page.
const heldQuestion = (n, extra = {}) => ({
  questionId: `q${n}`,
  printedLabel: `01.${n}`,
  maxScore: 1,
  reason: 'Figure 2 is missing from the question paper (copyright notice)',
  kind: 'figure',
  markedByHand: 0,
  students: 30,
  nextEntityId: `student-${n}`,
  ...extra,
});
const results = (held) =>
  markup(MemoryRouter, { children: React.createElement(HeldQuestionsAlert, { jobId: 'job-1', held }) });

test('a held question shows its label, marks and reason, and Mark by hand opens the next student on it', () => {
  const html = results([heldQuestion(7, { markedByHand: 3 })]);
  assert.match(
    text(html),
    /1 question still needs marking Question 01\.7 · 1 mark — Figure 2 is missing from the question paper \(copyright notice\)\. Marked by hand for 3 of 30 students\. Mark by hand/
  );
  assert.match(html, /href="\/assessments\/job-1\/review\/student-7\?question=q7"/);
  assert.doesNotMatch(text(html), /Leave it out|Add the figure/);
  assert.equal(results([]), '');
});

// Phase 1.54, #138: the title says what was left until a hand mark is made, then what still needs marking.
test('the held alert’s title keeps its words until a question has a hand mark, then says what still needs marking', () => {
  const said = (held) => text(results(held));
  assert.match(said([heldQuestion(7)]), /1 question wasn't marked Question 01\.7/);
  assert.match(said([1, 2].map((n) => heldQuestion(n))), /2 questions weren't marked Question 01\.1/);
  assert.match(said([heldQuestion(7, { markedByHand: 1 })]), /1 question still needs marking Question 01\.7/);
  const mixed = said([heldQuestion(1), heldQuestion(2, { markedByHand: 2 })]);
  assert.match(mixed, /2 questions still need marking Question 01\.1/);
  assert.doesNotMatch(mixed, /weren't marked|wasn't marked/);
});

test('Mark by hand is an outlined button, and Show all stays a text button', () => {
  const html = results([1, 2, 3, 4].map((n) => heldQuestion(n)));
  assert.match(html, /<a [^>]*MuiButton-outlined[^>]*>Mark by hand/);
  assert.doesNotMatch(html, /MuiButton-text[^>]*>Mark by hand/);
  assert.match(html, /<button [^>]*MuiButton-text[^>]*>Show all 4 questions/);
});

test('more than 3 held questions show the first 3, then Show all', () => {
  const page = text(results([1, 2, 3, 4].map((n) => heldQuestion(n, { maxScore: 2 }))));
  assert.match(page, /4 questions weren't marked Question 01\.1 · 2 marks/);
  assert.match(page, /01\.3 · 2 marks/);
  assert.doesNotMatch(page, /01\.4/);
  assert.match(page, /Show all 4 questions/);
});

test('the subtitle says who wrote the answer key, with View answer key', () => {
  const note = (answerKey) => words(AnswerKeyNote, { answerKey, onView() {} });
  assert.match(note({ writtenByAI: 58, total: 58 }), /Answer key written by the AI View answer key/);
  assert.match(
    note({ writtenByAI: 12, total: 58 }),
    /Answer key for 12 of 58 questions written by the AI View answer key/
  );
});

test('the read-only answer key tags who wrote each answer, shows a held reason and offers no editing', () => {
  const question = (id, provenance, mode = 'criteria') => ({
    id,
    text: `Question ${id}`,
    maxScore: 1,
    answer: `Answer ${id}`,
    rubric: `1 marks: ${id}`,
    markingBasis: { mode, provenance, criteria: [] },
  });
  const config = {
    sections: [{ questions: [question('q7', 'generated', 'unresolved'), question('q8', 'teacher_key')] }],
  };
  const held = { q7: 'Figure 2 is missing from the question paper (copyright notice)' };
  const html = markup(QuickSchemeReview, { config, held });
  assert.match(
    text(html),
    /Question 1 Written by the AI .*Not marked\. Figure 2 is missing from the question paper \(copyright notice\)\./
  );
  assert.doesNotMatch(text(html), /Edit question|Check the answer key Written/);
  const editorHtml = markup(QuickSchemeReview, { config, held: {}, changeQuestion() {} });
  const editor = text(editorHtml);
  assert.match(editor, /Check the answer key Written by the AI\. Edit anything before grading\./);
  assert.doesNotMatch(editor, /Not marked|From your answer key/);
  // Read-only, the key is text, not fields: marks in the heading, the answer and criteria under small labels
  // (design review B3). The editor keeps its fields.
  assert.match(text(html), /Question 1 Written by the AI 1 mark /);
  assert.match(text(html), /Expected answer Answer q7 .*Marking criteria 1 marks: q7/);
  assert.doesNotMatch(html, /<input|<textarea/);
  assert.match(editorHtml, /<input/);
});

// S2.4 follow-up, the SOT's decision 10.
test('without the paper, the ask offers to go on, for sheets that show the questions', () => {
  assert.match(
    words(QuickPaperSkip, { busy: false, onSkip() {} }),
    /^ ?Continue without the question paper Only if the answer sheets show the questions\. ?$/
  );
  assert.match(markup(QuickPaperSkip, { busy: true, onSkip() {} }), /disabled=""/);
});

// S3.3: the review page's notes.
test('a mark 2 of the 3 markings gave says so, with the other marking behind "Why {n}?"', () => {
  const note = (agreement, grade = 1) => words(AgreementHint, { agreement, grade });
  assert.match(
    note({ agreeing: 2, of: 3, otherMark: 3, otherReason: 'Credits the method.' }),
    /^ ?2 of the 3 AI markings gave 1\. The other gave 3\. Why 3\? ?$/
  );
  // A marking that gave no mark says so, and with no reason there's nothing to open.
  assert.match(
    note({ agreeing: 2, of: 3, otherMark: null, otherReason: '' }, 1.0),
    /^ ?2 of the 3 AI markings gave 1\. The other gave no mark\. ?$/
  );
});

test('a held answer says why it has no mark, once', () => {
  assert.match(
    words(HeldReason, { reason: 'The script describes a drawing instead of showing it.' }),
    /^ ?Not marked\. The script describes a drawing instead of showing it\. ?$/
  );
});

test('a result held before Phase 1.33 shows the reason its feedback kept, without "Needs review: "', () => {
  const kept = 'Needs review: the three AI markings didn’t agree, so no mark was published.';
  assert.equal(reasonFromFeedback(kept), 'the three AI markings didn’t agree, so no mark was published.');
  assert.equal(
    reasonFromFeedback('One of the AI readings couldn’t be checked.'),
    'One of the AI readings couldn’t be checked.'
  );
  assert.equal(reasonFromFeedback(null), '');
});

test('the held alert names the question once, though its reason starts with the label', () => {
  const page = text(
    results([heldQuestion(7, { reason: '01.7: Figure 2 on page 6 is replaced by a copyright notice.' })])
  );
  assert.match(page, /01\.7 · 1 mark — Figure 2 on page 6 is replaced by a copyright notice\./);
  assert.doesNotMatch(page, /01\.7: Figure/);
});

// The human's own paper, 22 December 2026: its labels say "Question 1" to "Question 5", and lay over the text.
const paper = (...printed) => ({
  sections: [
    {
      id: 's1',
      title: 'A',
      questions: printed.map((printedLabel, i) => ({
        id: `q${i}`,
        printedLabel,
        text: `Text ${i}.`,
        maxScore: 2,
        answer: 'Yes.',
      })),
    },
  ],
});
const review = (config) => markup(StructureReviewer, { config, dispatch() {}, disabled: false, reading: null });

// Phase 1.70's follow-up, A3: one gap, one box, in the page's own words (design.md §2.2).
const drafted = { answer: '3', rubric: '4 marks: finds 3', markingBasis: { provenance: 'generated' } };
const given = { answer: '3', rubric: '' };
const empty = { answer: '', rubric: '' };
const notices = (has, { key = 'printed', issues = [], ...extra } = {}) => {
  const questions = has.map((what, i) => ({ id: `q${i}`, printedLabel: `Question ${i + 1}`, maxScore: 2, ...what }));
  const config = { sections: [{ questions }], extractionReview: { answerKeyDocumentType: key, issues }, ...extra };
  return words(CheckNotices, { config, reading: config, onDraft() {} }).trim();
};
const keyNote = { questionId: null, field: 'structure', document: 'answer_key', note: 'The steps are missing.' };

test('the AI wrote what the key lacks: one box says which questions, why, and what to do', () => {
  assert.equal(
    notices([drafted, drafted, drafted], { issues: [keyNote] }),
    'Your answer key has no answers The AI wrote all 3 answers, each with its marking scheme. Check them below. If pages are missing, add them with “Add or change files”. The AI noted: The steps are missing.'
  );
  assert.equal(
    notices([given, drafted, drafted, given]),
    'Your answer key has no answers for questions 2 and 3 The AI wrote them, each with its marking scheme. Check them below. If pages are missing, add them with “Add or change files”.'
  );
  assert.equal(
    notices([given, drafted]),
    'Your answer key has no answer for question 2 The AI wrote it, with its marking scheme. Check it below. If a page is missing, add it with “Add or change files”.'
  );
  assert.match(notices([drafted]), /^Your answer key has no answer The AI wrote it,/);
  assert.equal(notices([given, given]), '');
});

test('without a key the AI says what it wrote, and nothing is missing', () => {
  const wrote = (...has) => notices(has, { key: null, referenceStatus: 'draft_ready' });
  assert.equal(
    wrote(drafted, drafted),
    'The AI wrote the answers and marking schemes. Check them below before you go on.'
  );
  assert.equal(
    wrote(drafted, given, drafted),
    'The AI wrote the answers and marking schemes for questions 1 and 3. Check them below before you go on.'
  );
  assert.equal(
    wrote(given, drafted),
    'The AI wrote the answer and marking scheme for question 2. Check it below before you go on.'
  );
});

test('a question with nothing to mark by has its box with "Draft with AI", which says if the AI has tried', () => {
  assert.equal(
    notices([given, empty]),
    'Question 2 needs a model answer or marking scheme Type it in below, or let the AI write it. Draft with AI'
  );
  const tried = { referenceStatus: 'needs_review' };
  assert.equal(
    notices([empty, given, empty], tried),
    "Questions 1 and 3 need a model answer or marking scheme The AI couldn't write them. Type them in below (a short answer is enough), or let the AI try again. Draft with AI"
  );
});

test('the AI said why it left a question empty: the box names one reason and the way out, not "try again"', () => {
  const tried = { referenceStatus: 'needs_review' };
  const why = {
    questionId: 'q2',
    field: 'answer',
    document: 'draft',
    note: 'Table 1 is missing from the question paper.',
  };
  assert.equal(
    notices([empty, given, empty], { ...tried, issues: [why] }),
    'Questions 1 and 3 need a model answer or marking scheme The AI left them empty and says why at each question. For question 3: “Table 1 is missing from the question paper.” If a table or picture is missing in your file, add it with “Add or change files”. Or type the answers in; a short one is enough. Draft with AI'
  );
  assert.equal(
    notices([given, given, empty], { ...tried, issues: [why] }),
    'Question 3 needs a model answer or marking scheme The AI left it empty: “Table 1 is missing from the question paper.” If a table or picture is missing in your file, add it with “Add or change files”. Or type the answer in; a short one is enough. Draft with AI'
  );
  // A note about an answer that the AI did write is no reason why another one is empty.
  const written = { ...why, questionId: 'q1' };
  assert.match(notices([empty, drafted, empty], { ...tried, issues: [written] }), /The AI couldn't write them\./);
});

test('a whole file, a note at a question, the marks and answers read from the paper each have their own box', () => {
  const draft = { questionId: null, field: 'instructions', document: 'draft', note: 'The formula sheet is missing.' };
  assert.equal(notices([given], { issues: [draft] }), 'Check your answer key The formula sheet is missing.');
  const page = { questionId: null, field: 'structure', document: 'questions', page: 2, note: 'Page 2 is rotated.' };
  assert.equal(
    notices([given], { issues: [page, keyNote] }),
    'Check your question paper Page 2 is rotated. Question paper, page 2 Check your answer key The steps are missing.'
  );
  const at = (i) => ({ questionId: `q${i}`, field: 'maxScore', document: 'answer_key', note: 'It says 4.' });
  assert.equal(notices([given, given], { issues: [at(1)] }), 'Question 2: check the marks.');
  const any = { ...at(1), field: 'structure' };
  assert.equal(notices([given, given], { issues: [any] }), 'Check question 2: it has a note.');
  assert.equal(notices([given, given], { issues: [at(1), any] }), 'Check question 2: it has 2 notes.');
  assert.equal(notices([given, given], { issues: [at(0), at(1)] }), 'Check questions 1 and 2: each has a note.');
  assert.equal(
    notices([given], { marksNotice: 'The AI set the marks.', allocationWarning: 'The marks add up to 9, not 10.' }),
    'The AI set the marks. The marks add up to 9, not 10. Check and set each question’s marks before starting grading.'
  );
  assert.equal(
    notices([given], { key: null }),
    "The model answers were read from this paper. If they're a student's answers, replace the paper above with a blank one."
  );
});

test('a note at its question says what to check, the other readings and the place, and puts a dot on the box', () => {
  const issues = [
    {
      questionId: 'q0',
      field: 'maxScore',
      document: 'answer_key',
      page: 1,
      note: 'It says 4.',
      alternatives: ['3', '4'],
    },
  ];
  const config = { ...paper('Question 1', '2'), extractionReview: { answerKeyDocumentType: 'printed', issues } };
  const html = review(config);
  assert.match(text(html), /Check the marks It says 4\. It could be: 3 Answer key, page 1/);
  assert.match(html, /class="mst-question-num" data-note="true"/);
  assert.match(html, /<option value="q0" selected="">Question 1<\/option>/); // the closed list has no room for more
  assert.doesNotMatch(text(html), /Check source|not confirmed|describe the AI extraction/);
});

test('the drop areas name their group and the shared limit, with "Reading order" only over two or more files', () => {
  const area = (files, title, group) => words(OrderedDocumentUploader, { files, onChange() {}, title, group });
  const limit = 'PDF, Word, PNG or JPG · up to 20 files · 20 MB for paper and key together';
  assert.ok(area([], 'Question paper', 'question paper').includes(`Add question paper files ${limit}`));
  assert.ok(area([], 'Answer key (optional)', 'answer key').includes(`Add answer key files ${limit}`));
  const paper = [{ name: 'paper.png', size: 2048 }];
  const one = area(paper, 'Question paper', 'question paper');
  assert.ok(one.includes('Add more question paper files'));
  assert.doesNotMatch(one, /Reading order|pages or files|combined with the other group/);
  const two = area([...paper, { name: 'page2.png', size: 1024 }], 'Answer key (optional)', 'answer key');
  assert.match(two, /Add more answer key files .* Reading order 1\. paper\.png/);
  assert.doesNotMatch(two, /use the arrows/);
});

test('a question row says "1 mark", an empty Marking scheme has its placeholder, and the helper lines are gone', () => {
  const question = { id: 'q1', text: 'Name a gas.', maxScore: 1, answer: 'Oxygen', rubric: '' };
  const config = { sections: [{ id: 's1', title: 'A', questions: [question] }] };
  const html = markup(StructureReviewer, { config, dispatch() {}, disabled: false, reading: null });
  assert.match(text(html), /Name a gas\. 1 mark /);
  assert.match(html, /placeholder="What earns the marks \(optional\)"/);
  assert.doesNotMatch(text(html), /1 marks|Review or enter the expected answer|Check the extracted questions/);
  assert.doesNotMatch(text(html), /What earns the marks/); // only as the placeholder, never as a line
});

test('a question has one name in its box, its square, the list and its buttons', () => {
  const html = review(paper('Question 4', 'Question 5'));
  assert.match(html, /<span class="mst-question-num" aria-hidden="true">4<\/span>/);
  assert.match(html, /aria-label="Question 4: Text 0\."/);
  assert.match(html, /aria-label="Remove Question 4"/);
  assert.match(html, /<button [^>]*title="Question 5"[^>]*>5</);
  assert.match(html, /<option value="q1">Question 5<\/option>/);
  assert.doesNotMatch(html, /Question Question|data-wide/);
  assert.match(review(paper('7(b)(ii)', '8')), /class="mst-question-nav-grid" data-wide="true"/); // two squares a row
});

test('the dot stands at a question that has nothing to mark by, until the teacher types an answer', () => {
  const config = paper('Question 4', 'Question 5');
  const [first, second] = config.sections[0].questions;
  Object.assign(first, empty);
  Object.assign(second, empty);
  const both = review(config);
  assert.match(both, /class="mst-question-num" data-note="true" aria-hidden="true">4</);
  assert.match(both, /aria-label="Question 4: Text 0\. \(Needs review\)"/);
  assert.match(both, /<button [^>]*title="Question 5 · Needs review"/);
  first.answer = 'No.';
  const one = review(config);
  assert.match(one, /<span class="mst-question-num" aria-hidden="true">4<\/span>/);
  assert.match(one, /<button [^>]*title="Question 5 · Needs review"/);
});

test("the review page's squares widen with the longest label", () => {
  const wide = (...labels) => {
    const items = labels.map((label) => ({ id: label, label, state: 'right' }));
    return markup(QuestionMap, { items, active: null, filter: 'all', needsCount: 0 }).match(/data-wide="(\w+)"/)?.[1];
  };
  assert.equal(wide('1', '12'), undefined);
  assert.equal(wide('1', '1(a)'), 'true');
  assert.equal(wide('1', '7(b)(ii)'), 'two');
});
