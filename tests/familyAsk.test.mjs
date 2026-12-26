// What a talk shows when (Phase 1.71, design B4; follow-up 2, K9 to K11): the example questions, the parts of an answer, what
// practising asks for, the words when something didn't work, our letters for sums, and the numbers to ring.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DID_NOT_WORK,
  answerParts,
  examples,
  photoNamed,
  practiseFrom,
  sendProblem,
  isShut,
  stillAnswering,
  stillReading,
  talkChanged,
  testAsked,
  inSentence,
  wordFor,
} from '../src/areas/family/ask/talkRules.js';
import rehypeOurSums from '../src/areas/family/ask/ourSums.js';
import { curly } from '../src/areas/family/ui/inSentence.js';
import { safeMarkdownUrl } from '../src/areas/family/familyPresentation.js';

test('a topic reads inside a sentence, and a right-to-left name stays in its place', () => {
  assert.equal(inSentence('Adding fractions'), 'adding fractions');
  assert.equal(curly('Say "half" and "a quarter".'), 'Say “half” and “a quarter”.');
  assert.equal(inSentence('King Henry VIII'), 'King Henry VIII');
  assert.equal(inSentence('The Romans'), 'The Romans');
  const [first, , third] = examples({ name: 'سارة', year: 'Year 2' });
  assert.equal(first, 'How do I explain fractions to \u2068سارة\u2069?');
  assert.ok(third.startsWith('\u200E\u2068سارة\u2069 doesn’t'));
});

test('the three questions name the child, the newest topic and the year', () => {
  assert.deepEqual(examples({ name: 'Kai', year: 'Year 4', topic: 'Adding fractions' }), [
    'How do I explain adding fractions to Kai?',
    'What should Kai know in Year 4?',
    'Kai doesn’t want to do homework. What can I do?',
  ]);
  assert.equal(examples({ name: 'Kai', topic: 'Romans in Britain' })[0], 'How do I explain Romans in Britain to Kai?');
  assert.equal(examples({ name: 'Kai' })[0], 'How do I explain fractions to Kai?');
  assert.equal(examples({ name: 'Kai' })[1], 'What should Kai learn at school this year?');
});

const answer = (result, more = {}) => ({ status: 'completed', result, ...more });
const SAY = '> **Say to Kai:** We have a pizza.';
const full = { explanation: `Think of a pizza.\n\n${SAY}`, answer: '5/8', serious: false, practise: 'Fractions' };

test('an answer has its text for the parent, the words for the child, and what helps when the child is stuck', () => {
  const reply = 'The bottom number stays.\n\n1. Add the tops.\n2. **5/8**';
  const said = { say: 'How many boxes?', stuck: 'draw it together.', practise: 'Fractions', wants: '', serious: false };
  const { state, serious, ...parts } = answerParts(answer({ reply, ...said, explanation: 'all in one' }));
  assert.deepEqual([state, serious], ['answer', false]);
  const { say, stuck, practise, wants } = said;
  assert.deepEqual(parts, { text: reply, say, stuck, answer: '', practise, wants, number: '', isAbout: true });
  assert.equal(answerParts(answer({ reply, number: '3(b)' })).number, '3(b)');
  // A question about how Kai is doing has only the text.
  assert.deepEqual(answerParts(answer({ reply: 'Well.', say: '', stuck: '' })).isAbout, false);
});

test('an answer from before has it all in its text, and the right answer stands there openly', () => {
  const { text, say, answer: right, practise, isAbout } = answerParts(answer(full));
  assert.deepEqual([text, say, right, practise, isAbout], [full.explanation, '', '5/8', 'Fractions', true]);
});

test('an answer to "make me a test" says so, and a serious one never does', () => {
  const button = { explanation: 'I can make Kai a test about acids.\nPress the button below.', answer: '' };
  assert.equal(answerParts(answer({ ...button, practise: 'Acids', wants: 'test' })).wants, 'test');
  assert.equal(answerParts(answer({ ...button, wants: 'test' }, { serious: true })).wants, undefined);
});

test('the number and the level of her words go along to the test', () => {
  assert.equal(testAsked('Acids', 'Make me an exam on acids, 12 questions'), '12 questions on Acids');
  const paper = 'Make a practice exam paper from these pages. 12 hard questions, some long. I want to print it.';
  assert.equal(testAsked('Adding fractions', paper), '12 hard questions on adding fractions');
  assert.equal(testAsked('Adding fractions', 'a test with easy sums'), 'easy questions on adding fractions');
  assert.equal(testAsked('Acids', 'one question about acids, as a test'), '1 question on Acids');
  assert.equal(
    testAsked('Acids', 'a test with thirty questions'),
    '20 questions on Acids',
    'as many as a test can have'
  );
  assert.equal(testAsked('Acids', 'can you make a test about acids'), 'Acids');
  assert.equal(testAsked('', 'a test with 8 questions'), '8 questions');
  assert.equal(testAsked('', 'make me a test'), '');
});

test('a serious answer has nothing but its text', () => {
  for (const serious of [answer(full, { serious: true }), answer({ ...full, reply: 'x', serious: true })])
    assert.deepEqual(answerParts(serious), { state: 'answer', serious: true, text: full.explanation, isAbout: false });
});

test('a greeting is about nothing; waiting, and an answer that did not work', () => {
  assert.equal(answerParts(answer({ explanation: 'Hello! What shall we look at?', answer: '' })).isAbout, false);
  assert.equal(answerParts({ status: 'queued' }).state, 'waiting');
  assert.deepEqual(answerParts({ status: 'failed' }), { state: 'failed' });
});

