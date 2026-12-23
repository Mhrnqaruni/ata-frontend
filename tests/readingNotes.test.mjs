// Which of the AI's notes on a paper and its key are shown, and where (Phase 1.70's follow-up, design.md §2.2 and §2.3): at
// their question or above the list, once, and none that only repeats that the key has no answer.
// Area: assessments
import test from 'node:test';
import assert from 'node:assert/strict';
import { readingNotes } from '../src/areas/assessments/readingNotes.js';

const OLD_LINE = 'No readable answer was found for this question in the uploaded key.';
const ai = { answer: '3', rubric: '4 marks: finds 3', markingBasis: { provenance: 'generated' } };
const teacher = { answer: '3', rubric: '' };
const gap = { answer: '', rubric: '' };
// A paper of one section per list: each question is [its printed label, what it has].
const paper = (issues, ...sections) => ({
  extractionReview: { answerKeyDocumentType: 'printed', issues },
  sections: sections.map((questions, s) => ({
    id: `s${s}`,
    questions: questions.map(([printedLabel, has], i) => ({ id: `${s}${i}`, printedLabel, text: 'Why?', ...has })),
  })),
});
const note = (extra) => ({ questionId: null, field: 'structure', document: 'answer_key', note: 'A note.', ...extra });
const titles = (found, id) => (found.at.get(id) ?? []).map(({ title }) => title);

test("the human's paper of 22 December: one note for the whole key, and none at a question", () => {
  const labels = [1, 2, 3, 4, 5].map((n) => `Question ${n}`);
  const issues = [
    note({ note: 'The key speaks of steps below, but they are missing.' }),
    ...labels.map((questionLabel) => note({ questionLabel, note: 'The key has no answer.' })), // they lost their questions
    ...[0, 1, 2, 3, 4].map((i) => note({ questionId: `0${i}`, field: 'answer', note: OLD_LINE })),
  ];
  const drafted = readingNotes(
    paper(
      issues,
      labels.map((label) => [label, ai])
    )
  );
  assert.deepEqual(
    drafted.whole.key.map((n) => n.note),
    ['The key speaks of steps below, but they are missing.']
  );
  assert.equal(drafted.at.size, 0);
  assert.deepEqual([drafted.written, drafted.missing, drafted.noted], [[0, 1, 2, 3, 4], [], []]);
});

test('a note finds its question by its id or its number, but not when two sections have that number', () => {
  const one = [
    ['Main/Q1', teacher],
    ['1. (b)', teacher],
  ];
  assert.deepEqual(titles(readingNotes(paper([note({ questionLabel: 'Question 1' })], one)), '00'), [
    'Check this question',
  ]);
  assert.deepEqual(titles(readingNotes(paper([note({ questionLabel: 'Q1(b)', field: 'answer' })], one)), '01'), [
    'Check the model answer',
  ]);
  const two = readingNotes(paper([note({ questionLabel: 'Question 2' })], [['1', teacher], ['2', teacher]], [['2', teacher]])); // prettier-ignore
  assert.equal(two.at.size, 0);
  assert.equal(two.whole.key[0].note, 'Question 2: A note.');
  assert.deepEqual(two.labels, ['1', '2', '3']);
});

test('from the key, only what the teacher must look at stays at a question that the key has no answer for', () => {
  const at = (has, extra) => readingNotes(paper([note({ questionId: '00', ...extra })], [['1', has]])).at.size;
  for (const has of [ai, gap]) {
    assert.equal(at(has, { field: 'answer' }), 0);
    assert.equal(at(has, { field: 'rubric' }), 0);
    assert.equal(at(has, { field: 'maxScore' }), 1); // the marks on the paper and in the key differ
    assert.equal(at(has, { field: 'text' }), 1);
    assert.equal(at(has, { field: 'answer', alternatives: ['4', '9'] }), 1); // another reading of the key
    assert.equal(at(has, { document: 'questions' }), 1);
  }
  const levels = { answer: '', rubric: 'Level 1: 1–3 marks', markingBasis: { provenance: 'teacher_key' } };
  assert.equal(at(levels, { field: 'answer' }), 0); // a scheme needs no model answer
  assert.equal(at(levels, { field: 'rubric' }), 1);
  assert.equal(at(teacher, { field: 'answer' }), 1);
});

