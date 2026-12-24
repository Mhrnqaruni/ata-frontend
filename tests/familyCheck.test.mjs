// What a homework's result shows, and when (Phase 1.71, design B6, B13, C7): every case of checkRules.js.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { bySheet, checkView, nameOf, numberOf, questionsOf, stateOf } from '../src/areas/family/result/checkRules.js';

const q = (judgement, studentAnswer = 'x', n = 1) => ({
  label: `Question ${n}`,
  question: `${n} + ${n}`,
  judgement,
  studentAnswer,
  expectedAnswer: `${2 * n}`,
  feedback: 'Why.',
  say: judgement === 'correct' ? '' : '“How many is that?”\n“Yes!”',
});
const right = (n) => q('correct', `${2 * n}`, n);
const wrong = (n) => q('needs_work', '99', n);
const empty = (n) => q('needs_work', '', n);
const unsure = (n) => q('uncertain', '', n);
const parts = {
  canTopic: 'Adding',
  can: 'Kai can add.',
  hardTopic: 'Taking away',
  hard: 'Kai adds.',
  say: '“Why?”\n“Yes.”',
};
const view = (checks, more = {}) => checkView({ result: { checks, ...parts, ...more } }, 'Kai');

test('the four states of a question, and its number', () => {
  assert.equal(stateOf(right(1)), 'right');
  assert.equal(stateOf(wrong(1)), 'not');
  assert.equal(stateOf(empty(1)), 'none');
  assert.equal(stateOf(q('needs_work', '[No answer provided]')), 'none');
  assert.equal(stateOf(q('needs_work', 'Blank')), 'none');
  for (const words of [
    '[unanswered]',
    '[?]',
    'No answer given',
    'Not answered',
    'unanswered',
    'empty',
    'Not attempted',
  ])
    assert.equal(stateOf(q('needs_work', words)), 'none', words);
  assert.equal(stateOf(q('needs_work', 'No answers')), 'none');
  for (const words of ['[2, 5]', '[1] and [2]', 'blanket', 'Not sure', 'nothing 5'])
    assert.equal(stateOf(q('needs_work', words)), 'not', words);
  assert.equal(stateOf(unsure(1)), 'unsure');
  assert.deepEqual(
    ['Question 3', 'Q4', '5.', '3a', 'No. 7', '', 'Sam’s pizza'].map((label) => numberOf(label, 8)),
    ['3', '4', '5', '3a', '7', '9', '9']
  );
  assert.deepEqual(questionsOf([wrong(2)])[0].say, ['“How many is that?”', '“Yes!”']);
});

test('a mark that the parent put right counts, and says so', () => {
  const counted = { ...wrong(2), judgement: 'correct', aiJudgement: 'needs_work' }; // as the server sends it
  const [, second] = view([right(1), counted, wrong(3)]).rows;
  assert.deepEqual([second.place, second.state, second.byParent], [1, 'right', true]);
  assert.equal(view([right(1), counted, wrong(3)]).title, '2 of 3 are right');
  assert.equal(questionsOf([wrong(1)])[0].byParent, false);
  const last = view([right(1), counted], { hardTopic: '', hard: '', say: '' });
  assert.deepEqual([last.title, last.percent, last.actions], ['Both are right!', 100, ['harder', 'enough']]);
  assert.deepEqual(
    last.cards.map(({ kind }) => kind),
    ['can']
  );
});

test('all right: nothing to practise, something a bit harder', () => {
  const six = view([1, 2, 3, 4, 5, 6].map(right));
  assert.equal(six.title, 'All 6 are right!');
  assert.equal(six.percent, 100);
  assert.deepEqual(six.lines, []);
  assert.deepEqual(six.actions, ['harder', 'enough']);
  assert.equal(view([right(1)]).title, 'It’s right!');
  assert.equal(view([right(1), right(2)]).title, 'Both are right!');
});

test('some right: the count and its circle, then practise', () => {
  const some = view([right(1), wrong(2), right(3), right(4), right(5), wrong(6)]);
  assert.deepEqual([some.title, some.percent, some.number], ['4 of 6 are right', 67, '']);
  assert.deepEqual(some.lines, []);
  assert.deepEqual(some.actions, ['practise', 'ask']);
  assert.equal(view([right(1), wrong(2)]).title, '1 of 2 is right');
  assert.equal(some.practise.level, 'Standard');
  assert.equal(some.practise.focus, 'Taking away. Kai adds.');
});