test('practising is a quiz from the photo, else about the topic', () => {
  assert.deepEqual(practiseFrom(['m1'], 'adding fractions'), {
    kind: 'quiz',
    materialIds: ['m1'],
    focus: 'adding fractions',
  });
  assert.deepEqual(practiseFrom([], 'adding fractions'), { kind: 'quiz', topic: 'adding fractions' });
});

test('what came with a question is a photo only when it is one', () => {
  assert.equal(wordFor([{ mime: 'image/jpeg' }]), 'photo');
  assert.equal(wordFor([{ mime: 'image/jpeg' }, { mime: 'application/pdf' }]), 'files');
  assert.equal(wordFor(undefined), 'file'); // after a reload
});

test('a question that names a photo shows that one', () => {
  assert.equal(photoNamed('Help us with number\u00A03 on photo\u00A02.'), 2);
  assert.equal(photoNamed('What does she want in photo 10?'), 10);
  for (const none of ['Help us with number\u00A03.', 'Is this photo OK?', 'It’s the 2nd photo', ''])
    assert.equal(photoNamed(none), 0, none);
});

const no = (status, detail) => ({ response: { status, data: { detail } } });

test('the server’s "no" is read for what to do next', () => {
  const indexing = no(409, 'Your materials are still being indexed. Check Materials for progress, then try again.');
  assert.equal(stillReading(indexing), true);
  assert.equal(talkChanged(no(409, 'Conversation changed. Refresh before sending again.')), true);
  assert.equal(stillAnswering(no(409, 'Please wait for the current reply.')), true);
  assert.equal(isShut(no(409, 'Finish this test first.')), true);
  assert.equal(sendProblem(no(422, 'There’s no such question here.')), DID_NOT_WORK);
  assert.doesNotMatch(sendProblem(indexing), /material/i);
  assert.doesNotMatch(sendProblem(indexing), /photo/); // nobody knows here what it was
  const spent = "That's all for today. You can ask for more tomorrow. Everything is saved."; // the server's own
  assert.equal(sendProblem(no(429, spent)), spent);
});

test('only the numbers for help can be rung', () => {
  for (const number of ['999', '111', '101', '08001111', '08088005000', '08082000247', '116123'])
    assert.equal(safeMarkdownUrl(`tel:${number}`), `tel:${number}`);
  assert.equal(safeMarkdownUrl('tel:09011234567'), '');
  assert.equal(safeMarkdownUrl('tel:999;x'), '');
  assert.equal(safeMarkdownUrl('javascript:alert(1)'), '');
});

const el = (tagName, children = [], properties = {}) => ({ type: 'element', tagName, properties, children });
const txt = (value) => ({ type: 'text', value });
const drawn = (tree) => {
  rehypeOurSums()(tree);
  return tree;
};

const math = (value) => el('code', [txt(value)], { className: ['language-math', 'math-inline'] });

test('a simple formula and "3/8" are drawn with our letters; a root stays with the maths font', () => {
  const tree = drawn(el('p', [math('\\frac{3}{8}'), txt(' and 5/8 of it'), math('\\sqrt{2}')]));
  const [first, , plain, , root] = tree.children;
  const fraction = (sum) => sum.children[0].children[0]; // in the box of its sum, and in what holds its signs
  assert.deepEqual(fraction(first).properties.className, ['pa-frac']);
  assert.equal(fraction(first).properties.ariaLabel, '3 over 8');
  assert.equal(fraction(plain).properties.ariaLabel, '5 over 8');
  assert.equal(root.tagName, 'code');
});

test('the signs beside a sum or a formula go into it, also in a talk', () => {
  const words = (node) => node.value ?? node.children.map(words).join('');
  const talk = ['It costs £', math('3 + 2'), ' (', math('\\sqrt{2}'), '). Rose ', math('\\rightarrow'), ' Aphid'];
  const tree = drawn(
    el(
      'p',
      talk.map((child) => (typeof child === 'string' ? txt(child) : child))
    )
  );
  assert.deepEqual(tree.children.map(words), [
    'It costs ',
    '£3\u00a0+ 2',
    ' ',
    '\\text{(}\\sqrt{2}\\text{).}',
    ' Rose\u00a0→  Aphid',
  ]);
});

test('a quote that begins "Say to" is marked for the yellow box', () => {
  const quote = el('blockquote', [el('p', [el('strong', [txt('Say to Kai:')]), txt(' Look.')])]);
  drawn(el('div', [quote]));
  assert.equal(quote.properties.dataSaid, '');
  assert.deepEqual(quote.children[0].children[0].properties.className, ['pa-say-name']);
  assert.equal(quote.children[0].children[0].children[0].value, 'Say to Kai'); // no colon, as on every page
  const other = el('blockquote', [el('p', [txt('A plain quote.')])]);
  drawn(el('div', [other]));
  assert.equal(other.properties.dataSaid, undefined);
});

test('the right answer of one from before stands under its first yellow box, not under "Now Kai tries number 3 alone"', () => {
  const quote = () => el('blockquote', [el('p', [txt('Look.')])]);
  const alone = el('p', [txt('Now Kai tries number 3 alone.')]);
  const order = (...children) => {
    const tree = el('div', children);
    rehypeOurSums({ answer: true })(tree);
    return tree.children.map((child) => child.tagName);
  };
  assert.deepEqual(order(el('p'), quote(), alone, quote()), ['p', 'blockquote', 'footer', 'p', 'blockquote']);
  assert.deepEqual(order(el('p'), alone), ['p', 'p', 'footer']); // no yellow box: at the end
  const steps = el('ol', [el('li', [el('p'), quote()])]);
  assert.deepEqual(order(steps, alone), ['ol', 'p']);
  assert.equal(steps.children[0].children.at(-1).tagName, 'footer'); // a box inside a step
  assert.ok(!drawn(el('div', [quote()])).children.some((child) => child.tagName === 'footer')); // no answer, no place
});
