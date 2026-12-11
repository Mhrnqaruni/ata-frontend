// Removing students (Phase 1.63 R2, design.md §3.3–3.5, §5.2; SOT-3, SOT-7): the words of the bar, both dialogs and
// every reason, and the calls, with what each one refreshes in the cache. The API answers here are made up (SOT-7).
// Area: academics
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import {
  MAX_SELECTED,
  REMOVAL,
  checkingTitle,
  classRemovalWords,
  deleteWords,
  doneWords,
  failureWords,
  reasonWords,
  studentsWord,
} from '../src/components/classes/removalWords.js';

const s = (id, name) => ({ id, name });
const MAPLE = 'Year 6 Maple';

test('the bar: counts in en-GB, singulars, and the 200 cap', () => {
  assert.equal(REMOVAL.selected(3), '3 selected');
  assert.equal(REMOVAL.selected(1200), '1,200 selected');
  assert.equal(studentsWord(1), '1 student');
  assert.equal(studentsWord(20), '20 students');
  assert.equal(MAX_SELECTED, 200);
  assert.equal(REMOVAL.tooMany, 'Select up to 200 at a time');
  assert.equal(REMOVAL.selectOne('Amira Test'), 'Select Amira Test');
  assert.equal(REMOVAL.removeOne('Amira Test'), 'Remove Amira Test from this class');
  assert.equal(REMOVAL.removeFromClass, 'Remove from class');
  assert.equal(REMOVAL.deleteForGood, 'Delete for good');
  assert.equal(REMOVAL.clearSelection, 'Clear selection');
});

test('the class confirmation in Personal names up to 3, in name order, and says they stay', () => {
  const three = classRemovalWords([s(3, 'Gus Unmatched'), s(1, 'Ben Sample'), s(2, 'Eli Mock')], MAPLE, false);
  assert.equal(three.title, 'Remove 3 students from Year 6 Maple?');
  assert.equal(
    three.text,
    'Ben Sample, Eli Mock and Gus Unmatched stay in your student list with their marks and quiz answers. You can add them back to this class at any time.'
  );
  const many = Array.from({ length: 20 }, (_, i) => s(i, `Pupil ${String(i).padStart(2, '0')}`));
  assert.match(classRemovalWords(many, MAPLE, false).text, /^Pupil 00, Pupil 01, Pupil 02 and 17 more stay in /);
  const one = classRemovalWords([s(1, 'Amira Test')], MAPLE, false);
  assert.equal(one.title, 'Remove Amira Test from Year 6 Maple?');
  assert.match(one.text, /^Amira Test stays in your student list with their marks and quiz answers\./);
});

test('the class confirmation in an organisation says who is hidden, and points to Delete for good (Q2-4)', () => {
  const words = classRemovalWords([s(1, 'Ben Sample'), s(2, 'Eli Mock'), s(3, 'Gus Unmatched')], MAPLE, true);
  assert.equal(
    words.text,
    'Ben Sample, Eli Mock and Gus Unmatched leave this class. Anyone who is in no other class will be hidden from every list in your organisation, with their marks kept. For a wrong list, use Delete for good.'
  );
  assert.equal(
    classRemovalWords([s(1, 'Amira Test')], MAPLE, true).text,
    'Amira Test leaves this class. If they are in no other class, they will be hidden from every list in your organisation, with their marks kept. For a wrong list, use Delete for good.'
  );
});

test('every reason code has its words, joined with "and", with a repeated "has" dropped', () => {
  assert.equal(reasonWords(['marks']), 'has marks');
  assert.equal(reasonWords(['quiz_answers']), 'has quiz answers');
  assert.equal(reasonWords(['parent_link']), 'is linked to a parent');
  assert.equal(reasonWords(['shared']), "is in another teacher's class");
  assert.equal(reasonWords(['other_class']), 'is in another of your classes');
  assert.equal(reasonWords(['marks', 'parent_link']), 'has marks and is linked to a parent');
  assert.equal(reasonWords(['quiz_answers', 'marks']), 'has marks and quiz answers');
  // the unexpected case has no "try again", because it would fail the same way (Q2-24)
  assert.equal(reasonWords(['other']), "couldn't be deleted");
  assert.equal(reasonWords(['something_new']), "couldn't be deleted");
  assert.equal(reasonWords([]), "couldn't be deleted");
});