test('while something is open there is no circle, and the title says how far it is', () => {
  const gaps = view([right(1), wrong(2), right(3), empty(4), right(5), unsure(6)]);
  assert.deepEqual([gaps.title, gaps.percent], ['3 right, 1 not done yet', null]);
  assert.deepEqual(gaps.lines, ['1 is not right yet.', '1 we can’t check yet.']);
  assert.deepEqual(gaps.actions, ['practise', 'ask']);
  assert.equal(gaps.practise.level, 'Standard'); // 3 of the 4 that can be marked
  const unread = view([right(1), right(2), right(3), wrong(4), wrong(5), unsure(6)]);
  assert.deepEqual([unread.title, unread.percent], ['3 of 6 are right so far', null]);
  assert.deepEqual(unread.lines, ['1 we can’t check yet.']);
  assert.equal(view([right(1), unsure(2)]).title, '1 of 2 is right so far');
});

test('under 40 % right: kind words, the number small, where to look first, and an easy quiz', () => {
  const few = view([wrong(1), right(2), wrong(3), wrong(4)]);
  assert.deepEqual([few.title, few.number, few.percent], ['This was a hard one', '1 of 4 is right', 25]);
  assert.deepEqual(few.lead, ['That’s OK. Look at number\u00A01 together.']);
  assert.deepEqual(few.lines, ['1 of 4 is right.', 'That’s OK. Look at number\u00A01 together.']); // the paper's
  assert.deepEqual(few.actions, ['practise', 'ask']);
  assert.equal(few.practise.level, 'Easy');
  const none = view([wrong(1), wrong(2), wrong(3), empty(4)]);
  assert.deepEqual([none.title, none.number, none.percent], [few.title, 'None of the 4 is right yet', null]);
  assert.deepEqual(none.lead, ['That’s OK. Look at number\u00A01 together.', '1 has no answer yet.']);
  const one = view([wrong(1)]);
  assert.deepEqual([one.number, one.lead[0]], ['It isn’t right yet', 'That’s OK. Look at it together.']);
});

test('all that is written is right, but something is missing', () => {
  const almost = view([right(1), right(2), right(3), right(4), empty(5), empty(6)]);
  assert.equal(almost.title, '4 right, 2 not done yet');
  assert.deepEqual(almost.lines, ['Numbers 5 and 6 have no answer yet.']);
  assert.deepEqual(almost.actions, ['help', 'enough']);
  assert.equal(almost.help, 'number\u00A05');
  assert.deepEqual(view([right(1), empty(2)]).lines, ['Number\u00A02 has no answer yet.']);
});

test('questions on two photos: each names its own, for two sheets may both begin with 1', () => {
  const on = (photo, check) => ({ ...check, photo });
  const checks = [on(1, right(1)), on(1, right(2)), on(2, right(1)), on(2, empty(2))];
  const two = view(checks);
  assert.deepEqual(
    bySheet(two.rows).map(({ sheet, rows }) => [sheet, rows.map((row) => row.number)]),
    [
      ['Photo 1', ['1', '2']],
      ['Photo 2', ['1', '2']],
    ]
  );
  const said = (text) => text.replaceAll('\u00A0', ' '); // no line begins with one of its numbers
  assert.equal(two.help, 'number\u00A02 on photo\u00A02');
  assert.deepEqual(two.lead.map(said), ['Number 2 on photo 2 has no answer yet.']);
  const lead = (...some) => view(some).lead[0];
  assert.equal(lead(...checks, on(2, empty(3))), 'Some questions have no answer yet.'); // 2 is there twice
  assert.equal(lead(on(1, right(1)), on(2, empty(2)), on(2, empty(3))), 'Numbers 2 and 3 have no answer yet.');
  assert.equal(said(lead(on(1, wrong(1)), on(2, wrong(1)))), 'That’s OK. Look at number 1 on photo 1 together.');
  // the pages of a file
  const pdf = checkView({ result: { checks }, sourceFiles: [{ name: 'sums.pdf', mime: 'application/pdf' }] }, 'Kai');
  assert.equal(said(nameOf(pdf.rows[3])), 'number 2 on page 2');
  // all on one photo, or it isn't known of each: no word at all
  for (const photos of [
    [1, 1],
    [2, 2],
    [1, null],
    [null, null],
    [undefined, undefined],
  ]) {
    const plain = view([on(photos[0], right(1)), on(photos[1], empty(2))]);
    assert.deepEqual(
      [bySheet(plain.rows).length, plain.rows[1].sheet, plain.help],
      [1, '', 'number\u00A02'],
      `${photos}`
    );
  }
});

test('nothing written, or nothing we can read', () => {
  const blank = view([empty(1), empty(2)]);
  assert.equal(blank.title, 'No answers yet');
  assert.deepEqual(blank.actions, ['help', 'enough']);
  const unread = view([unsure(1), unsure(2)]);
  assert.equal(unread.title, 'We’re not sure yet');
  assert.deepEqual(unread.lines, ['2 we can’t check yet.']);
  assert.deepEqual(unread.actions, ['ask', 'enough']);
  const wrongToo = view([wrong(1), unsure(2), empty(3)]); // "none is right" could be untrue
  assert.equal(wrongToo.title, 'We’re not sure yet');
  assert.deepEqual(wrongToo.lines, ['1 is not right yet.', '1 has no answer yet.', '1 we can’t check yet.']);
});

