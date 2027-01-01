// Deleting the organisation (Phase 1.52 S4.4; design §3.8 and §5; SOT-7): the name that has to be typed, the words of the card,
// the dialog and what everyone else is told, and the call with its refusals.
// Area: organizations
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const standIns = {
  api: `export default { delete: (url, config) => globalThis.__api('delete', url, config) };`,
  queryCache: 'export const sessionGeneration = () => 3; export const invalidateTeacher = async () => {};',
};
const bundle = await build({
  stdin: {
    contents: `export { nameMatches } from './src/areas/organizations/orgRules.js';
export { DELETE, codeWords } from './src/areas/organizations/orgWords.js';
export { SPACES } from './src/areas/organizations/words.js';
export { codeOf, deleteOrganization } from './src/services/organizationService.js';
export { neverShownIn } from './src/areas/quizzes/words.js';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        b.onResolve({ filter: /(^|\/)(api|queryCache)$/ }, (args) => ({
          path: args.path.split('/').pop(),
          namespace: 'stand-in',
        }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: standIns[args.path] }));
      },
    },
  ],
});
const m = await import(`data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`);
const OAK = 'Oak Primary School';

test('Delete organisation waits for the name, ignoring capitals and spaces, and reading ’ as an apostrophe', () => {
  assert.equal(m.nameMatches(OAK, OAK), true);
  assert.equal(m.nameMatches('oak primary school', OAK), true, 'capitals are ignored');
  assert.equal(m.nameMatches('  Oak   Primary  School ', OAK), true, 'trimmed, and runs of spaces count as one');
  assert.equal(m.nameMatches('Oak Primary', OAK), false, 'a part of it is not enough');
  assert.equal(m.nameMatches('Oak Primary School 2', OAK), false);
  assert.equal(m.nameMatches('', OAK), false, 'an empty box never matches');
  assert.equal(m.nameMatches('   ', '   '), false, 'and nor does a blank one');
  assert.equal(m.nameMatches(undefined, OAK), false);
  assert.equal(m.nameMatches("St Mary's School", 'St Mary’s School'), true, 'the straight apostrophe is the curly one');
  assert.equal(m.nameMatches('St Mary’s School', "St Mary's School"), true, 'and the other way round');
  assert.equal(m.nameMatches('St Marys School', "St Mary's School"), false, 'but a missing one is a different name');
});

test('the card, the dialog and the message say what design.md says', () => {
  const d = m.DELETE;
  assert.equal(d.cardTitle, 'Leave or delete');
  assert.equal(d.rowTitle(OAK), 'Delete Oak Primary School');
  assert.equal(d.rowLine, "Ends everyone's access and stops every invite link. Personal spaces aren't touched.");
  assert.equal(d.button, 'Delete organisation');
  assert.equal(d.title(OAK), 'Delete Oak Primary School?');
  assert.equal(d.lose(14, OAK), 'All 14 teachers lose access to Oak Primary School.');
  assert.equal(d.lose(2, OAK), 'Both teachers lose access to Oak Primary School.');
  assert.equal(d.lose(1, OAK), 'You lose access to Oak Primary School.', 'a lone teacher is not "All 1 teachers"');
  assert.equal(d.ends, 'Live quizzes and open homework end for students now.', 'the second of the four lines');
  assert.equal(
    d.nobody,
    'Every teacher can take their own work back for 30 days. Nobody can open anything else.',
    'Phase 1.58'
  );
  assert.equal(d.undo, "You can't undo this.");
  assert.equal(d.personal, "Personal spaces aren't touched.");
  assert.equal(`${d.confirmBefore}${OAK}${d.confirmAfter}`, 'Type Oak Primary School to confirm');
  assert.equal(d.deleting, 'Deleting…');
  assert.equal(d.failed, "Couldn't delete the organisation. Try again.");
  assert.equal(d.deleted(OAK), 'Oak Primary School was deleted');
});

test('everyone else is told it was deleted, and not that their work stays there', () => {
  assert.equal(m.SPACES.deletedTitle(OAK), 'Oak Primary School was deleted');
  assert.equal(m.SPACES.deletedTitle(null), 'Your organisation was deleted');
  assert.equal(m.SPACES.deletedLine, 'An admin deleted it.');
  assert.equal(m.SPACES.ok, 'OK');
  assert.equal(m.SPACES.removedLine, 'Your work is still there.', 'only the removed dialog says so');
});

test('a refused delete says why, and any other failure says it could not be done', () => {
  assert.equal(m.codeWords('NAME_MISMATCH', OAK, m.DELETE.failed), "That isn't the organisation's name.");
  assert.equal(m.codeWords('ORGANIZATION_DELETED', OAK, m.DELETE.failed), 'This organisation was deleted.');
  assert.equal(m.codeWords('ADMIN_ONLY', OAK, m.DELETE.failed), 'Only admins can do this.');
  assert.equal(m.codeWords('TRY_AGAIN', OAK, m.DELETE.failed), "Couldn't finish. Try again.");
  assert.equal(m.codeWords('SOMETHING_NEW', OAK, m.DELETE.failed), "Couldn't delete the organisation. Try again.");
  assert.equal(m.codeWords('', OAK, m.DELETE.failed), "Couldn't delete the organisation. Try again.");
});

test('the call deletes the organisation with the typed name in its body, and a refusal keeps its code', async () => {
  const seen = [];
  globalThis.__api = async (method, url, config) => {
    seen.push([method, url, config]);
    return { status: 204 };
  };
  await m.deleteOrganization('org 1', '  oak primary school ');
  assert.deepEqual(seen, [
    ['delete', '/api/organizations/org%201', { data: { confirm_name: '  oak primary school ' } }],
  ]);
  globalThis.__api = async () => {
    throw { response: { status: 422, data: { detail: 'x', code: 'NAME_MISMATCH' } } };
  };
  await assert.rejects(m.deleteOrganization('org-1', 'nope'), (error) => m.codeOf(error) === 'NAME_MISMATCH');
});

test('no word the quiz pages never show is in the delete words', () => {
  const text = [
    ...Object.values(m.DELETE).map((value) => (typeof value === 'function' ? value(OAK, OAK) : String(value))),
    m.SPACES.deletedTitle(OAK),
    m.SPACES.deletedLine,
  ].join(' ');
  assert.deepEqual(m.neverShownIn(text), []);
});
