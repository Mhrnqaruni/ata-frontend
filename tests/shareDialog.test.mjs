// The Share dialog's rules (Phase 1.52 S4.1; design §3.1, §3.2 and §5; SOT-2): who has an item, what was chosen, whether it
// can be saved and what the main button says, when access is taken away, which teachers are listed, and the words.
// Area: organizations
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({
  stdin: {
    contents: `export * from './src/areas/organizations/share/shareRules.js';
export { SHARE } from './src/areas/organizations/share/shareWords.js';
export { neverShownIn } from './src/areas/quizzes/words.js';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'error',
});
const r = await import(`data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`);

const ana = { id: 'u-ana', name: 'Ana Diaz' };
const jo = { id: 'u-jo', name: 'Jo Patel' };
const mike = { id: 'u-mike', name: 'Mike Okafor' };
const rosa = { id: 'u-rosa', name: 'Rosa Kim' };
const everyone = { kind: 'everyone', people: [] };
const some = (...people) => ({ kind: 'people', people });
const ids = (list) => list.map((person) => person.id);

test("who has an item is read from the server's shared_with, and nothing is null", () => {
  assert.equal(r.readSharedWith(null), null);
  assert.equal(r.readSharedWith(undefined), null);
  assert.equal(r.readSharedWith({ kind: 'none', people: [] }), null);
  assert.equal(r.readSharedWith({ kind: 'friends', people: [] }), null);
  assert.deepEqual(r.readSharedWith({ kind: 'everyone', people: [] }), everyone);
  assert.deepEqual(
    r.readSharedWith({
      kind: 'people',
      people: [
        { user_id: 'u-jo', name: 'Jo Patel' },
        { user_id: '', name: 'x' },
      ],
    }),
    some(jo),
    'user_id becomes id, and a row with no id is dropped'
  );
  assert.deepEqual(r.readSharedWith({ kind: 'people', people: [] }), some(), 'every chosen teacher has left');
  assert.deepEqual(r.readSharedWith({ kind: 'people' }), some());
});

test('the dialog opens on what it is now, with the chosen teachers ticked', () => {
  assert.equal(r.choiceOf(null), 'none');
  assert.equal(r.choiceOf(everyone), 'everyone');
  assert.equal(r.choiceOf(some(jo)), 'people');
  assert.deepEqual(r.pickedOf(some(jo, ana)), ['u-jo', 'u-ana']);
  assert.deepEqual(r.pickedOf(everyone), []);
  assert.deepEqual(r.pickedOf(null), []);
  assert.equal(r.hasViewers(null), false);
  assert.equal(r.hasViewers(everyone), true);
  assert.equal(r.hasViewers(some(jo)), true);
  assert.equal(r.hasViewers(some()), false, 'a share whose teachers have all left has nobody');
});

test('Save waits for a change, and specific teachers needs 1 to 50 ticked', () => {
  assert.equal(r.canSave(null, 'none', []), false, 'nothing changed');
  assert.equal(r.canSave(null, 'everyone', []), true);
  assert.equal(r.canSave(null, 'people', []), false, 'Tick at least one teacher');
  assert.equal(r.canSave(null, 'people', ['u-jo']), true);
  assert.equal(r.canSave(everyone, 'everyone', []), false);
  assert.equal(r.canSave(everyone, 'none', []), true);
  assert.equal(r.canSave(some(jo, ana), 'people', ['u-ana', 'u-jo']), false, 'the same teachers in another order');
  assert.equal(r.canSave(some(jo, ana), 'people', ['u-ana']), true, 'one unticked');
  assert.equal(r.canSave(some(jo), 'people', ['u-jo', 'u-ana']), true, 'one more ticked');
  assert.equal(r.canSave(some(jo), 'people', []), false, 'unticking the last one is not a save');
  assert.equal(r.canSave(some(jo), 'everyone', ['u-jo']), true);
  assert.equal(r.canSave(some(), 'people', []), false, 'a share with nobody left, and nobody ticked');
  const fifty = Array.from({ length: 50 }, (_, index) => `u${index}`);
  assert.equal(r.canSave(null, 'people', fifty), true);
  assert.equal(r.canSave(null, 'people', [...fifty, 'u50']), false, 'the 51st is refused');
});

test('the main button says the result: Share, Save or Stop sharing', () => {
  assert.equal(r.primaryOf(null, 'none'), 'share', 'nothing shared and nothing chosen: Share, waiting for a change');
  assert.equal(r.primaryOf(null, 'everyone'), 'share');
  assert.equal(r.primaryOf(null, 'people'), 'share');
  assert.equal(r.primaryOf(everyone, 'people'), 'save');
  assert.equal(r.primaryOf(some(jo), 'everyone'), 'save');
  assert.equal(r.primaryOf(some(jo), 'people'), 'save');
  assert.equal(r.primaryOf(everyone, 'none'), 'stop');
  assert.equal(r.primaryOf(some(jo), 'none'), 'stop');
  assert.equal(r.primaryOf(some(), 'none'), 'stop', 'a share nobody is left in is still shared');
});

test('the warning shows only while the change takes access away from someone who has it', () => {
  assert.equal(r.losesAccess(null, 'everyone', []), false, 'nothing was shared');
  assert.equal(r.losesAccess(null, 'none', []), false);
  assert.equal(r.losesAccess(everyone, 'none', []), true, 'to Only you');
  assert.equal(r.losesAccess(some(jo), 'none', []), true);
  assert.equal(r.losesAccess(everyone, 'people', ['u-jo']), true, 'All teachers to Specific teachers');
  assert.equal(r.losesAccess(some(jo, ana), 'people', ['u-jo']), true, 'one unticked');
  assert.equal(r.losesAccess(some(jo), 'people', ['u-jo', 'u-ana']), false, 'adding someone takes nothing away');
  assert.equal(r.losesAccess(some(jo), 'everyone', ['u-jo']), false, 'widening');
  assert.equal(r.losesAccess(everyone, 'everyone', []), false);
  assert.equal(r.losesAccess(some(), 'none', []), false, 'nobody has it, so nobody loses it');
});

test('ticking works one teacher at a time and stops at 50', () => {
  assert.deepEqual(r.toggled([], 'a'), ['a']);
  assert.deepEqual(r.toggled(['a', 'b'], 'a'), ['b']);
  const fifty = Array.from({ length: 50 }, (_, index) => `u${index}`);
  assert.equal(r.toggled(fifty, 'extra'), fifty, 'the 51st is not ticked');
  assert.deepEqual(r.toggled(fifty, 'u3').length, 49, 'but any can be unticked');
});

test('the teachers listed leave out the owner, keep who has it now, and put them first, then by name', () => {
  const people = [rosa, ana, mike, jo]; // the server's list: without the caller
  assert.deepEqual(ids(r.listTeachers(people, null)), ['u-ana', 'u-jo', 'u-mike', 'u-rosa']);
  assert.deepEqual(ids(r.listTeachers(people, some(rosa, jo))), ['u-jo', 'u-rosa', 'u-ana', 'u-mike'], 'chosen first');
  assert.deepEqual(ids(r.listTeachers(people, null, { id: 'u-mike', name: 'Mike Okafor' })), [
    'u-ana',
    'u-jo',
    'u-rosa',
  ]);
  const caller = { id: 'u-sam', name: 'Sam Lee' };
  assert.deepEqual(
    ids(r.listTeachers(people, some(caller), { id: 'u-mike', name: 'Mike Okafor' })),
    ['u-sam', 'u-ana', 'u-jo', 'u-rosa'],
    "an admin who has a colleague's item is ticked, though the server's list leaves the admin out"
  );
  assert.deepEqual(r.listTeachers(undefined, null), []);
  assert.deepEqual(r.listTeachers([], some(jo)), [jo], 'a teacher who has it is listed even if the list is empty');
});

test("with only the owner's name, the owner is left out when that names one teacher, and a namesake stays", () => {
  const people = [ana, { id: 'u-ana2', name: 'Ana Diaz' }, jo];
  assert.deepEqual(ids(r.listTeachers([ana, jo], null, { id: null, name: 'Ana Diaz' })), ['u-jo']);
  assert.deepEqual(
    ids(r.listTeachers(people, null, { id: null, name: 'Ana Diaz' })),
    ['u-ana', 'u-ana2', 'u-jo'],
    'two teachers with the name: neither is dropped'
  );
  assert.deepEqual(ids(r.listTeachers(people, null, { id: 'u-ana2', name: 'Ana Diaz' })), ['u-ana', 'u-jo'], 'by id');
});

test('searching the teachers matches every word in any case, and a blank search keeps them all', () => {
  const list = [ana, jo, mike, rosa];
  assert.deepEqual(ids(r.filterTeachers(list, '')), ids(list));
  assert.deepEqual(ids(r.filterTeachers(list, '   ')), ids(list));
  assert.deepEqual(ids(r.filterTeachers(list, 'PAT')), ['u-jo']);
  assert.deepEqual(ids(r.filterTeachers(list, 'k')), ['u-mike', 'u-rosa'], 'Okafor and Kim');
  assert.deepEqual(ids(r.filterTeachers(list, 'ana diaz')), ['u-ana']);
  assert.deepEqual(r.filterTeachers(list, 'ana patel'), []);
  assert.deepEqual(ids(r.filterTeachers(list, undefined)), ids(list));
});

test("the snackbar after a save says who has it now, in design.md's words", () => {
  assert.equal(r.savedMessage('everyone', [], 'Oak Primary School'), 'Shared with all teachers in Oak Primary School');
  assert.equal(r.savedMessage('people', ['Jo Patel'], 'Oak'), 'Shared with Jo Patel');
  assert.equal(r.savedMessage('people', ['Jo Patel', 'Ana Diaz', 'Rosa Kim'], 'Oak'), 'Shared with 3 teachers');
  assert.equal(r.savedMessage('none', [], 'Oak'), 'No longer shared');
});

test("the Shared chip's tooltip names who has it", () => {
  assert.equal(r.whoHasIt(null, 'Oak'), '');
  assert.equal(r.whoHasIt(everyone, 'Oak Primary School'), 'Shared with all teachers in Oak Primary School');
  assert.equal(r.whoHasIt(some(jo), 'Oak'), 'Shared with Jo Patel');
  assert.equal(r.whoHasIt(some(jo, ana), 'Oak'), 'Shared with Jo Patel and 1 other');
  assert.equal(r.whoHasIt(some(jo, ana, mike), 'Oak'), 'Shared with Jo Patel and 2 others');
  assert.equal(r.whoHasIt(some(), 'Oak'), 'No teacher has it now');
});

test('the dialog says what design.md says, and a refused recipient list names the organisation', () => {
  const s = r.SHARE;
  assert.equal(s.title('Fractions check'), 'Share “Fractions check”');
  assert.equal(s.owner('Jo Patel'), 'Owner: Jo Patel');
  assert.equal(
    [s.who, s.onlyYou, s.specific, s.menu].join(' | '),
    'Who can see it | Only you | Specific teachers | Share…'
  );
  assert.equal(s.onlyOwner('Jo Patel'), 'Only Jo Patel');
  assert.equal(s.everyone('Oak Primary School'), 'All teachers in Oak Primary School');
  assert.equal(s.selected(2), '2 selected');
  assert.equal(s.upTo('Oak'), 'Up to 50 teachers. For more, choose All teachers in Oak.');
  assert.equal(s.meaningQuiz, 'Teachers can see it and make their own copy. Only you can edit it.');
  assert.equal(
    s.meaningQuizOwner('Jo Patel'),
    'Teachers can see it and make their own copy. Only Jo Patel can edit it.'
  );
  assert.equal(s.meaningFile, 'Teachers can open it, download it and make quizzes from it.');
  assert.equal(s.loseQuiz, 'Teachers lose access. Copies they made stay with them.');
  assert.equal(s.loseFile, 'Teachers lose access. Quizzes made from it keep their questions.');
  assert.equal(
    [s.share, s.save, s.stop, s.sharing, s.saving].join(' | '),
    'Share | Save | Stop sharing | Sharing… | Saving…'
  );
  assert.equal(s.failed, "Couldn't save. Try again.");
  assert.equal(
    r.refusalFor('RECIPIENTS_INVALID', 'Oak'),
    "A teacher you chose isn't in Oak any more. Check the list, then try again."
  );
  assert.equal(r.refusalFor('ADMIN_ONLY', 'Oak'), '');
  assert.equal(r.refusalFor(undefined, 'Oak'), '');
});

test('no word the quiz pages never show is in the sharing words', () => {
  const text = Object.values(r.SHARE)
    .map((value) => (typeof value === 'function' ? value('Oak', 2) : String(value)))
    .join(' ');
  assert.deepEqual(r.neverShownIn(text), []);
});