const ticked = [
  s('a', 'Amira Test'),
  s('b', 'Ben Sample'),
  s('c', 'Cara Example'),
  s('g', 'Gus Unmatched'),
  s('n', 'Nia Sample'),
];

test('Delete for good names everyone who goes, D23 past lists, and who stays with every reason', () => {
  const check = {
    total: 5,
    removable: 3,
    kept: [
      { id: 'g', name: 'Gus Unmatched', reasons: ['marks', 'parent_link'] },
      { id: 'b', name: 'Ben Sample', reasons: ['marks'] },
    ],
    named_in_past: 2,
  };
  const words = deleteWords(ticked, check, true);
  assert.equal(words.allKept, false);
  assert.equal(words.title, 'Delete 3 students for good?');
  assert.equal(words.names, 'Amira Test, Cara Example and Nia Sample.');
  assert.equal(
    words.pastLine,
    '2 of them are named in past assessments or quizzes, which will still list them as absent.'
  );
  assert.equal(words.keptHeading, "2 can't be deleted");
  assert.deepEqual(
    words.keptLines.map((line) => line.words),
    ['Ben Sample · has marks', 'Gus Unmatched · has marks and is linked to a parent']
  );
  assert.equal(words.classLine, 'They stay ticked, so you can remove them from this class instead.');
  assert.equal(words.button, 'Delete 3 students');
  // the Students page has no remove action, so no line about ticks
  assert.equal(deleteWords(ticked, check, false).classLine, null);
});

test('Delete for good for one student, with no past lists and nobody kept', () => {
  const words = deleteWords([s('a', 'Amira Test')], { total: 1, removable: 1, kept: [], named_in_past: 0 }, false);
  assert.equal(words.title, 'Delete Amira Test for good?');
  assert.equal(words.names, 'Amira Test.');
  assert.equal(words.pastLine, null);
  assert.equal(words.keptHeading, null);
  assert.equal(words.button, 'Delete 1 student');
  const named = deleteWords([s('a', 'Amira Test')], { total: 1, removable: 1, kept: [], named_in_past: 1 }, false);
  assert.equal(
    named.pastLine,
    'Amira Test is named in past assessments or quizzes, which will still list them as absent.'
  );
});

test('when every ticked student has saved work, nobody goes and the dialog only closes', () => {
  const kept = ticked.slice(0, 3).map((student) => ({ ...student, reasons: ['quiz_answers'] }));
  const words = deleteWords(ticked.slice(0, 3), { total: 3, removable: 0, kept, named_in_past: 0 }, true);
  assert.equal(words.allKept, true);
  assert.equal(words.title, "These 3 students can't be deleted");
  assert.equal(words.names, null);
  assert.equal(words.keptLines.length, 3);
  const one = deleteWords([ticked[0]], { kept: [{ id: 'a', reasons: ['other_class'] }], named_in_past: 0 }, true);
  assert.equal(one.title, "Amira Test can't be deleted");
  assert.deepEqual(one.keptLines[0].words, 'Amira Test · is in another of your classes'); // the name from the page
});

test('the messages: checking, done, and a 404 that says the list changed', () => {
  assert.equal(REMOVAL.checking(14), 'Checking 14 students…');
  assert.equal(checkingTitle(ticked), 'Delete 5 students for good?');
  assert.equal(checkingTitle([ticked[0]]), 'Delete Amira Test for good?');
  assert.equal(doneWords({ removed: 11, kept: [{}, {}, {}] }), 'Deleted 11 students. 3 stayed.');
  assert.equal(doneWords({ removed: 1, kept: [] }), 'Deleted 1 student.');
  assert.equal(REMOVAL.removed(3, MAPLE), 'Removed 3 students from Year 6 Maple.');
  assert.equal(REMOVAL.removed(1, MAPLE), 'Removed 1 student from Year 6 Maple.');
  const changed = 'Some of these students have changed since the page opened. Refresh and try again.';
  assert.equal(failureWords({ status: 404 }, REMOVAL.removeFailed), changed);
  assert.equal(failureWords({ status: 500 }, REMOVAL.removeFailed), "Couldn't remove the students. Try again.");
  assert.equal(failureWords(new Error('offline'), REMOVAL.checkFailed), "Couldn't check these students.");
});

