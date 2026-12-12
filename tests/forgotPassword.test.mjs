// Forgot password and the new-password page (Phase 1.65, S4.3; SOT-5.2; design.md §3.3, §3.4, §3.7, §4, §5; T-13): the
// dialog's rules, then the sign-in page and the new-password page drawn with React, with email off and on.
// S6.1 (the Designer's QD fixes): the close button waits while sending; closing takes `forgot=1` out of the address.
// Area: identity
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import {
  FORGOT,
  askedByLink,
  forgotRefusal,
  isEmailAddress,
  withoutForgot,
} from '../src/components/auth/forgotPassword.js';
import { RESET } from '../src/areas/settings/termsWords.js';
import { PASSWORD } from '../src/areas/settings/words.js';

const NETWORK = 'Too many tries from this network. Try again in a few minutes.';

test('an address worth sending to, trimmed; a refused send: 404 means off, 429 the network, the rest failed', () => {
  assert.deepEqual(
    ['ada@example.org', ' ada@example.org\n', 'ada@example', 'ada example.org', '', undefined].map(isEmailAddress),
    [true, true, false, false, false, false]
  );
  const failed = { off: false, words: "Couldn't send the link. Try again." };
  assert.deepEqual(forgotRefusal({ status: 404 }), { off: true, words: '' });
  assert.deepEqual(forgotRefusal({ status: 429 }), { off: false, words: NETWORK });
  assert.deepEqual([forgotRefusal({ status: 500 }), forgotRefusal(new Error('Network Error'))], [failed, failed]);
  // The server's address check refused it (422, S6.2): said under the field, as the dialog's own check says it.
  assert.deepEqual(forgotRefusal({ status: 422 }), { off: false, badAddress: true, words: '' });
  assert.equal(FORGOT.badAddress, 'Please enter a valid email address.');
  assert.deepEqual(['?forgot=1', '?next=/join-organisation&forgot=1', '?forgot=0', '', undefined].map(askedByLink), [
    true,
    true,
    false,
    false,
    false,
  ]);
});

test('closing the dialog takes `forgot` out of the address, keeping every other parameter (QD)', () => {
  assert.deepEqual(['?forgot=1', '', undefined].map(withoutForgot), ['', '', '']);
  assert.equal(withoutForgot('?next=/join-organisation&forgot=1'), '?next=%2Fjoin-organisation');
  assert.equal(withoutForgot('?forgot=1&a=1&b=2'), '?a=1&b=2');
});

test('one password line everywhere (D11): the new-password page and Settings', () => {
  assert.equal(RESET.help, 'Use at least 8 characters.');
  assert.equal(PASSWORD.help, 'Use at least 8 characters. Changing your password signs you out.');
});

