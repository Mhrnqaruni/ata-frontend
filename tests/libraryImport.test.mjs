// Importing quiz questions from the shared library, with no UI (Phase 1.52 S4.6; design §3.4 and §5; SOT-4): the 20-page
// range and what it says as it's typed, the form's starting choices, the body an import sends and what a refusal says.
// Area: quizzes
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// The modules as written, with a stand-in for the API client (the page rules only read the service's limits).
const bundle = await build({
  stdin: {
    contents: `export * from './src/areas/shared_library/pageRules.js';
export * from './src/areas/quizzes/editor/importChoice.js';
export { PICK } from './src/areas/shared_library/importWords.js';
export { IMPORT, QUESTIONS } from './src/areas/quizzes/editor/words.js';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'stand-in-api',
      setup(build) {
        build.onResolve({ filter: /^\.\/api$/ }, () => ({ path: 'api', namespace: 'stand-in' }));
        build.onLoad({ filter: /.*/, namespace: 'stand-in' }, () => ({ contents: 'export default {};' }));
      },
    },
  ],
});
const s = await import(`data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`);

test('at most 20 pages are read at a time, so only a longer PDF needs a range', () => {
  assert.equal(s.PAGE_CAP, 20);
  assert.equal(s.needsRange(20), false);
  assert.equal(s.needsRange(21), true);
  assert.equal(s.needsRange(214), true);
  assert.equal(s.needsRange(1), false);
  assert.equal(s.needsRange(null), false); // a count the server didn't give is no reason to ask for a range
  assert.equal(s.needsRange(undefined), false);
});

test('the range is checked as it is typed: fine, empty, outside the file, back to front, or over 20', () => {
  const state = (from, to, pages = 214) => s.rangeState({ from, to }, pages);
  const problem = (from, to, pages) => state(from, to, pages).problem;
  assert.deepEqual(state('1', '20'), { first: 1, last: 20, count: 20, problem: null });
  assert.deepEqual(state('41', '60'), { first: 41, last: 60, count: 20, problem: null });
  assert.equal(state('5', '5').count, 1);
  assert.equal(problem('195', '214'), null); // the file's last page is a page
  assert.equal(problem('1', '21'), 'over');
  assert.equal(state('1', '21').count, 21);
  assert.equal(problem('', '10'), 'empty');
  assert.equal(problem('10', ''), 'empty');
  assert.equal(problem('abc', '10'), 'empty');
  assert.equal(problem('1.5', '10'), 'empty');
  assert.equal(problem('-3', '10'), 'empty');
  assert.equal(problem('0', '10'), 'outside');
  assert.equal(problem('200', '230'), 'outside'); // past the end of a 214-page file
  assert.equal(problem('215', '215'), 'outside');
  assert.equal(problem('20', '10'), 'order');
  assert.equal(problem(' 7 ', ' 9 '), null); // spaces around a number don't matter
  assert.equal(problem('1', '500', null), 'over'); // a file whose pages aren't known can't be outside it
  assert.equal(problem('1', '10', null), null);
});

test('the pages are sent as "from-to", and the file link opens at the first page chosen', () => {
  assert.equal(s.pagesParam(s.rangeState({ from: '41', to: '60' }, 214)), '41-60');
  assert.equal(s.pagesParam(s.rangeState({ from: '007', to: '9' }, 214)), '7-9');
  assert.equal(s.pagesParam(s.rangeState({ from: '5', to: '5' }, 214)), '5'); // one page goes as "N" (S3.2)
  assert.equal(s.startPage(s.rangeState({ from: '41', to: '60' }, 214)), 41);
  assert.equal(s.startPage(s.rangeState({ from: '41', to: '90' }, 214)), 41); // over 20, still a page to look at
  assert.equal(s.startPage(s.rangeState({ from: '', to: '60' }, 214)), 1);
  assert.equal(s.startPage(s.rangeState({ from: '300', to: '310' }, 214)), 1);
});

test("the live line says what's chosen, and turns bad when it can't be imported", () => {
  const line = (from, to, pages = 214) => s.rangeLine(s.rangeState({ from, to }, pages), pages);
  assert.deepEqual(line('1', '20'), { text: '20 pages chosen · up to 20', bad: false });
  assert.deepEqual(line('5', '5'), { text: '1 page chosen · up to 20', bad: false });
  assert.deepEqual(line('41', '64'), { text: '24 pages chosen · up to 20', bad: true });
  assert.deepEqual(line('0', '10'), { text: 'This file has 214 pages', bad: true });
  assert.deepEqual(line('200', '230'), { text: 'This file has 214 pages', bad: true });
  assert.deepEqual(line('20', '10'), { text: "The last page can't come before the first", bad: true });
  assert.deepEqual(line('', ''), { text: 'Choose up to 20 pages', bad: false }); // nothing typed yet isn't an error
});

test('the form starts on questions and answers, and teaching material needs a question type', () => {
  const start = s.importDefaults();
  assert.deepEqual(start, {
    text: '',
    kind: 'questions_and_answers',
    grade: '',
    count: 10,
    types: ['multiple_choice'],
    level: 'medium',
  });
  assert.notEqual(s.importDefaults().types, start.types); // each form gets its own list
  assert.deepEqual(s.WRITABLE, ['multiple_choice', 'true_false', 'short_answer']); // AI writes no polls
  assert.equal(s.typesOk({ ...start, kind: 'lecture_material', types: [] }), false);
  assert.equal(s.typesOk({ ...start, kind: 'lecture_material' }), true);
  assert.equal(s.typesOk({ ...start, types: [] }), true); // types only matter for teaching material
});

test('an import sends the pages for a long PDF, and the count, types and difficulty for teaching material', () => {
  const start = s.importDefaults();
  assert.deepEqual(s.importBody(start, null), { document_type: 'questions_and_answers' });
  assert.deepEqual(s.importBody(start, '41-60'), { document_type: 'questions_and_answers', pages: '41-60' });
  const material = {
    ...start,
    kind: 'lecture_material',
    count: 12,
    types: ['true_false', 'short_answer'],
    level: 'hard',
  };
  assert.deepEqual(s.importBody({ ...material, grade: ' Year 9 ', text: ' focus on photosynthesis ' }, '3-7'), {
    document_type: 'lecture_material',
    pages: '3-7',
    grade_level: 'Year 9',
    question_count: 12,
    question_types: ['true_false', 'short_answer'],
    difficulty: 'hard',
    instructions: 'focus on photosynthesis',
  });
  // no count, types or difficulty unless the AI is writing the questions; no blank text or year
  const plain = s.importBody({ ...start, grade: '  ', text: '   ' }, null);
  assert.deepEqual(Object.keys(plain), ['document_type']);
});

test('what a refused import says: the page rules, AI busy, the file gone, else the server or a plain line', () => {
  const { PICK, IMPORT } = s;
  const refused = (status, code, detail) => ({ response: { status, data: { code, detail } } });
  assert.equal(s.importWords(refused(422, 'PAGES_REQUIRED', 'x')), 'Choose up to 20 pages.'); // design.md: both say it
  assert.equal(s.importWords(refused(422, 'TOO_MANY_PAGES', 'x')), 'Choose up to 20 pages.');
  assert.equal(s.importWords(refused(422, 'NOT_IMPORTABLE', 'x')), PICK.onlyPdfAndPictures);
  assert.equal(s.importWords(refused(404, 'FILE_NOT_SHARED', 'x')), 'This file is no longer shared.');
  assert.equal(s.importWords(refused(429, '', 'x')), IMPORT.busy);
  assert.equal(s.importWords(refused(429, 'AI_BUSY', 'AI is busy.')), IMPORT.busy);
  assert.equal(
    s.importWords(refused(422, 'IMPORT_FAILED', 'The file could not be read.')),
    'The file could not be read.'
  );
  assert.equal(
    s.importWords(refused(409, 'NOT_IN_ORGANIZATION', 'Only in an organisation.')),
    'Only in an organisation.'
  );
  assert.equal(s.importWords(refused(422, 'TOO_MANY_QUESTIONS', 'x')), 'A quiz can have up to 100 questions.');
  assert.equal(s.importWords(refused(502, '', 'RESOURCE_EXHAUSTED: quota')), IMPORT.busy);
  assert.equal(s.importWords(refused(500, 'AI_FAILED', 'AI could not read it.')), 'AI could not read it.');
  assert.equal(s.importWords(refused(500, '', undefined)), "Couldn't read that. Try again in a minute.");
  assert.equal(s.importWords(new Error('network')), "Couldn't read that. Try again in a minute.");
  assert.equal(s.importWords(undefined), "Couldn't read that. Try again in a minute.");
  // the Pages boxes show when the server asks for pages, even if the file's own count didn't say
  assert.equal(s.asksForPages(refused(422, 'PAGES_REQUIRED', 'x')), true);
  assert.equal(s.asksForPages(refused(422, 'TOO_MANY_PAGES', 'x')), true);
  assert.equal(s.asksForPages(refused(422, 'NOT_IMPORTABLE', 'x')), false);
  assert.equal(s.asksForPages(undefined), false);
});

test("design's own words for the import window", () => {
  const { PICK, QUESTIONS } = s;
  assert.equal(PICK.title, 'Import from the shared library');
  assert.deepEqual([PICK.next, PICK.back, PICK.cancel], ['Next', 'Back', 'Cancel']);
  assert.deepEqual([PICK.none, PICK.noneLine], ['No files yet', 'Add one in Library to use it here.']);
  assert.equal(PICK.loadFailed, "Couldn't load the library. Try again.");
  // a Word or PowerPoint file is listed, with why it can't be chosen (the mock's words)
  assert.equal(PICK.notImportable('word'), 'Word · PDFs and pictures only');
  assert.equal(PICK.notImportable('powerpoint'), 'PowerPoint · PDFs and pictures only');
  assert.deepEqual([PICK.pagesHead, PICK.from, PICK.to], ['Pages', 'From', 'to']);
  // the question step's third start: files only, as the human's scope has it, so the hint says a file
  assert.equal(QUESTIONS.fromLibrary, 'Import from the shared library');
  assert.equal(QUESTIONS.fromLibraryHint, 'Choose a file your school shares');
});
