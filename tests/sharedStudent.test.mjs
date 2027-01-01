// The student whom two teachers have (Phase 1.58; design.md 3.5, SOT B2 to B4): the question before their name or number
// is corrected, their other numbers, and a guest who is given to a student, not to a number.
// Area: organizations
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const packages = { react: React, 'react/jsx-runtime': require('react/jsx-runtime') };
const standIns = {
  ConfirmationModal: 'export default (props) => { globalThis.asks = props; return null; };',
  api: `export default { post: async (url, body) => { globalThis.sent = [url, body]; return { data: {} }; } };
    export const apiError = (error) => error;`,
  queryCache: `export const invalidateAfter = (service) => service; export const cacheFamilies = {};
    export const sessionGeneration = () => 1; export const invalidateTeacher = () => {};`,
};
const bundle = await build({
  stdin: {
    contents: `export { default as useSharedEdit } from './src/areas/organizations/useSharedEdit.jsx';
export { default as StudentNumber } from './src/areas/organizations/StudentNumber.jsx';
export { SHARED_STUDENT } from './src/areas/organizations/words.js';
export { matchWalkIn } from './src/areas/quizzes/results/api.js';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  loader: { '.css': 'empty' },
  write: false,
  logLevel: 'error',
  external: Object.keys(packages),
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        const names = new RegExp(`/(${Object.keys(standIns).join('|')})$`);
        b.onResolve({ filter: names }, (args) => ({ path: args.path.split('/').pop(), namespace: 'stand-in' }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: standIns[args.path] }));
      },
    },
  ],
});
const loaded = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], loaded, loaded.exports);
const { useSharedEdit, StudentNumber, SHARED_STUDENT, matchWalkIn } = loaded.exports;

const { status, body } = JSON.parse(readFileSync(new URL('./fixtures/space_moves.json', import.meta.url), 'utf8'))
  .refusals.PUPIL_SHARED;
const refused = (data) => new Error(data.detail, { cause: { response: { status, data } } });

// An edit window with the question beside it. `server(shared)` answers each try.
async function edit(t, server) {
  const tries = [];
  let hook;
  let view;
  const Page = () => {
    hook = useSharedEdit();
    return hook.question;
  };
  await act(async () => {
    view = create(React.createElement(Page));
  });
  t.after(() => act(() => view.unmount()));
  let saved;
  await act(async () => {
    saved = hook.save('Daniel Reed', async (shared) => {
      tries.push(shared);
      await server(shared);
    });
    saved.catch(() => {});
    await new Promise((later) => setTimeout(later));
  });
  return { tries, saved, answer: (press) => act(async () => globalThis.asks[press]()) };
}
const taughtByBoth = async (shared) => {
  if (!shared) throw refused(body);
};

test('a colleague teaches the student, too: it asks first, and changes them for both only after a yes', async (t) => {
  const yes = await edit(t, taughtByBoth);
  const { open, title, description, confirmLabel, destructive } = globalThis.asks;
  assert.deepEqual([open, destructive], [true, false]);
  assert.equal(title, 'Change it for Priya Sample, too?');
  assert.equal(description, 'Priya Sample also teaches Daniel Reed. You both see the same name and number.');
  assert.equal(confirmLabel, 'Change for both');
  assert.deepEqual(yes.tries, [undefined], 'the first try is the one of always');
  await yes.answer('onConfirm');
  await yes.saved;
  assert.deepEqual([yes.tries, globalThis.asks.open], [[undefined, true], false]);

  const no = await edit(t, taughtByBoth);
  await no.answer('onClose');
  await assert.rejects(no.saved, { message: '' }, 'the edit window stays, and has nothing to say');
  assert.deepEqual([no.tries, globalThis.asks.open], [[undefined], false], 'nothing was sent again');
});

test('nobody else teaches them, or something else is wrong: no question', async (t) => {
  const own = await edit(t, async () => {});
  await own.saved;
  assert.deepEqual([own.tries, globalThis.asks.open], [[undefined], false]);
  const taken = await edit(t, async () => {
    throw refused({ detail: 'This student ID is already used by another student.' });
  });
  await assert.rejects(taken.saved, /already used by another student/);
  assert.equal(globalThis.asks.open, false);
});

test('the words for more than one colleague, and for one or more old numbers', () => {
  const two = ['Priya Sample', 'Tom Example'];
  assert.equal(SHARED_STUDENT.title(two), 'Change it for Priya Sample and Tom Example, too?');
  assert.equal(
    SHARED_STUDENT.text(two, 'Daniel Reed'),
    'Priya Sample and Tom Example also teach Daniel Reed. You all see the same name and number.'
  );
  assert.equal(SHARED_STUDENT.change(two), 'Change for all');
  assert.equal(SHARED_STUDENT.oldNumbers(['1042', '1187']), 'The old numbers 1042 and 1187 still work, too.');
});

test("the student's page: the old number under today's, and nothing new where there's none", () => {
  const drawn = (student) => {
    let view;
    act(() => {
      view = create(React.createElement(StudentNumber, { student }));
    });
    const said = view.toJSON().map((part) => part.children?.join('') ?? part);
    act(() => view.unmount());
    return said.join('');
  };
  assert.equal(
    drawn({ studentId: '1207-2', old_numbers: ['1207'] }),
    'Student ID 1207-2The old number 1207 still works, too.'
  );
  assert.equal(drawn({ studentId: '1207', old_numbers: [] }), 'Student ID 1207');
  assert.equal(drawn({ studentId: '1207' }), 'Student ID 1207', 'a server of before');
});

test('a guest is given to the student, whatever their number is by now', async () => {
  for (const [kind, path] of [
    ['live', '/api/quiz-sessions/r1/outsiders/g1/assign'],
    ['homework', '/api/quiz-sp-sessions/r1/outsiders/g1/assign'],
  ]) {
    await matchWalkIn(kind, 'r1', 'g1', 'student-7');
    assert.deepEqual(globalThis.sent, [path, { target_student_id: 'student-7' }]);
  }
});
