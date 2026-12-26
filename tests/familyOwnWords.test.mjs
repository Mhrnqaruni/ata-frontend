// A parent's own name and labels (follow-up, F3): what stands in the window, what a press and "Add" do, what "Save"
// sends, and where her name stands.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { stepCard } from '../src/areas/family/home/cardWords.js';
import { whatItWas } from '../src/areas/family/result/headRules.js';
import { titleOf } from '../src/areas/family/things/thingRules.js';
import { added, LONGEST, MOST, opened, pressed, toSave } from '../src/areas/family/work/ownWords.js';
import { rowTitle } from '../src/areas/family/work/workWords.js';

const NOW = new Date(2026, 11, 26, 19, 0);
const OURS = 'Fractions and English';
const NOTHING = { name: '', labels: [], all: [] };
const HERS = { name: '', labels: ['Exam'], all: ['Do again', 'Exam', 'For Mr Shah'] };
const type = (page, typed) => added({ ...page, typed });

test('today’s name stands in the field: hers, else ours', () => {
  assert.equal(opened(NOTHING, OURS).name, OURS);
  assert.equal(opened({ ...NOTHING, name: 'Friday sheet' }, OURS).name, 'Friday sheet');
});

test('the very first time three labels stand there as a help, later only hers, the ones of this thing first', () => {
  assert.deepEqual(opened(NOTHING, OURS).all, ['Do again', 'For the teacher', 'Exam']);
  assert.deepEqual(opened(NOTHING, OURS).on, []);
  assert.deepEqual(opened(HERS, OURS).all, ['Exam', 'Do again', 'For Mr Shah']);
  assert.deepEqual(opened(HERS, OURS).on, ['Exam']);
  assert.deepEqual(
    opened({ ...HERS, all: [] }, OURS).all,
    ['Exam'],
    'the others didn’t come: this thing’s stand there'
  );
});

test('a press puts a label on, the next one takes it off, and it stays there to be pressed again', () => {
  const on = pressed(opened(HERS, OURS), 'Do again');
  assert.deepEqual(on.on, ['Exam', 'Do again']);
  const off = pressed(on, 'Exam');
  assert.deepEqual(off.on, ['Do again']);
  assert.ok(off.all.includes('Exam'));
});

test('"Add" puts a new one there, pressed; "exam" is the "Exam" that she has', () => {
  const page = opened(HERS, OURS);
  const own = type(page, '  Every   Sunday ');
  assert.deepEqual([own.on, own.typed], [['Exam', 'Every Sunday'], '']);
  assert.equal(own.all.at(-1), 'Every Sunday');
  assert.deepEqual(type(page, 'DO AGAIN').on, ['Exam', 'Do again']);
  assert.deepEqual(type(page, 'DO AGAIN').all, page.all);
  assert.deepEqual(type(page, 'exam').on, ['Exam']);
  assert.deepEqual(type(page, '   ').all, page.all);
  assert.deepEqual(type(opened(NOTHING, OURS), '⭐').on, ['⭐']);
});

test('"Save" sends the whole, also what she typed and didn’t add; our own name isn’t one of hers', () => {
  const page = opened(HERS, OURS);
  assert.deepEqual(toSave(page, OURS), { name: '', labels: ['Exam'] });
  assert.deepEqual(toSave({ ...page, typed: 'Hard' }, OURS), { name: '', labels: ['Exam', 'Hard'] });
  assert.deepEqual(toSave({ ...page, name: ' Miss Patel’s  Friday sheet ' }, OURS).name, 'Miss Patel’s Friday sheet');
  assert.equal(toSave({ ...page, name: '  ' }, OURS).name, '');
  assert.deepEqual([LONGEST, MOST], [{ name: 60, label: 30 }, 5]);
});

test('her name stands after the kind, exactly as she typed it, and on a question alone', () => {
  const at = new Date(2026, 11, 12, 18, 0).toISOString();
  const title = (item) => rowTitle({ kind: 'homework', title: 'Adding fractions', at, ...item }, NOW);
  assert.equal(title({ ownName: 'Miss Patel’s Friday sheet' }), 'Homework: Miss Patel’s Friday sheet');
  assert.equal(title({ ownName: 'The Letters' }), 'Homework: The Letters', 'ours would get a small letter');
  assert.equal(title({ ownName: 'scan.pdf', title: '' }), 'Homework: scan.pdf');
  assert.equal(title({ kind: 'question', title: 'Why is the sky blue?', ownName: 'Sky' }), 'Sky');
  assert.equal(title({ ownName: 'Sky', serious: true }), 'Homework');
  assert.equal(title({ ownName: null }), 'Homework: adding fractions');
  assert.equal(titleOf({ kind: 'story', title: 'The Romans', ownName: 'For Grandma' }, NOW), 'Story: For Grandma');
  const was = whatItWas({ kind: 'quiz', title: 'Romans', ownName: 'Friday quiz', at: NOW.toISOString() }, NOW);
  assert.equal(was, 'Quiz: Friday quiz\u00A0· today');
});

test('Home’s card has her name, too, and ours again where it’s too long', () => {
  const step = { row: 'goon', kind: 'quiz', name: 'Adding fractions', done: 2, of: 5, at: NOW.toISOString() };
  const title = (more) => stepCard({ ...step, ...more }, { displayName: 'Kai', helps: [] }, NOW).was.title;
  assert.equal(title({}), 'Quiz: adding fractions');
  assert.equal(title({ ownName: 'The Sunday quiz' }), 'Quiz: The Sunday quiz');
  assert.equal(title({ row: 'paper', kind: 'test', ownName: 'The Letters' }), 'Kai’s test: The Letters');
  assert.equal(title({ ownName: 'A very long name that nobody could ever read on a phone' }), 'Kai’s quiz');
});
