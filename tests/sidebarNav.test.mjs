// The teacher menu (Phase 1.60, #450 and #451): Home and one Teaching group, with Smart toolkit and the Assistant after
// Quizzes and no Students item, and Classes lit on the Students list and each student's page.
// Area: platform
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// navGroups.js alone: each icon it imports is a stand-in named after its module, since the test reads only the menu's
// items and its lit rule.
const bundle = await build({
  entryPoints: ['src/components/common/navGroups.js'],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'stand-ins',
      setup(build) {
        build.onResolve({ filter: /.*/ }, (args) =>
          args.kind === 'entry-point' ? undefined : { path: args.path, external: true }
        );
      },
    },
  ],
});
const menu = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => ({ standIn: id }), menu, menu.exports);
const { NAV_GROUPS, isActivePath } = menu.exports;
const items = NAV_GROUPS.flatMap((group) => group.items);
const item = (text) => items.find((entry) => entry.text === text);

test('the menu is Home, then Teaching with Smart toolkit and the Assistant after Quizzes, and Library last', () => {
  assert.deepEqual(
    NAV_GROUPS.map((group) => group.label),
    [null, 'Teaching']
  );
  assert.deepEqual(
    NAV_GROUPS[1].items.map((entry) => entry.text),
    ['Classes', 'Assessments', 'Quizzes', 'Smart toolkit', 'Assistant', 'Library']
  );
  assert.equal(item('Students'), undefined);
  assert.equal(item('AI tools'), undefined);
  assert.equal(item('Smart toolkit').path, '/tools');
  assert.equal(item('Assistant').path, '/chat');
  assert.equal(item('Library').organizationOnly, true);
});

test('Classes is lit on its pages, the Students list and each student, and no other item is lit there', () => {
  const classes = item('Classes');
  for (const path of ['/classes', '/classes/1', '/students', '/students/abc']) {
    assert.equal(isActivePath(path, classes), true, path);
  }
  for (const path of ['/studentsx', '/assessments', '/']) assert.equal(isActivePath(path, classes), false, path);
  for (const path of ['/students', '/students/abc']) {
    assert.deepEqual(
      items.filter((entry) => isActivePath(path, entry)).map((entry) => entry.text),
      ['Classes'],
      path
    );
  }
  assert.equal(isActivePath('/tools/question-generator', item('Smart toolkit')), true);
});
