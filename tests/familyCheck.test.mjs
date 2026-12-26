// What a homework's result shows, and when (Phase 1.71, design B6, B13, C7): every case of checkRules.js.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkView, fieldsOf, numberOf, questionsOf, stateOf } from '../src/areas/family/result/checkRules.js';
import { bySheet, nameOf } from '../src/areas/family/result/segments.js';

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
  // a part keeps its brackets, however many there are; only a bracket that nothing opened goes
  assert.deepEqual(
    [
      '3(b)',
      'Question 3 (b)',
      '3(b).',
      '10(b)',
      '12 (b) (ii):',
      '5)',
      '3a)',
      '(a)',
      'A1',
      'Kai 6',
      '3 (see the back)',
    ].map((label) => numberOf(label, 8)),
    ['3(b)', '3(b)', '3(b)', '10(b)', '12(b)(ii)', '5', '3a', '(a)', 'A1', '9', '9']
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
  assert.deepEqual([last.title, last.percent, last.next], ['Both are right!', 100, 'harder']);
  assert.deepEqual(
    last.cards.map(({ kind }) => kind),
    ['can']
  );
});

test('both answers on a question’s card, each in the colour of its state', () => {
  const seen = (check, writing) =>
    fieldsOf(questionsOf([check])[0], 'Kai', writing).map(({ label, text, is }) => `${label}: ${text} (${is})`);
  assert.deepEqual(seen(right(2)), ['Kai wrote: 4 (right)']); // the right one is the same
  assert.deepEqual(seen(wrong(2)), ['Kai wrote: 99 (not)', 'Right answer: 4 (right)']);
  assert.deepEqual(seen(empty(2)), ['Right answer: 4 (right)']);
  assert.deepEqual(seen({ ...unsure(2), studentAnswer: '7' }), ['We read: 7 (unsure)']);
  assert.deepEqual(seen(unsure(2)), []);
  const counted = { ...wrong(2), judgement: 'correct', aiJudgement: 'needs_work' };
  assert.deepEqual(seen(counted), ['Kai wrote: 99 (right)']); // hers is the word on what's right: nothing against it
  assert.deepEqual(seen({ ...counted, studentAnswer: '' }), ['Right answer: 4 (right)']);
  assert.deepEqual(seen(wrong(2), true), ['Kai wrote: 99 ()', 'Better: 4 (right)']);
});

test('all right: nothing to practise, something a bit harder', () => {
  const six = view([1, 2, 3, 4, 5, 6].map(right));
  assert.equal(six.title, 'All 6 are right!');
  assert.equal(six.percent, 100);
  assert.deepEqual(six.lead, []);
  assert.equal(six.next, 'harder');
  assert.equal(view([right(1)]).title, 'It’s right!');
  assert.equal(view([right(1), right(2)]).title, 'Both are right!');
});

test('some right: the count and its circle, which ones aren’t, then practise', () => {
  const some = view([right(1), wrong(2), right(3), right(4), right(5), wrong(6)]);
  assert.deepEqual([some.title, some.percent, some.number], ['4 of 6 are right', 67, '']);
  assert.deepEqual(some.lead, ['Not right yet: 2 and 6.']);
  assert.equal(some.next, 'practise');
  assert.equal(view([right(1), wrong(2)]).title, '1 of 2 is right');
  assert.equal(some.practise.level, 'Standard');
  assert.equal(some.practise.focus, 'Taking away. Kai adds.');
});

test('while something is open there is no circle, and the line under the title says which ones', () => {
  const gaps = view([right(1), wrong(2), right(3), empty(4), right(5), unsure(6)]);
  assert.deepEqual([gaps.title, gaps.percent], ['3 of 6 are right so far', null]);
  assert.deepEqual(gaps.lead, ['Not right yet: 2.', 'No answer yet: 4.', 'We’re not sure: 6.']);
  assert.equal(gaps.next, 'practise');
  assert.equal(gaps.practise.level, 'Standard'); // 3 of the 4 that can be marked
  const unread = view([right(1), right(2), right(3), wrong(4), wrong(5), unsure(6)]);
  assert.deepEqual([unread.title, unread.percent], ['3 of 6 are right so far', null]);
  assert.deepEqual(unread.lead, ['Not right yet: 4 and 5.', 'We’re not sure: 6.']);
  assert.equal(view([right(1), unsure(2)]).title, '1 of 2 is right so far');
});

