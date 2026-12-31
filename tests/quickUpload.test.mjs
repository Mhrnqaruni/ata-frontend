// Quick's Start on a weak line (#718), on a made-up line and a fake clock: no fault while the pile is moving; after a
// silent minute the server is asked for the pile before the page says "Upload did not finish"; a refusal stays its own.
// Area: assessments
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({
  stdin: {
    contents: "export { default as service } from './src/services/quickAssessmentService.js';",
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  write: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        b.onResolve({ filter: /^\.\/(api|queryCache)$/ }, (args) => ({ path: args.path, namespace: 'stand-in' }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({
          contents: args.path.endsWith('api')
            ? 'export default { post: (...a) => globalThis.line.post(...a), get: (...a) => globalThis.line.get(...a) };'
            : 'export const invalidateAfter = (service) => service; export const cacheFamilies = {};',
        }));
      },
    },
  ],
});
const loaded = { exports: {} };
new Function('module', 'exports', bundle.outputFiles[0].text)(loaded, loaded.exports);
const { service } = loaded.exports;

const JOB = { id: 'pile-1', status: 'queued' };
const refusal = (status) => Object.assign(new Error(`Status ${status}`), { response: { status } });

// Starts an upload on a made-up line: it answers when the test says so, and fails like axios when it is aborted.
// stored: the server has the pile. asked: what the page asked the server for afterwards.
function start(t, { stored = false } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const line = { asked: [] };
  globalThis.line = {
    post: (url, body, config) =>
      new Promise((resolve, reject) => {
        Object.assign(line, { config, answer: (data) => resolve({ data }), fail: reject });
        config.signal?.addEventListener('abort', () => reject(new Error('canceled')));
      }),
    get: async (url) => {
      line.asked.push(url);
      if (!stored) throw refusal(404);
      return { data: JOB };
    },
  };
  line.result = service.start('pile-1', {}, { students: [], questions: [], keys: [] });
  return line;
}

test('slow but moving: no fault, however long it takes, and no overall limit', async (t) => {
  const line = start(t);
  assert.equal(line.config.timeout, 0);
  for (let loaded = 1; loaded <= 10; loaded += 1) {
    t.mock.timers.tick(59000);
    line.config.onUploadProgress({ loaded, total: 10 });
  }
  t.mock.timers.tick(119000); // all sent: the server still has its two minutes
  assert.equal(line.config.signal.aborted, false);
  line.answer(JOB);
  assert.deepEqual(await line.result, JOB);
  assert.deepEqual(line.asked, []);
});

test('silent for a minute, and the server has the pile: the page goes on to it', async (t) => {
  const line = start(t, { stored: true });
  line.config.onUploadProgress({ loaded: 4, total: 10 });
  t.mock.timers.tick(60000);
  assert.equal(line.config.signal.aborted, true);
  assert.deepEqual(await line.result, JOB);
  assert.deepEqual(line.asked, ['/api/quick-assessments/pile-1']);
});

test('silent for a minute, and the server has no pile: the upload did not finish', async (t) => {
  const line = start(t);
  t.mock.timers.tick(60000);
  assert.equal(line.config.signal.aborted, true);
  await assert.rejects(line.result, /canceled/);
  assert.equal(line.asked.length, 1);
});

test('a gateway that gave up first is asked too, but a refusal stays the server’s own', async (t) => {
  const late = start(t, { stored: true });
  late.fail(refusal(504));
  assert.deepEqual(await late.result, JOB);
  t.mock.timers.reset();
  const refused = start(t, { stored: true });
  refused.fail(refusal(400));
  await assert.rejects(refused.result, /Status 400/);
  assert.deepEqual(refused.asked, []);
});