// --- The pages ---
// Login.jsx and ResetPasswordPage.jsx as written, drawn with react-test-renderer. MUI is plain elements (a closed
// dialog still draws its insides, so tests read `open`), and stand-ins take the sign-in, the snackbar, the theme, the
// invitation, the space, the API client, the pictures and the CSS. `went` holds each navigate's [to, options].
const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mui = ['Alert', 'Box', 'Button', 'Checkbox', 'CircularProgress', 'Dialog', 'DialogActions', 'DialogContent'];
mui.push('DialogTitle', 'FormControlLabel', 'FormHelperText', 'FormLabel', 'Grid', 'IconButton', 'InputAdornment');
mui.push('Link', 'OutlinedInput', 'Paper', 'Stack', 'Typography');
const pages = { location: { pathname: '/login', search: '', hash: '', state: null }, went: [] };
globalThis.signInPages = pages;
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': Object.fromEntries(mui.map((name) => [name, name])),
  'react-router-dom': {
    Link: 'RouterLink',
    useLocation: () => pages.location,
    useNavigate: () => (to, options) => pages.went.push([to, options]),
  },
};
const standIns = {
  useAuth: 'export const useAuth = () => ({ login: async () => ({}), isAuthenticated: false, isAuthLoading: false });',
  useSnackbar: 'export const useSnackbar = () => ({ showSnackbar: () => {} });',
  useThemeMode: "export const useThemeMode = () => ({ mode: 'light', toggleThemeMode: () => {} });",
  useJoinInvite: "export default () => ({ active: false, token: '', organizationName: '' });",
  spaces: 'export const currentSpace = () => null; export const enterUser = () => {};',
  GradingLine: 'export default () => null;',
  api: `export default {
    get: (...args) => globalThis.signInPages.server('get', ...args),
    post: (...args) => globalThis.signInPages.server('post', ...args),
  };`,
  picture: "export default 'logo.png';",
  css: '',
};
const bundle = await build({
  stdin: {
    contents: `export { default as Login } from './src/pages/Login.jsx';
export { default as ResetPasswordPage } from './src/areas/settings/ResetPasswordPage.jsx';`,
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
        const names = /(^|\/)(useAuth|useSnackbar|useThemeMode|useJoinInvite|spaces|GradingLine|api)$|\.(css|png)$/;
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
const { Login, ResetPasswordPage } = loaded.exports;

// The server: each `${method} ${url}` answers with a body (or a promise of one), or fails with an Error; a list
// answers in turn, and nothing set is a 404.
const calls = [];
let answers = {};
const refused = (status, data = {}) =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    code: 'ERR_BAD_REQUEST',
    response: { status, data },
  });
pages.server = async (method, url, body) => {
  calls.push([method, url, body]);
  const queued = answers[`${method} ${url}`];
  const answer = await (Array.isArray(queued) ? queued.shift() : queued);
  if (answer === undefined) throw refused(404, { detail: 'Not Found' });
  if (answer instanceof Error) throw answer;
  return { data: answer };
};
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
mock.method(console, 'error', () => {});

const settle = () => act(() => new Promise((resolve) => setImmediate(resolve)));

async function draw(t, Page, { emails = false, search = '' } = {}) {
  calls.length = 0;
  pages.went = [];
  pages.location = { pathname: '/login', search, hash: '', state: null };
  answers = {
    'get /api/auth/options': emails ? { account_emails: true } : undefined,
    'post /api/auth/forgot-password': {},
  };
  let view;
  await act(async () => {
    view = create(React.createElement(Page));
  });
  await settle(); // the server's answer to `options`
  t.after(() => act(() => view.unmount()));
  return view;
}

const find = (view, match) => view.root.findAll((node) => typeof node.type === 'string' && match(node));
const textOf = (node) => (typeof node === 'string' ? node : node.children.map(textOf).join(''));
const one = (view, type) => find(view, (node) => node.type === type)[0];
const field = (view, id) => find(view, (node) => node.type === 'OutlinedInput' && node.props.id === id)[0];
const button = (view, words) => find(view, (node) => node.type === 'Button' && textOf(node) === words)[0];
const closeButton = (view) => find(view, (node) => node.props['aria-label'] === 'close')[0];
// The dialog: open or not, its title, and the words of its lines and alerts.
const dialog = (view) => {
  const shown = one(view, 'Dialog');
  const inside = (type) => shown.findAll((node) => node.type === type).map(textOf);
  return {
    open: shown.props.open,
    title: textOf(one(view, 'DialogTitle')),
    lines: inside('Typography'),
    alerts: inside('Alert'),
  };
};
const openForgot = (view) => act(async () => button(view, 'Forgot password?').props.onClick());
const send = (view) =>
  act(async () =>
    find(view, (node) => node.props.id === 'forgot-password-form')[0].props.onSubmit({ preventDefault() {} })
  );
const typeIn = (view, id, value) => act(async () => field(view, id).props.onChange({ target: { value } }));

test("while email is off (options 404), Forgot password? opens today's dialog, which can't send", async (t) => {
  const view = await draw(t, Login);
  assert.equal(dialog(view).open, false);
  await openForgot(view);
  const shown = dialog(view);
  assert.deepEqual([shown.open, shown.title], [true, 'Password recovery']);
  assert.ok(shown.lines.includes('Password recovery is not available yet. Your account has not been changed.'));
  assert.equal(field(view, 'recovery-email').props.value, '');
  assert.deepEqual(
    [button(view, 'Cancel').props.variant, button(view, 'Not available yet').props.disabled],
    ['outlined', true]
  );
  assert.equal(Boolean(field(view, 'forgot-email')), false);
  assert.deepEqual(
    calls.map(([method, url]) => `${method} ${url}`),
    ['get /api/auth/options']
  );
});

test('while email is on: the sign-in email to start from, Send link, then the same answer for every address', async (t) => {
  const view = await draw(t, Login, { emails: true });
  await act(async () => field(view, 'email').props.onChange({ target: { value: ' ada@example.org' } }));
  await openForgot(view);
  let shown = dialog(view);
  assert.deepEqual(
    [shown.title, shown.lines],
    ['Reset your password', ["We'll email you a link to choose a new password."]]
  );
  const address = field(view, 'forgot-email');
  assert.deepEqual(
    [address.props.value, address.props.autoFocus, address.props.type],
    [' ada@example.org', true, 'email']
  );
  assert.deepEqual(
    [button(view, 'Cancel').props.variant, button(view, 'Send link').props.form],
    ['outlined', 'forgot-password-form']
  );
  // While it sends: "Sending…", with the field, both buttons and the close button disabled (design §4, QD).
  assert.equal(closeButton(view).props.disabled, false);
  let answer;
  answers['post /api/auth/forgot-password'] = new Promise((resolve) => (answer = resolve));
  let sending;
  await act(async () => {
    sending = find(view, (node) => node.props.id === 'forgot-password-form')[0].props.onSubmit({ preventDefault() {} });
  });
  assert.deepEqual(
    [
      field(view, 'forgot-email').props.disabled,
      button(view, 'Cancel').props.disabled,
      button(view, 'Sending…').props.disabled,
      closeButton(view).props.disabled,
    ],
    [true, true, true, true]
  );
  await act(async () => {
    answer({});
    await sending;
  });
  assert.deepEqual(calls.at(-1), ['post', '/api/auth/forgot-password', { email: 'ada@example.org' }]);
  assert.equal(closeButton(view).props.disabled, false);
  shown = dialog(view);
  assert.deepEqual(
    [shown.title, shown.lines],
    [
      'Check your email',
      [
        "If an account uses ada@example.org, we've sent it a link to choose a new password. The link works for 1 hour.",
        "Check spam if it doesn't arrive.",
      ],
    ]
  );
  assert.equal(one(view, 'strong').props.className, 'mst-forgot-email');
  await act(async () => button(view, 'Done').props.onClick());
  assert.equal(dialog(view).open, false);
  assert.deepEqual(pages.went, []); // opened from the page, so the address has nothing to take out
  // The next opening starts afresh.
  await openForgot(view);
  assert.deepEqual(
    [dialog(view).title, field(view, 'forgot-email').props.value],
    ['Reset your password', ' ada@example.org']
  );
});

test("a bad address is said under the field, and nothing is sent; the network's 429 and a failure are said in the dialog", async (t) => {
  const view = await draw(t, Login, { emails: true });
  await openForgot(view);
  await typeIn(view, 'forgot-email', 'ada.example.org');
  await send(view);
  const help = () => find(view, (node) => node.type === 'FormHelperText' && node.props.id === 'forgot-email-help')[0];
  assert.deepEqual([field(view, 'forgot-email').props.error, textOf(help())], [true, FORGOT.badAddress]);
  assert.equal(calls.length, 1); // only `options`
  await typeIn(view, 'forgot-email', 'ada@example.org');
  assert.deepEqual([field(view, 'forgot-email').props.error, help()], [false, undefined]);
  answers['post /api/auth/forgot-password'] = [refused(429, { error: 'Rate limit exceeded' }), refused(500)];
  await send(view);
  assert.deepEqual(dialog(view).alerts, [NETWORK]);
  await send(view);
  assert.deepEqual(dialog(view).alerts, ["Couldn't send the link. Try again."]);
});

test("a 404 from Send link means the server stopped emailing: the dialog becomes today's", async (t) => {
  const view = await draw(t, Login, { emails: true });
  await openForgot(view);
  await typeIn(view, 'forgot-email', 'ada@example.org');
  answers['post /api/auth/forgot-password'] = undefined;
  answers['get /api/auth/options'] = undefined;
  await send(view);
  await settle();
  assert.deepEqual(
    calls.map(([method, url]) => `${method} ${url}`),
    ['get /api/auth/options', 'post /api/auth/forgot-password', 'get /api/auth/options']
  );
  assert.deepEqual([dialog(view).open, dialog(view).title], [true, 'Password recovery']);
});

test('/login?forgot=1 opens the dialog once the server has answered, on or off; closing takes it out of the address', async (t) => {
  const on = await draw(t, Login, { emails: true, search: '?forgot=1' });
  assert.deepEqual([dialog(on).open, dialog(on).title], [true, 'Reset your password']);
  await act(async () => button(on, 'Cancel').props.onClick());
  await act(async () => field(on, 'email').props.onChange({ target: { value: 'ada@example.org' } }));
  assert.equal(dialog(on).open, false);
  // In the address's place, keeping the page's state, so a reload doesn't open the dialog again (design §3.3, QD).
  const replaced = { replace: true, state: null };
  assert.deepEqual(pages.went, [[{ pathname: '/login', search: '', hash: '' }, replaced]]);
  const off = await draw(t, Login, { search: '?next=/join-organisation&forgot=1' });
  assert.deepEqual([dialog(off).open, dialog(off).title], [true, 'Password recovery']);
  // The close button does the same, keeping every other parameter, such as an invitation's `next`.
  await act(async () => closeButton(off).props.onClick());
  assert.deepEqual(pages.went, [[{ pathname: '/login', search: '?next=%2Fjoin-organisation', hash: '' }, replaced]]);
});

// The new-password page: `hash` is the link's fragment.
async function drawReset(t, { emails, hash }) {
  globalThis.window = { location: { hash, pathname: '/reset-password' }, history: { replaceState: () => {} } };
  t.after(() => delete globalThis.window);
  return draw(t, ResetPasswordPage, { emails });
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