test('a piece of writing has no numbers', () => {
  const story = view([wrong(1), wrong(2)], { writing: true });
  assert.equal(story.title, 'We read Kai’s homework');
  assert.equal(story.percent, null);
  assert.deepEqual(story.lines, []);
  assert.doesNotMatch(story.title, /\d/);
  assert.deepEqual(story.actions, ['practise', 'ask']);
  assert.deepEqual(view([], { writing: true, hardTopic: '', hard: '' }).actions, ['ask', 'enough']);
});

test('the cards and what to say leave out what is empty', () => {
  const all = view([right(1)], { hardTopic: '', hard: '', say: '' });
  assert.deepEqual(
    all.cards.map((card) => card.kind),
    ['can']
  );
  assert.deepEqual(all.say, []);
  assert.deepEqual(view([wrong(1)]).say, ['“Why?”', '“Yes.”']);
});

test('something isn’t in the photo: the AI’s sentence stands for "3 we can’t check yet", and one white button stays', () => {
  const needsPage = 'The story is on pages 14 and 15. Please add a photo of them.';
  const seen = (checks, more) => {
    const { title, lead, percent, actions, ...rest } = view(checks, { needsPage, ...more });
    assert.equal(rest.needsPage, needsPage);
    return [title, lead, percent, actions];
  };
  // nothing could be marked
  assert.deepEqual(seen([unsure(1), unsure(2)]), ['We need one more photo', [], null, ['enough']]);
  const gap = ['We need one more photo', ['1 has no answer yet.'], null, ['enough']];
  assert.deepEqual(seen([unsure(1), empty(2)]), gap);
  // some are marked: the title stays
  assert.deepEqual(seen([right(1), right(2), unsure(3)]), ['2 of 3 are right so far', [], null, ['enough']]);
  assert.deepEqual(seen([right(1), wrong(2), unsure(3)]), ['1 of 3 is right so far', [], null, ['practise']]);
  assert.deepEqual(seen([wrong(1), unsure(2)]), ['We’re not sure yet', ['1 is not right yet.'], null, ['practise']]);
  const mixed = [right(1), empty(2), wrong(3), unsure(4)];
  assert.deepEqual(seen(mixed), ['1 right, 1 not done yet', ['1 is not right yet.'], null, ['practise']]);
  // a story whose last line is cut off
  assert.deepEqual(seen([unsure(1)], { writing: true }), ['We read Kai’s homework', [], null, ['practise']]);
  // she has the book, and counted the open one herself: nothing more is asked for
  const counted = view([right(1), { ...right(2), aiJudgement: 'uncertain' }], { needsPage });
  assert.deepEqual([counted.title, counted.needsPage, counted.actions], ['Both are right!', '', ['harder', 'enough']]);
  assert.equal(view([unsure(1)]).needsPage, '');
});

test('an old check’s two signs \\n are line breaks, and a formula keeps its own', () => {
  const [row] = questionsOf([{ ...wrong(1), studentAnswer: 'one\\ntwo', expectedAnswer: '$a \\neq b$' }]);
  assert.equal(row.wrote, 'one\ntwo');
  assert.equal(row.answer, '$a \\neq b$');
});

test('an old check: no empty boxes, and its comment only when it says more than the count', () => {
  const checks = [right(1), wrong(2)].map((check) => ({ ...check, say: undefined }));
  const old = (more) => checkView({ result: { checks, ...more } }, 'Kai');
  const plain = old({ explanation: 'Your learner added the bottom numbers, too.' });
  assert.deepEqual(plain.cards, []);
  assert.deepEqual(plain.say, []);
  assert.equal(plain.comment, 'Kai added the bottom numbers, too.');
  const why = old({ checks: [{ ...wrong(1), feedback: 'Your learner added them.' }] });
  assert.equal(why.rows[0].why, 'Kai added them.');
  assert.equal(old({ message: 'You got 1 out of 2 right.' }).comment, '');
  assert.equal(old({ explanation: 'Here is an overview of Kai’s completed fractions homework sheet.' }).comment, '');
  assert.equal(old({ explanation: 'Here are the results. Kai adds the 8s.' }).comment, 'Kai adds the 8s.');
  assert.equal(old({ message: 'Check the 8s.', explanation: 'Here is an overview.' }).comment, 'Check the 8s.');
  assert.equal(old({}).comment, '');
  assert.equal(view([right(1)], { explanation: 'An overview.' }).comment, '');
  assert.deepEqual(plain.actions, ['practise', 'ask']);
});