test('an answer that can be read in two ways keeps its note, and the key is not said to have none there', () => {
  const two = { questionId: '00', field: 'answer', note: 'Could be 4 or 9.', alternatives: ['4', '9', '9', '49'] };
  const found = readingNotes(paper([note(two)], [['1', ai], ['2', ai]])); // prettier-ignore
  assert.deepEqual([found.written, found.noted], [[1], [0]]);
  assert.deepEqual(found.at.get('00')[0].readings, ['49']); // the note names the other two itself
  const marks = { questionId: '00', field: 'maxScore', note: 'The key shows 4 marks.', alternatives: ['3', '4'] };
  const differ = readingNotes(paper([note(marks)], [['1', ai]]));
  assert.deepEqual([differ.written, differ.at.get('00')[0].readings], [[0], ['3']]);
  const decimal = note({ questionId: '00', field: 'answer', note: 'It says 4.5 or 14.', alternatives: ['4'] });
  assert.deepEqual(readingNotes(paper([decimal], [['1', teacher]])).at.get('00')[0].readings, ['4']);
});

test('titles and places say what to check, and where', () => {
  const found = readingNotes(
    paper(
      [
        note({ questionId: '00', field: 'text', document: 'questions', fileIndex: 2, page: 3 }),
        note({ questionId: '00', field: 'maxScore', fileIndex: 1, page: 1 }),
        note({ questionId: '00', field: 'rubric' }),
        note({ questionId: '01', field: 'answer', document: 'draft' }),
        note({ questionId: '02', field: 'answer', document: 'draft' }),
        note({ field: 'answer', document: 'draft', questionLabel: 'q_gone' }),
      ],
      [
        ['1', teacher],
        ['2', ai],
        ['3', gap],
      ]
    )
  );
  assert.deepEqual(
    found.at.get('00').map(({ title, place }) => [title, place]),
    [
      ['Check the question', 'Question paper, file 2, page 3'],
      ['Check the marks', 'Answer key, page 1'],
      ['Check the marking scheme', 'Answer key'],
    ]
  );
  assert.deepEqual(titles(found, '01'), ["Check the AI's answer"]);
  assert.deepEqual(titles(found, '02'), ["The AI couldn't write this answer"]);
  assert.equal(found.at.get('01')[0].place, '');
  assert.deepEqual(
    found.whole.draft.map((n) => n.note),
    ['A note.']
  );
  assert.deepEqual([found.written, found.missing, found.noted], [[1], [2], [0, 1]]); // the box names question 3 already
});

test('a question with only a remark is missing while the server says so; typing brings no note back', () => {
  const remark = { answer: '', rubric: 'Credit any sensible method.' };
  const read = { ...paper([note({ questionId: '00' })], [['1', remark]]), referenceMissing: ['00'] };
  assert.deepEqual(readingNotes(read, read).missing, [0]);
  assert.deepEqual(readingNotes({ ...read, referenceMissing: [] }).missing, []);
  const typed = structuredClone(read);
  typed.sections[0].questions[0].answer = '12';
  const after = readingNotes(typed, read);
  assert.deepEqual([after.missing, after.at.size], [[], 0]);
  typed.sections[0].questions[0] = { ...read.sections[0].questions[0], rubric: '2 marks: 12' }; // a scheme will do
  assert.deepEqual(readingNotes(typed, read).missing, []);
});

test('a removed question takes its notes with it, and without a key the paper itself is meant', () => {
  const issues = [note({ questionId: 'gone' }), note({ note: 'Page 2 is rotated.', page: 2 })];
  const config = paper(issues, [['1', teacher]]);
  config.extractionReview.answerKeyDocumentType = null;
  const found = readingNotes(config);
  assert.equal(found.at.size, 0);
  assert.deepEqual(
    found.whole.paper.map(({ note: words, place }) => [words, place]),
    [['Page 2 is rotated.', 'Question paper, page 2']]
  );
  assert.equal(readingNotes({ sections: config.sections }).hasKey, false); // questions typed by hand have no review
});