test('the title never hides the ones that aren’t right, unless half and more isn’t done yet', () => {
  const seen = (...checks) => {
    const { title, number, lead } = view(checks);
    return [title, number, lead.join(' ')];
  };
  assert.deepEqual(seen(right(1), wrong(2), right(3), empty(4), wrong(5)), [
    '2 of 5 are right',
    '',
    'Not right yet: 2 and 5. No answer yet: 4.',
  ]);
  assert.deepEqual(seen(right(1), wrong(2), empty(3), empty(4)), [
    '1 right, 2\u00A0not\u00A0done\u00A0yet',
    '',
    'Not right yet: 2. No answer yet: 3 and 4.',
  ]);
  // hard or not goes by what was answered: 2 of 3, and 1 of 4
  assert.equal(
    seen(right(1), right(2), wrong(3), empty(4), empty(5), empty(6))[0],
    '2 right, 3\u00A0not\u00A0done\u00A0yet'
  );
  assert.equal(seen(right(1), right(2), wrong(3), empty(4), empty(5))[0], '2 of 5 are right');
  assert.deepEqual(seen(wrong(1), right(2), wrong(3), wrong(4), empty(5)), [
    'This was a hard one',
    '1 of 5 is right',
    'That’s OK. Look at number\u00A01 together. No answer yet: 5.',
  ]);
});

test('up to six of them have a name, with more there’s only how many', () => {
  const lead = (checks) => view(checks).lead.join(' ');
  const [one, two, three, four, five, six] = [1, 2, 3, 4, 5, 6].map(wrong);
  const rights = [11, 12, 13, 14, 15, 16, 17].map(right);
  assert.equal(lead([...rights, one, two, three, four, five, six]), 'Not right yet: 1, 2, 3, 4, 5 and 6.');
  assert.equal(
    lead([...rights, one, two, three, four, five, empty(6), unsure(7)]),
    '5 are not right yet. 1 has no answer yet. 1 we can’t check yet.'
  );
  const parts = [right(1), { ...wrong(1), label: '2(b)' }, { ...wrong(1), label: '5(a)(ii)' }, right(6), right(7)];
  assert.equal(lead(parts), 'Not right yet: 2(b) and 5(a)(ii).');
  // the title has said how many aren't done yet
  assert.equal(lead([right(1), wrong(2), ...[3, 4, 5, 6, 7, 8].map(empty)]), '1 is not right yet.');
  assert.equal(lead([right(1), ...[2, 3, 4, 5, 6, 7, 8].map(empty)]), '');
});

test('under 40 % right: kind words, the number small, where to look first, and an easy quiz', () => {
  const few = view([wrong(1), right(2), wrong(3), wrong(4)]);
  assert.deepEqual([few.title, few.number, few.percent], ['This was a hard one', '1 of 4 is right', 25]);
  assert.deepEqual(few.lead, ['That’s OK. Look at number\u00A01 together.']);
  assert.equal(few.next, 'practise');
  assert.equal(few.practise.level, 'Easy');
  const none = view([wrong(1), wrong(2), wrong(3), empty(4)]);
  assert.deepEqual([none.title, none.number, none.percent], [few.title, 'None of the 4 is right yet', null]);
  assert.deepEqual(none.lead, ['That’s OK. Look at number\u00A01 together.', 'No answer yet: 4.']);
  const one = view([wrong(1)]);
  assert.deepEqual([one.number, one.lead[0]], ['It isn’t right yet', 'That’s OK. Look at it together.']);
});