// The two services, bundled with stand-ins for the API client and the cache, so a call's path and body, and what it
// refreshes, are checked without a browser or the dev API.
const STAND_INS = {
  api: `
    const reply = async (call) => {
      globalThis.calls.push(call);
      if (globalThis.failWith) throw { response: { status: globalThis.failWith, data: { detail: 'internal 12' } } };
      return { data: globalThis.answer };
    };
    export const apiError = (error, fallback) => Object.assign(new Error(fallback), { status: error?.response?.status });
    export default {
      get: async () => ({ data: {} }),
      put: async () => ({ data: {} }),
      post: (url, body) => reply(['post', url, body]),
      delete: (url) => reply(['delete', url]),
    };`,
  queryCache: `
    export const cacheFamilies = { roster: 'roster', all: 'all' };
    export function invalidateAfter(service, commands, family) {
      const wrapped = { ...service };
      for (const name of commands)
        wrapped[name] = async (...args) => {
          const result = await service[name](...args);
          globalThis.refreshed.push([name, family]);
          return result;
        };
      return wrapped;
    }`,
};

async function bundled(file) {
  const out = await build({
    stdin: { contents: `export { default } from './${file}';`, resolveDir: process.cwd() },
    bundle: true,
    format: 'esm',
    platform: 'node',
    write: false,
    logLevel: 'error',
    plugins: [
      {
        name: 'stand-ins',
        setup(b) {
          b.onResolve({ filter: /^\.\/(api|queryCache)$/ }, (args) => ({
            path: args.path.slice(2),
            namespace: 'stand-in',
          }));
          b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: STAND_INS[args.path] }));
        },
      },
    ],
  });
  return (await import(`data:text/javascript,${encodeURIComponent(out.outputFiles[0].text)}`)).default;
}

const fresh = (answer = {}) => {
  globalThis.calls = [];
  globalThis.refreshed = [];
  globalThis.failWith = 0;
  globalThis.answer = answer;
};

const classService = await bundled('src/services/classService.js');
const studentService = await bundled('src/services/studentService.js');

test('Remove from class sends the ticked ids at once, and refreshes the roster family (SOT-7, Q2-3)', async () => {
  fresh({ removed: 2 });
  assert.deepEqual(await classService.removeStudents('c1', ['a', 'b']), { removed: 2 });
  assert.deepEqual(globalThis.calls, [['post', '/api/classes/c1/students/remove', { student_ids: ['a', 'b'] }]]);
  assert.deepEqual(globalThis.refreshed, [['removeStudents', 'roster']]);
});

test('a refused removal keeps its status, for one student or many, and refreshes nothing', async () => {
  fresh();
  globalThis.failWith = 404;
  await assert.rejects(classService.removeStudents('c1', ['a']), (error) => error.status === 404);
  await assert.rejects(classService.removeStudent('c1', 'a'), (error) => error.status === 404);
  assert.deepEqual(globalThis.refreshed, []);
  // one student still uses its own route (Must not change)
  assert.deepEqual(globalThis.calls.at(-1), ['delete', '/api/classes/c1/students/a']);
});

test('the check sends the class page class only when there is one, and refreshes nothing', async () => {
  const answer = {
    total: 2,
    removable: 1,
    kept: [{ id: 'b', name: 'Ben Sample', reasons: ['marks'] }],
    named_in_past: 0,
  };
  fresh(answer);
  assert.deepEqual(await studentService.checkRemoval(['a', 'b'], 'c1'), answer);
  await studentService.checkRemoval(['a', 'b']);
  assert.deepEqual(globalThis.calls, [
    ['post', '/api/students/remove/check', { student_ids: ['a', 'b'], class_id: 'c1' }],
    ['post', '/api/students/remove/check', { student_ids: ['a', 'b'] }],
  ]);
  assert.deepEqual(globalThis.refreshed, []);
});

test('Delete for good refreshes everything cached, so the names leave both pages without a reload', async () => {
  fresh({ removed: 1, kept: [] });
  assert.deepEqual(await studentService.remove(['a'], 'c1'), { removed: 1, kept: [] });
  assert.deepEqual(globalThis.calls, [['post', '/api/students/remove', { student_ids: ['a'], class_id: 'c1' }]]);
  assert.deepEqual(globalThis.refreshed, [['remove', 'all']]);
  fresh();
  globalThis.failWith = 404;
  await assert.rejects(studentService.remove(['a']), (error) => error.status === 404);
});
