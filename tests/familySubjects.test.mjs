// "What does Mia study?" (follow-up, design C11): the lists, the ticks of Years 10 and 11, her own words and what "Save"
// sends.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  addSubject,
  afterAdding,
  asksSubjects,
  chosenSubjects,
  listsFor,
  MOST,
  openedWith,
  shownName,
  subjectsLine,
  tickSubject,
} from '../src/areas/family/child/subjectRules.js';

const gcse = listsFor('Year 11');
const aLevel = listsFor('Year 13');

test('Years 10 to 13 are asked, and no others', () => {
  assert.deepEqual(['Year 9', 'Year 10', 'Year 11', 'Year 12', 'Year 13'].map(asksSubjects), [
    false,
    true,
    true,
    true,
    true,
  ]);
  assert.equal(asksSubjects('Year 1'), false);
  assert.equal(asksSubjects(null), false);
});

test('after a child of Year 10 to 13 was added, one page asks; other years go straight Home', () => {
  assert.equal(afterAdding('c1', 'Year 10'), '/family/add-child/c1');
  assert.equal(afterAdding('c1', 'Year 9'), '/family/children/c1');
});

test('twelve subjects by alphabet for Years 12 and 13, nothing ticked, and the two "again" at the end', () => {
  assert.equal(aLevel.top.length, 12);
  assert.deepEqual(aLevel.top, [...aLevel.top].sort());
  assert.deepEqual(aLevel.more.slice(-2), ['GCSE English (again)', 'GCSE maths (again)']);
  assert.deepEqual(chosenSubjects(openedWith(null, aLevel), aLevel), []);
});

test('Years 10 and 11 start with what nearly everybody studies, ticked only while she never answered', () => {
  assert.deepEqual(chosenSubjects(openedWith(null, gcse), gcse), ['English language', 'English literature', 'Maths']);
  assert.deepEqual(chosenSubjects(openedWith([], gcse), gcse), [], 'saved without a tick is an answer');
  assert.deepEqual(gcse.top.slice(3, 7), ['Science', 'Biology', 'Chemistry', 'Physics']);
  assert.equal(shownName('Science'), 'Combined science');
});

test('a name of hers in other letters ticks ours instead of standing twice', () => {
  const page = openedWith([], gcse);
  assert.deepEqual(addSubject(page, ' chemistry ', gcse), { on: ['Chemistry'], extra: [], typed: '' });
  assert.deepEqual(addSubject(page, 'Combined  Science', gcse).on, ['Science']);
  const own = addSubject(page, 'BTEC Sport', gcse);
  assert.deepEqual(own, { on: ['BTEC Sport'], extra: ['BTEC Sport'], typed: '' });
  assert.deepEqual(addSubject(own, 'btec sport', gcse), own);
  assert.deepEqual(addSubject(page, '   ', gcse), page);
});

test('"Save" sends the ticked ones in the page’s order, with her own words and what still stands in the field', () => {
  let page = openedWith(['BTEC Sport', 'Maths', 'biology'], aLevel);
  page = tickSubject(page, 'GCSE maths (again)');
  page = { ...page, typed: 'Latin' };
  assert.deepEqual(chosenSubjects(page, aLevel), ['Biology', 'Maths', 'GCSE maths (again)', 'BTEC Sport', 'Latin']);
  page = tickSubject(page, 'BTEC Sport');
  assert.deepEqual(chosenSubjects(page, aLevel), ['Biology', 'Maths', 'GCSE maths (again)', 'Latin']);
  assert.ok(page.extra.includes('BTEC Sport'), 'it stays on the page, to be ticked again');
  assert.equal(MOST, 20);
});

test('a child whose year changes keeps what she chose', () => {
  const chosen = chosenSubjects(openedWith(['Science', 'French'], aLevel), aLevel);
  assert.deepEqual(chosen, ['French', 'Science']);
});

test('the row’s line names them as she reads them', () => {
  assert.equal(subjectsLine(null), 'Nothing ticked yet');
  assert.equal(subjectsLine([]), 'Nothing ticked yet');
  assert.equal(subjectsLine(['Science', 'Maths']), 'Combined science, Maths');
});