test('all that is written is right, but something is missing', () => {
  const almost = view([right(1), right(2), right(3), right(4), empty(5), empty(6)]);
  assert.equal(almost.title, '4 right, 2\u00A0not\u00A0done\u00A0yet'); // never "2 not / done yet"
  assert.deepEqual(almost.lead, ['No answer yet: 5 and 6.']);
  assert.deepEqual([almost.next, nameOf(almost.help)], ['help', 'number\u00A05']);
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
  assert.equal(nameOf(two.help), 'number\u00A02 on photo\u00A02');
  const lead = (...some) => said(view(some).lead.join(' '));
  // 2 is there twice, and is no name for one of them; the title has said how many aren't done yet
  assert.equal(lead(...checks), '');
  assert.equal(lead(...checks, on(2, wrong(3)), on(2, right(4))), '1 is not right yet. 1 has no answer yet.');
  assert.equal(lead(on(1, right(1)), on(2, empty(2)), on(2, empty(3))), 'No answer yet: 2 and 3.');
  assert.equal(lead(on(1, wrong(1)), on(2, wrong(1))), 'That’s OK. Look at number 1 on photo 1 together.');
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
      [bySheet(plain.rows).length, plain.rows[1].sheet, nameOf(plain.help)],
      [1, '', 'number\u00A02'],
      `${photos}`
    );
  }
});

test('nothing written, or nothing we can read', () => {
  const blank = view([empty(1), empty(2)]);
  assert.equal(blank.title, 'No answers yet');
  assert.equal(blank.next, 'help');
  const unread = view([unsure(1), unsure(2)]);
  assert.equal(unread.title, 'We’re not sure yet');
  assert.deepEqual(unread.lead, ['We’re not sure: 1 and 2.']);
  assert.equal(unread.next, ''); // asking is all there is to do
  const wrongToo = view([wrong(1), unsure(2), empty(3)]); // "none is right" could be untrue
  assert.equal(wrongToo.title, 'We’re not sure yet');
  assert.deepEqual(wrongToo.lead, ['Not right yet: 1.', 'No answer yet: 3.', 'We’re not sure: 2.']);
});

test('a piece of writing has no numbers', () => {
  const story = view([wrong(1), wrong(2)], { writing: true });
  assert.equal(story.title, 'We read Kai’s homework');
  assert.equal(story.percent, null);
  assert.deepEqual(story.lead, []);
  assert.doesNotMatch(story.title, /\d/);
  assert.equal(story.next, 'practise');
  assert.equal(view([], { writing: true, hardTopic: '', hard: '' }).next, '');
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

test('something isn’t in the photo: the AI’s sentence stands for "We’re not sure: 3.", and practising goes on', () => {
  const needsPage = 'The story is on pages 14 and 15. Please add a photo of them.';
  const seen = (checks, more) => {
    const { title, lead, percent, next, ...rest } = view(checks, { needsPage, ...more });
    assert.equal(rest.needsPage, needsPage);
    return [title, lead, percent, next];
  };
  // nothing could be marked
  assert.deepEqual(seen([unsure(1), unsure(2)]), ['We need one more photo', [], null, '']);
  const gap = ['We need one more photo', ['No answer yet: 2.'], null, ''];
  assert.deepEqual(seen([unsure(1), empty(2)]), gap);
  // some are marked: the title stays
  assert.deepEqual(seen([right(1), right(2), unsure(3)]), ['2 of 3 are right so far', [], null, '']);
  const which = ['Not right yet: 2.'];
  assert.deepEqual(seen([right(1), wrong(2), unsure(3)]), ['1 of 3 is right so far', which, null, 'practise']);
  assert.deepEqual(seen([unsure(1), wrong(2)]), ['We’re not sure yet', which, null, 'practise']);
  const mixed = [right(1), wrong(2), empty(3), unsure(4)];
  assert.deepEqual(seen(mixed), ['1 of 4 is right so far', [...which, 'No answer yet: 3.'], null, 'practise']);
  // a story whose last line is cut off
  assert.deepEqual(seen([unsure(1)], { writing: true }), ['We read Kai’s homework', [], null, 'practise']);
  // she has the book, and counted the open one herself: nothing more is asked for
  const counted = view([right(1), { ...right(2), aiJudgement: 'uncertain' }], { needsPage });
  assert.deepEqual([counted.title, counted.needsPage, counted.next], ['Both are right!', '', 'harder']);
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
  assert.equal(plain.next, 'practise');
});
