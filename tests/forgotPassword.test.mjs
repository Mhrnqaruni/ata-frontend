// The forgotten password (Phase 1.65, S4.3; SOT-5.2; T-13): what opens its window and what closing it leaves in the address,
// and the school's new-password page with email off and on. The window itself is on the one sign-in: signIn.test.mjs.
// Area: identity
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { askedByLink, isEmailAddress, withoutForgot } from '../src/components/auth/forgotPassword.js';
import { RESET } from '../src/areas/settings/termsWords.js';
import { PASSWORD } from '../src/areas/settings/words.js';

test('an address worth sending to, trimmed; and what opens the window', () => {
  assert.deepEqual(
    ['ada@example.org', ' ada@example.org\n', 'ada@example', 'ada example.org', '', undefined].map(isEmailAddress),
    [true, true, false, false, false, false]
  );
  assert.deepEqual(['?forgot=1', '?next=/join-organisation&forgot=1', '?forgot=0', '', undefined].map(askedByLink), [
    true,
    true,
    false,
    false,
    false,
  ]);
});

test('closing the window takes `forgot` out of the address, keeping every other parameter (QD)', () => {
  assert.deepEqual(['?forgot=1', '', undefined].map(withoutForgot), ['', '', '']);
  assert.equal(withoutForgot('?next=/join-organisation&forgot=1'), '?next=%2Fjoin-organisation');
  assert.equal(withoutForgot('?forgot=1&a=1&b=2'), '?a=1&b=2');
});

test('one password line everywhere (D11): the new-password page and Settings', () => {
  assert.equal(RESET.help, 'Use at least 8 characters.');
  assert.equal(PASSWORD.help, 'Use at least 8 characters. Changing your password signs you out.');
});

// --- The page ---
// ResetPasswordPage.jsx as written, drawn with react-test-renderer. MUI is plain elements, and stand-ins take the theme,
// the API client, the pictures and the CSS.
const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.document = { title: '' }; // the browser's tab: the frame names it

const mui = ['Alert', 'Button', 'FormControl', 'FormHelperText', 'FormLabel', 'OutlinedInput', 'Stack'];
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': { ...Object.fromEntries(mui.map((name) => [name, name])), useMediaQuery: () => true },
  'react-router-dom': { Link: 'RouterLink' },
};
const standIns = {
  useThemeMode: "export const useThemeMode = () => ({ mode: 'light', toggleThemeMode: () => {} });",
  GradingLine: "export default () => 'How marking works';",
  BothSides: "export default () => 'At home. At school.';",
  api: `export default {
    get: (...args) => globalThis.resetServer('get', ...args),
    post: (...args) => globalThis.resetServer('post', ...args),
  };`,
  picture: "export default 'logo.png';",
  css: '',
};
const bundle = await build({
  stdin: {
    contents: "export { default as ResetPasswordPage } from './src/areas/settings/ResetPasswordPage.jsx';",
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  logLevel: 'error',
  external: Object.keys(packages),
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        b.onResolve({ filter: /^@mui\/icons-material\// }, (args) => ({ path: args.path, namespace: 'icon' }));
        b.onLoad({ filter: /.*/, namespace: 'icon' }, (args) => ({
          contents: `export default ${JSON.stringify(args.path.split('/').pop())};`,
        }));
        const names = /(^|\/)(useThemeMode|GradingLine|BothSides|api)$|\.(css|png)$/;
        b.onResolve({ filter: names }, (args) => {
          const kind = args.path.match(/\.(css|png)$/)?.[1];
          const path = { css: 'css', png: 'picture' }[kind] ?? args.path.split('/').pop();
          return { path, namespace: 'stand-in' };
        });
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: standIns[args.path] }));
      },
    },
  ],
});
const loaded = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], loaded, loaded.exports);
const { ResetPasswordPage } = loaded.exports;

// The server: each `${method} ${url}` answers with a body, or fails with an Error; nothing set is a 404.
let answers = {};
const refused = (status, data = {}) =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    code: 'ERR_BAD_REQUEST',
    response: { status, data },
  });
globalThis.resetServer = async (method, url) => {
  const answer = answers[`${method} ${url}`];
  if (answer === undefined) throw refused(404, { detail: 'Not Found' });
  if (answer instanceof Error) throw answer;
  return { data: answer };
};
mock.method(console, 'error', () => {});

const settle = () => act(() => new Promise((resolve) => setImmediate(resolve)));

const find = (view, match) => view.root.findAll((node) => typeof node.type === 'string' && match(node));
const textOf = (node) => (typeof node === 'string' ? node : node.children.map(textOf).join(''));
const one = (view, type) => find(view, (node) => node.type === type)[0];
const field = (view, id) => find(view, (node) => node.type === 'OutlinedInput' && node.props.id === id)[0];

/** `hash` is the link's fragment, `emails` whether the server sends any. */
async function drawReset(t, { emails, hash }) {
  answers = { 'get /api/auth/options': emails ? { account_emails: true } : undefined };
  globalThis.window = { location: { hash, pathname: '/reset-password' }, history: { replaceState: () => {} } };
  let view;
  await act(async () => {
    view = create(React.createElement(ResetPasswordPage));
  });
  await settle(); // the server's answer to `options`
  t.after(() => act(() => view.unmount()));
  t.after(() => delete globalThis.window);
  return view;
}
const resetView = (view) => {
  const go = one(view, 'Button');
  return [textOf(one(view, 'h1')), textOf(one(view, 'p')), textOf(go), go.props.to];
};
async function tryLink(view) {
  await act(async () => {
    field(view, 'reset-password').props.onChange({ target: { value: 'correct-horse' } });
    field(view, 'reset-password-again').props.onChange({ target: { value: 'correct-horse' } });
  });
  answers['post /api/auth/reset-password'] = refused(400, { detail: 'This link is not valid.' });
  await act(async () => one(view, 'form').props.onSubmit({ preventDefault() {} }));
}

test("the new-password page: no link, or one that doesn't work, offers Send a new link only while email is on", async (t) => {
  assert.deepEqual(resetView(await drawReset(t, { emails: false, hash: '' })), [
    "This link doesn't work",
    RESET.noLink,
    'Go to sign in',
    '/login',
  ]);
  assert.deepEqual(resetView(await drawReset(t, { emails: true, hash: '' })), [
    "This link doesn't work",
    'Open the link from your email again, or send a new one.',
    'Send a new link',
    '/login?forgot=1',
  ]);
  const off = await drawReset(t, { emails: false, hash: '#old-token' });
  await tryLink(off);
  assert.deepEqual(resetView(off), ["This link doesn't work", RESET.badDescription, 'Go to sign in', '/login']);
  const on = await drawReset(t, { emails: true, hash: '#old-token' });
  await tryLink(on);
  assert.deepEqual(resetView(on), [
    "This link doesn't work",
    'It may have expired or been used already.',
    'Send a new link',
    '/login?forgot=1',
  ]);
});

test('it wears the frame that parents and teachers share, with the two cards beside it', async (t) => {
  const view = await drawReset(t, { emails: true, hash: '#new-token' });
  assert.equal(find(view, (node) => node.props.className === 'mst-auth')[0].props['data-for'], 'all');
  assert.equal(textOf(one(view, 'aside')), 'At home. At school.');
  assert.equal(document.title, `${RESET.title} · MySmartTeach`);
});
