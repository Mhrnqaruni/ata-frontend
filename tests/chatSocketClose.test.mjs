// The assistant socket closes when its screen goes (Phase 1.63, SOT-4 Q1-4, Q2-8): through the hook's own ref, never
// the shared event bus, so a switched or left chat's answer stops, unsaved and uncharged.
// Area: chat
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';

// The hook bundled as written, with stand-ins for the app modules it imports (React and uuid are the real ones).
const STAND_INS = {
  config: 'export const config = { wsBaseUrl: "ws://test" };',
  authService: 'export default { getMe: async () => ({}) };',
  spaces: 'export const endSpace = () => {}; export const spaceHeader = () => null;',
  planLimit: 'export const limitFromMessage = () => null; export const openLimit = () => {};',
};
const out = await build({
  stdin: { contents: "export * from './src/hooks/useChatWebSocket.js';", resolveDir: process.cwd() },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        b.onResolve({ filter: /(^|\/)(config|authService|spaces|planLimit)$/ }, (args) => ({
          path: args.path.split('/').pop(),
          namespace: 'stand-in',
        }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: STAND_INS[args.path] }));
      },
    },
  ],
});
const { closeOwnSocket } = await import(`data:text/javascript,${encodeURIComponent(out.outputFiles[0].text)}`);

test('on unmount the hook closes its own socket, and nothing queued or buffered is kept', () => {
  let closes = 0;
  const bus = new EventTarget();
  globalThis.window = { currentChatWebSocket: bus };
  const socketRef = { current: { close: () => (closes += 1) } };
  const queueRef = { current: [{ type: 'user_message' }] };
  const chartsRef = { current: [{ id: 'chart' }] };
  closeOwnSocket(socketRef, queueRef, chartsRef);
  assert.equal(closes, 1);
  assert.equal(socketRef.current, null); // so the socket's own onclose says nothing to a screen that's gone
  assert.deepEqual(queueRef.current, []);
  assert.deepEqual(chartsRef.current, []);
  assert.equal(globalThis.window.currentChatWebSocket, bus); // the shared bus is left alone
});

test('a screen that never chatted has no socket, and unmounting it does nothing', () => {
  const socketRef = { current: null };
  assert.doesNotThrow(() => closeOwnSocket(socketRef, { current: [] }, { current: [] }));
  assert.equal(socketRef.current, null);
});

test('the hook runs the close on unmount, and returns what it did before', async () => {
  const source = await readFile(new URL('../src/hooks/useChatWebSocket.js', import.meta.url), 'utf8');
  assert.match(
    source,
    /useEffect\(\(\) => \(\) => closeOwnSocket\(socketRef, messageQueueRef, pendingChartsRef\), \[\]\);/
  );
  assert.match(source, /return \{ isThinking, isResponding, isConnected, connect, sendMessage \};/);
});
