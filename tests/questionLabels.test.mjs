// What a question is called (Phase 1.70's follow-up, design.md §2.1): the short label for its box or square, the labels
// of a whole paper, and the name in a title or a sentence. The examples are the Designer's, QA's and the Researcher's, 22 December 2026.
// Area: platform
import test from 'node:test';
import assert from 'node:assert/strict';
import { questionLabels, questionName, questionNames, shortLabel } from '../src/utils/questionLabels.js';

// Each printed label, and what its box says. The last ones give no number, so they get their place, here 9.
const LABELS = {
  4: '4',
  12: '12',
  '1.': '1',
  '1)': '1',
  Q1: '1',
  'Q.3': '3',
  'Question 4': '4',
  'Question1:': '1',
  'QUESTION 12': '12',
  'Question 4 - Straight-Line Graph': '4',
  'Question 1 - Algebra': '1',
  'Questions 1-5': '1',
  '12*': '12',
  '1st task': '1st task',
  'Question 6 (a) Explain your answer': '6(a)',
  'Main/Q1': '1',
  'A/Q2': '2',
  'Section A Question 3': '3',
  'Q12 (a)': '12(a)',
  '1 (a)': '1(a)',
  '1. (a)': '1(a)',
  '1.(a)': '1(a)',
  '9. (a) (ii)': '9(a)(ii)',
  'Question 2. (b)': '2(b)',
  '2.1 (a)': '2.1(a)',
  '20(b)': '20(b)',
  '01.1': '01.1',
  '0 1 . 1': '01.1',
  '7(b)(ii)': '7(b)(ii)',
  '7 (b) (ii)': '7(b)(ii)',
  '12(b)(iii)': '12(b)(iii)',
  '12(b)(viii)': '12(b)(viii)',
  '(a)': '(a)',
  'a)': 'a',
  '*12': '*12',
  'Task 2': 'Task 2',
  'Exercise 3': 'Exercise 3',
  'Exercise 12': 'Exercise 12',
  'Quiz 1': 'Quiz 1',
  'Problem 4(a)': 'Problem 4(a)',
  'Pregunta 12': 'Pregunta 12',
  'Year 9 Exercise 12': '12',
  'Investigation 14': '14',
  'Question One': 'One',
  'سؤال ۴': 'سؤال ۴',
  'Comprehension passage': '9',
  '...': '9',
  Question: '9',
  '': '9',
};

const labels = (...printed) => questionLabels(printed.map((printedLabel) => ({ printedLabel }))).join(' ');

test("a label is the paper's own number, short enough for its box, or the question's place", () => {
  for (const [printed, label] of Object.entries(LABELS)) assert.equal(shortLabel(printed, 9), label, printed);
  assert.equal(shortLabel(null, 9), '9');
  assert.equal(shortLabel(undefined, 9), '9');
});

test('a paper names each question once: if two labels are alike, its questions count 1, 2, 3', () => {
  assert.equal(labels('Question 1', 'Question 2', 'Question 3'), '1 2 3');
  assert.equal(labels('1 (a)', '1 (b)', '2'), '1(a) 1(b) 2');
  assert.equal(labels('01.1', '01.2', '02.1'), '01.1 01.2 02.1');
  assert.equal(labels('11', '12'), '11 12');
  assert.equal(labels(null, 'Q2', '3.'), '1 2 3');
  assert.equal(labels('1', '2', '1', '2'), '1 2 3 4');
  assert.equal(labels('A/Q1', 'A/Q2', 'B/Q1'), '1 2 3');
  assert.equal(labels('(a)', '(b)', '(a)'), '1 2 3');
});

test('a part printed without its number takes the one before it', () => {
  assert.equal(labels('1. (a)', '1. (b)', '2.'), '1(a) 1(b) 2');
  assert.equal(labels('1.(a)', '(b)', '2.', '3.(a)', '(b)', '(c)'), '1(a) 1(b) 2 3(a) 3(b) 3(c)');
  assert.equal(labels('2.', '(a)', '(b)', '3.'), '2 2(a) 2(b) 3');
  assert.equal(labels('2.1 (a)', '(b)'), '2.1(a) 2.1(b)');
  // Where the number is unsure, the part stays as the paper has it.
  assert.equal(labels('(a)', '(b)'), '(a) (b)');
  assert.equal(labels('7(b)(ii)', '(iii)', '8'), '7(b)(ii) (iii) 8');
  assert.equal(labels('1', 'Exercise 3', '(a)'), '1 Exercise 3 (a)');
});

test('a name in a sentence says "Question" once, and not before a paper\'s own word', () => {
  for (const label of ['4', '7(b)(ii)', '(a)', 'a', 'One', '*12', '01.7']) {
    assert.equal(questionName(label), `Question ${label}`);
  }
  for (const label of ['Exercise 3', 'Task 2', 'Part B']) assert.equal(questionName(label), label);
  assert.equal(questionName(3), 'Question 3'); // a quiz question's plain number
});

test("several questions in a sentence: runs of three or more, a paper's own words, and only a count when it gets long", () => {
  const names = (labels, ...places) => questionNames(labels, places);
  const nine = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  assert.equal(names(nine, 5), 'question 6');
  assert.equal(names(nine, 1, 2), 'questions 2 and 3');
  assert.equal(names(nine, 2, 3, 4, 5, 7, 8), 'questions 3 to 6, 8 and 9');
  assert.equal(names(['1(a)', '1(b)', '1(c)', '2', '3'], 0, 1, 2, 4), 'questions 1(a) to 1(c) and 3');
  const fourteen = Array.from({ length: 14 }, (_, i) => String(i + 1));
  assert.equal(names(fourteen, 0, 2, 4, 6, 8, 10), 'questions 1, 3, 5, 7, 9 and 11');
  assert.equal(names(fourteen, 0, 2, 4, 6, 8, 10, 12), '7 questions');
  assert.equal(names(['Exercise 3', 'Exercise 4', '5'], 0, 1), 'Exercise 3 and Exercise 4');
  assert.equal(names(['Task 1', '(a)', '2'], 0, 1), 'Task 1 and Question (a)');
});
