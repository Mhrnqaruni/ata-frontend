// The two calls that let AI make quiz questions, as the quiz editor's windows send them (Phase 1.71, follow-up 2.17): the
// page waits longer than for an ordinary request, and says so when AI made fewer questions than the teacher asked for.
// Area: quizzes
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({
  stdin: {
    contents: `export { readWithAI } from './src/areas/quizzes/editor/api.js';
export { makeQuestions } from './src/services/sharedLibraryService.js';
export { askedFor } from './src/areas/quizzes/editor/importChoice.js';
export { IMPORT } from './src/areas/quizzes/editor/words.js';`,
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
      setup(build) {
        const services = /(\/services\/|^\.\/)(api|queryCache|tagService)$|settings\/planLimit$/;
        build.onResolve({ filter: services }, ({ path }) => ({ path, namespace: 'stand-in' }));
        build.onLoad({ filter: /.*/, namespace: 'stand-in' }, () => ({
          contents: `export default { post: async (...sent) => { globalThis.__sent.push(sent); return { data: {} }; } };
export const isPlanLimit = () => false; export const cacheFamilies = {}; export const invalidateTeacher = () => {};`,
        }));
      },
    },
  ],
});
const s = await import(`data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`);

test('fifty questions from a long PDF may take the AI longer than an ordinary request', async () => {
  globalThis.__sent = [];
  await s.readWithAI('the form');
  await s.makeQuestions('f1', {});
  for (const [url, , config] of globalThis.__sent) {
    assert.ok(config.timeout > 270_000, url); // the server gives both AIs 270 s
    assert.ok(config.timeout < 300_000, url); // the web server ends every request there
  }
  assert.equal(globalThis.__sent.length, 2);
});

test('a quiz with fewer questions than asked for says so, and a teacher’s own paper never does', () => {
  assert.equal(
    s.IMPORT.added(34, s.askedFor({ kind: 'lecture_material', count: 50 })),
    'The AI made 34 of 50 questions.'
  );
  assert.equal(s.IMPORT.added(50, s.askedFor({ kind: 'lecture_material', count: 50 })), '50 questions added');
  assert.equal(s.IMPORT.added(1, s.askedFor({ kind: 'questions_only', count: 10 })), '1 question added');
});
