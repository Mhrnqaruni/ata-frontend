// Sign-up's code step (Phase 1.65, S4.2; SOT-4.2, SOT-4.5; design.md §3.2, §4, §5; T-13): the code field's cleaning, the
// countdown, the refusal words and the three kinds of 429, then the create-account page itself, drawn with React.
// S6.1 (the Designer's QD fixes): a number keeps its word with a no-break space (\u00a0), too many codes mutes Send again
// with no clock, and an account made meanwhile disables Create account.
// S7.1 (the Designer's trial): the hint under the code says how long it works, from the API, and Create account stays
// enabled while the code is short: a press says what's missing. S7.2: the form's button says Continue while email is on
// (Create account while it's off), and a press says what's missing under each field and the box, then focuses the first.
// Phase 1.66 (SOT-5.4, design §3.3): from the email's link, the invited address skips the code and joins at once.
// Area: identity
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import {
  cleanCode,
  clearSignupDraft,
  clockLabel,
  isAccountExists,
  keepSignupDraft,
  needsCode,
  readSignupDraft,
  registerRefusal,
  secondsLeft,
  sendRefusal,
  shortCode,
  waitWords,
} from '../src/components/auth/codeRules.js';

const NETWORK = 'Too many tries from this network. Try again in a few minutes.';
const NOT_SUPPORTED = "We can't send email to this address. Use one without accents or non-English letters.";

// An auth refusal as authService throws it (S4.1): the status, the server's code and its extra fields.
const refusal = (status, code = '', extra = {}) =>
  Object.assign(new Error('Refused'), { status, code, triesLeft: null, retryAfterSeconds: null, ...extra });

test('the code field keeps the digits, the first six: a pasted " 123456", "123456\\n" or "123 456" is the code', () => {
  assert.deepEqual([' 123456', '123456\n', '123 456', '1234567', '12a34', '', undefined].map(cleanCode), [
    '123456',
    '123456',
    '123456',
    '123456',
    '1234',
    '',
    '',
  ]);
});

test('the countdown: whole seconds rounded up, "M:SS", then "H:MM:SS" from an hour, and never below 0', () => {
  assert.deepEqual(
    [secondsLeft(60_000, 0), secondsLeft(60_000, 18_001), secondsLeft(60_000, 60_000), secondsLeft(60_000, 75_000)],
    [60, 42, 0, 0]
  );
  assert.deepEqual([60, 59, 42, 9, 0, -3, 3600, 3725].map(clockLabel), [
    '1:00',
    '0:59',
    '0:42',
    '0:09',
    '0:00',
    '0:00',
    '1:00:00',
    '1:02:05',
  ]);
});

test('"Too many codes" says how long, rounded up so never too early: minutes, then hours from 60 minutes', () => {
  // A no-break space holds the number to its word, so a phone never breaks between them (design §6, QD).
  assert.deepEqual([1, 61, 1800, 3540, 3541, 3600, 3601, 86_400].map(waitWords), [
    '1\u00a0minute',
    '2\u00a0minutes',
    '30\u00a0minutes',
    '59\u00a0minutes',
    '1\u00a0hour',
    '1\u00a0hour',
    '2\u00a0hours',
    '24\u00a0hours',
  ]);
});

test("a refused code is said on the field in design §5's words; locked, expired and used wait for a new code", () => {
  assert.deepEqual(registerRefusal(refusal(400, 'CODE_WRONG', { triesLeft: 4 })), {
    place: 'field',
    words: "That code isn't right. You have 4\u00a0more\u00a0tries.",
    lock: false,
    signIn: false,
  });
  // "1 more try" stays on one line: no-break spaces between the number and its words (design §6, QD).
  assert.equal(
    registerRefusal(refusal(400, 'CODE_WRONG', { triesLeft: 1 })).words,
    "That code isn't right. You have 1\u00a0more\u00a0try."
  );
  assert.equal(
    registerRefusal(refusal(400, 'CODE_WRONG', { triesLeft: 1 }), { sentAgain: true }).words,
    "That code isn't right. Use the newest code. You have 1\u00a0more\u00a0try."
  );
  for (const [status, code, words] of [
    [429, 'CODE_LOCKED', 'Too many wrong tries. Send a new code.'],
    [410, 'CODE_EXPIRED', 'This code has expired. Send a new code.'],
    [410, 'CODE_USED', 'This code has been used. Send a new code.'],
  ]) {
    assert.deepEqual(registerRefusal(refusal(status, code)), { place: 'field', words, lock: true, signIn: false });
  }
});

test('the rest go at the top: ACCOUNT_EXISTS, read by its code and never its status, offers Sign in', () => {
  const exists = { place: 'top', words: 'An account with this email already exists.', lock: false, signIn: true };
  assert.deepEqual(registerRefusal(refusal(400, 'ACCOUNT_EXISTS')), exists);
  assert.deepEqual(registerRefusal(refusal(409, 'ACCOUNT_EXISTS')), exists);
  const anythingElse = { place: 'top', words: "Couldn't create the account. Try again.", lock: false, signIn: false };
  assert.deepEqual(registerRefusal(Object.assign(refusal(400), { message: 'Email already in use' })), anythingElse);
  assert.deepEqual(registerRefusal(refusal(422)), anythingElse);
  assert.deepEqual(registerRefusal(refusal(500)), anythingElse);
  assert.deepEqual(registerRefusal(new Error('Network Error')), anythingElse);
  assert.deepEqual(
    [isAccountExists(refusal(400, 'ACCOUNT_EXISTS')), isAccountExists(refusal(400)), isAccountExists(undefined)],
    [true, false, false]
  );
  assert.deepEqual([needsCode(refusal(400, 'CODE_REQUIRED')), needsCode(refusal(400, 'CODE_WRONG'))], [true, false]);
});

test('the three kinds of 429: CODE_LOCKED is locked, TOO_MANY_CODES counts down or waits, any other is the network', () => {
  // Making the account.
  assert.equal(registerRefusal(refusal(429, 'CODE_LOCKED')).words, 'Too many wrong tries. Send a new code.');
  assert.deepEqual(registerRefusal(refusal(429)), { place: 'top', words: NETWORK, lock: false, signIn: false });
  // Sending the code: 60 s or less counts down; more waits at the top, Send again muted that long.
  const tooMany = (seconds) => refusal(429, 'TOO_MANY_CODES', { retryAfterSeconds: seconds });
  assert.deepEqual(sendRefusal(tooMany(42)), { kind: 'countdown', seconds: 42 });
  assert.deepEqual(sendRefusal(tooMany(60)), { kind: 'countdown', seconds: 60 });
  assert.deepEqual(sendRefusal(tooMany(1800)), {
    kind: 'top',
    words: 'Too many codes. Try again in 30\u00a0minutes.',
    wait: 1800,
    off: false,
  });
  assert.equal(sendRefusal(tooMany(5400)).words, 'Too many codes. Try again in 2\u00a0hours.');
  assert.deepEqual(sendRefusal(refusal(429)), { kind: 'top', words: NETWORK, wait: 0, off: false });
  // A failed send; a server that stopped emailing (404); an address it can't email, said under Email.
  const failed = { kind: 'top', words: "Couldn't send the code. Try again.", wait: 0, off: false };
  assert.deepEqual(sendRefusal(refusal(500)), failed);
  assert.deepEqual(sendRefusal(new Error('Network Error')), failed);
  assert.deepEqual(sendRefusal(refusal(404)), { ...failed, off: true });
  // design §5's words, never the server's detail.
  const notSupported = Object.assign(refusal(400, 'EMAIL_NOT_SUPPORTED'), { message: "We can't email this address." });
  assert.deepEqual(sendRefusal(notSupported), { kind: 'email', words: NOT_SUPPORTED });
  // An address the server's address check refuses (422, S6.2): under Email, in the sign-up form's own words.
  assert.deepEqual(sendRefusal(refusal(422)), { kind: 'email', words: 'Please enter a valid email address.' });
});

test('the half-finished sign-up is kept for the tab without the password, and forgotten once the account is made', () => {
  const kept = new Map();
  const storage = {
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => kept.set(key, value),
    removeItem: (key) => kept.delete(key),
  };
  const details = {
    fullName: 'Ada Lovelace',
    email: 'ada@example.org',
    password: 'correct-horse',
    accountType: 'parent',
  };
  keepSignupDraft(details, storage);
  assert.doesNotMatch(kept.get('mst-signup-draft'), /correct-horse/);
  assert.deepEqual(readSignupDraft(storage), {
    fullName: 'Ada Lovelace',
    email: 'ada@example.org',
    accountType: 'parent',
  });
  clearSignupDraft(storage);
  assert.deepEqual(readSignupDraft(storage), {});
  // An odd or broken draft fills nothing in; a browser that refuses storage changes nothing.
  kept.set('mst-signup-draft', '{"accountType":"admin","email":7,"password":"x"}');
  assert.deepEqual(readSignupDraft(storage), {});
  kept.set('mst-signup-draft', 'not json');
  assert.deepEqual(readSignupDraft(storage), {});
  const refuse = () => {
    throw new Error('Denied');
  };
  const refusing = { getItem: refuse, setItem: refuse, removeItem: refuse };
  assert.doesNotThrow(() => keepSignupDraft(details, refusing));
  assert.deepEqual(readSignupDraft(refusing), {});
  assert.doesNotThrow(() => clearSignupDraft(refusing));
});

test("S7.1: a short code gets the field's own words and no call; six digits are whole", () => {
  const short = { place: 'field', words: 'Enter the 6-digit code from your email', lock: false, signIn: false };
  assert.deepEqual([shortCode(''), shortCode('12345'), shortCode('12 34 5')], [short, short, short]);
  assert.equal(shortCode('123456'), null);
});

// --- The page ---
// Register.jsx as written, drawn with react-test-renderer. MUI is plain elements, so the tests read their props, and
// stand-ins take the sign-in, the snackbar, the theme, the invitation, the API client, the pictures and the CSS.
const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const went = [];
const mui = ['Alert', 'Box', 'Button', 'Checkbox', 'CircularProgress', 'FormControl', 'FormControlLabel'];
mui.push('FormHelperText', 'FormLabel', 'IconButton', 'InputAdornment', 'Link', 'OutlinedInput', 'Paper', 'Radio');
mui.push('RadioGroup', 'Stack', 'TextField', 'Typography');
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': Object.fromEntries(mui.map((name) => [name, name])),
  'react-router-dom': { Link: 'RouterLink', useNavigate: () => (to, options) => went.push([to, options]) },
};
const standIns = {
  useAuth: 'export const useAuth = () => globalThis.signUpPage.auth;',
  useSnackbar: 'export const useSnackbar = () => ({ showSnackbar: () => {} });',
  useThemeMode: "export const useThemeMode = () => ({ mode: 'light', toggleThemeMode: () => {} });",
  useJoinInvite: 'export default () => globalThis.signUpPage.join;',
  joinActions: 'export default () => globalThis.signUpPage.actions;',
  GradingLine: 'export default () => null;',
  api: `export default {
    get: (...args) => globalThis.signUpPage.server('get', ...args),
    post: (...args) => globalThis.signUpPage.server('post', ...args),
  };`,
  picture: "export default 'logo.png';",
  css: '',
};
const bundle = await build({
  stdin: {
    contents: `export { default } from './src/pages/Register.jsx';
export { default as authService } from './src/services/authService.js';`,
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
        const names =
          /(^|\/)(useAuth|useSnackbar|useThemeMode|useJoinInvite|joinActions|GradingLine|api)$|\.(css|png)$/;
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
const page = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], page, page.exports);
const { default: Register, authService } = page.exports;

// The server: each `${method} ${url}` answers with a body, or fails with an Error; a list answers in turn, and
// nothing set is a 404. The tab's sessionStorage is a Map.
const calls = [];
let answers = {};
const refused = (status, data) =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    code: 'ERR_BAD_REQUEST',
    response: { status, data },
  });
const SENT = { expires_in_minutes: 10, resend_after_seconds: 60 };
// The invitation from the email's link (Phase 1.66): its proof, matched by the server to the address it was sent to.
const PROOF = 'Ab3_dE-fG7hIjKlMnOpQrS';
const INVITED = {
  active: true,
  token: 'invite-token',
  proof: PROOF,
  organizationName: 'Oak Hill Academy',
  invitedEmail: 'ada@example.org',
  hasAccount: false,
};
const OAK = { id: 'o1', name: 'Oak Hill Academy', role: 'member' };
const joined = []; // what the page asked of the join's two moves
globalThis.signUpPage = {
  async server(method, url, body) {
    calls.push([method, url, body]);
    const queued = answers[`${method} ${url}`];
    const answer = Array.isArray(queued) ? queued.shift() : queued;
    if (answer === undefined) throw refused(404, { detail: 'Not Found' });
    if (answer instanceof Error) throw answer;
    return { data: answer };
  },
  actions: {
    join: async (token, user) => joined.push(['join', token, user.id]),
    open: (user, organization, message) => joined.push(['open', user.id, organization, message]),
  },
};
const tab = new Map();
globalThis.sessionStorage = {
  getItem: (key) => tab.get(key) ?? null,
  setItem: (key, value) => tab.set(key, String(value)),
  removeItem: (key) => tab.delete(key),
};
mock.method(console, 'error', () => {}); // register logs its failures for the developer, as before

const settle = () => act(() => new Promise((resolve) => setImmediate(resolve)));

// Opens the page as a new visit (`reload` keeps the tab's storage), with email on or off and maybe an invitation: `join`
// a copied link's, or `invited` the email's (true, or what differs from INVITED). The clock and the countdown's timer are
// the test's own.
async function openPage(t, { emails = false, join = false, invited = null, reload = false } = {}) {
  if (!reload) {
    t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 0 });
    tab.clear();
  }
  calls.length = 0;
  went.length = 0;
  joined.length = 0;
  answers = {
    'get /api/auth/options': emails ? { account_emails: true } : undefined,
    'post /api/auth/signup-code': emails ? SENT : undefined,
    'post /api/auth/register': { id: 'new-user' },
    'post /api/organization-invites/sign-up': { organization: OAK },
  };
  globalThis.signUpPage.join = join
    ? { active: true, token: 'invite-token', organizationName: 'Oak Hill Academy' }
    : { active: false, token: '', organizationName: '' };
  if (invited) globalThis.signUpPage.join = { ...INVITED, ...invited };
  globalThis.signUpPage.auth = {
    register: (payload) => authService.register(payload),
    login: async (email) => ({ id: 'new-user', email, accountType: 'teacher' }),
  };
  let view;
  await act(async () => {
    view = create(React.createElement(Register));
  });
  await settle(); // the server's answer to `options`
  t.after(() => act(() => view.unmount()));
  return view;
}

const find = (view, match) => view.root.findAll((node) => typeof node.type === 'string' && match(node));
const textOf = (node) => (typeof node === 'string' ? node : node.children.map(textOf).join(''));
const heading = (view) => textOf(find(view, (node) => node.type === 'h1')[0]);
const field = (view, id) => find(view, (node) => node.type === 'OutlinedInput' && node.props.id === id)[0];
const helpOf = (view, id) => find(view, (node) => node.type === 'FormHelperText' && node.props.id === `${id}-help`)[0];
const errors = (view) => find(view, (node) => node.type === 'Alert' && node.props.severity === 'error');
const byMst = (view, name) => find(view, (node) => node.props['data-mst'] === name)[0];
const waitLine = (view) => find(view, (node) => node.props.className === 'mst-code-wait').map(textOf)[0];
const spoken = (view) => textOf(find(view, (node) => node.props.role === 'status')[0]);
const terms = (view) => find(view, (node) => node.type === 'FormControlLabel')[0].props.control;
const formButton = (view) => find(view, (node) => node.type === 'Button' && node.props.type === 'submit')[0];
// The form's own "Already have an account? Sign in" lines, each with where its Sign in goes.
const signInLines = (view) =>
  find(view, (node) => node.props.className === 'mst-auth-signup').map((line) => [
    textOf(line),
    line.findAll((node) => node.type === 'Link')[0]?.props.to,
  ]);
const submit = (view) =>
  act(async () => find(view, (node) => node.props.component === 'form')[0].props.onSubmit({ preventDefault() {} }));
const typeCode = (view, value) => act(async () => field(view, 'signup-code').props.onChange({ target: { value } }));
const asked = () => calls.map(([method, url]) => `${method} ${url}`);

async function fillIn(view, { accountType = 'teacher' } = {}) {
  const details = { fullName: 'Ada Lovelace', email: 'ada@example.org', password: 'correct-horse' };
  await act(async () => {
    for (const [name, value] of Object.entries(details)) field(view, name).props.onChange({ target: { name, value } });
    find(view, (node) => node.type === 'input' && node.props.value === accountType)[0]?.props.onChange({
      target: { name: 'accountType', value: accountType },
    });
  });
  await act(async () => terms(view).props.onChange({ target: { checked: true } }));
}

test('while email is off (options 404), sign-up is as before: no code step, and the account is made at once', async (t) => {
  const view = await openPage(t);
  assert.equal(heading(view), 'Create your account');
  // The form's button makes the account while email is off, so it says so (S7.2), and it's enabled.
  assert.deepEqual([textOf(formButton(view)), formButton(view).props.disabled], ['Create account', false]);
  assert.deepEqual(signInLines(view), [['Already have an account? Sign in', '/login']]);
  assert.equal(textOf(helpOf(view, 'password')), 'Use at least 8 characters.'); // the one password line (D11)
  await fillIn(view);
  await submit(view);
  assert.deepEqual(asked(), ['get /api/auth/options', 'post /api/auth/register']);
  assert.equal('emailCode' in calls[1][2], false);
  assert.equal(Boolean(field(view, 'signup-code')), false);
  assert.equal(tab.size, 0);
  assert.deepEqual(went.at(-1)?.[1], { replace: true }); // signed in and gone on, as before
});

test('while email is on, Continue sends the code, then the code step in design §5 words', async (t) => {
  const view = await openPage(t, { emails: true });
  assert.equal(textOf(formButton(view)), 'Continue'); // S7.2: the form's button only sends the code
  await fillIn(view);
  await submit(view);
  assert.deepEqual(calls.at(-1), ['post', '/api/auth/signup-code', { email: 'ada@example.org' }]);
  assert.equal(heading(view), 'Check your email');
  const line = find(view, (node) => node.type === 'p' && node.parent?.type === 'header')[0];
  assert.equal(textOf(line), 'Enter the 6-digit code we sent to ada@example.org.');
  assert.equal(find(view, (node) => node.type === 'strong')[0].props.className, 'mst-code-email');
  const code = field(view, 'signup-code');
  assert.deepEqual(
    [code.props.autoComplete, code.props.inputProps, code.props.autoFocus, code.props.value, 'maxLength' in code.props],
    ['one-time-code', { inputMode: 'numeric' }, true, '', false]
  );
  assert.equal(
    textOf(find(view, (node) => node.type === 'FormLabel' && node.props.htmlFor === 'signup-code')[0]),
    'Code'
  );
  const button = byMst(view, 'create-with-code');
  // Create account is enabled while the code is short (S7.1), and the hint says how long the code works.
  assert.deepEqual([textOf(button), button.props.disabled], ['Create account', false]);
  assert.equal(textOf(helpOf(view, 'signup-code')), 'It works for 10\u00a0minutes. Not there? Check spam or junk.');
  // The bottom line counts down, muted; then Send again is a link, and screen readers hear it once, then.
  assert.deepEqual(
    [waitLine(view), Boolean(byMst(view, 'send-code-again')), spoken(view)],
    ['Send again in 1:00', false, '']
  );
  await act(async () => t.mock.timers.tick(18_000));
  assert.equal(waitLine(view), 'Send again in 0:42');
  await act(async () => t.mock.timers.tick(42_000));
  assert.deepEqual(
    [waitLine(view), textOf(byMst(view, 'send-code-again')), spoken(view)],
    [undefined, 'Send again', 'Send again']
  );
  assert.equal(textOf(byMst(view, 'use-different-email')), 'Use a different email');
  assert.deepEqual(signInLines(view), []); // the form's Sign in line shows here from an invitation only
  // The tab keeps the details for a reload, never the password.
  assert.deepEqual(JSON.parse(tab.get('mst-signup-draft')), {
    fullName: 'Ada Lovelace',
    email: 'ada@example.org',
    accountType: 'teacher',
  });
});

test('S7.2: a press on an empty form says what each field and the box need, and focuses the name', async (t) => {
  const view = await openPage(t, { emails: true });
  const focused = [];
  const plant = (ref, name) => Object.assign(ref, { current: { focus: () => focused.push(name) } });
  for (const name of ['fullName', 'email', 'password']) plant(field(view, name).props.inputRef, name);
  plant(terms(view).props.inputRef, 'terms');
  await submit(view);
  assert.deepEqual(asked(), ['get /api/auth/options']);
  assert.deepEqual(
    ['fullName', 'email', 'password', 'terms'].map((id) => textOf(helpOf(view, id))),
    [
      'Full name must be at least 3 characters.',
      'Please enter a valid email address.',
      'Password must be at least 8 characters.',
      'Tick the box to accept the terms',
    ]
  );
  assert.deepEqual([terms(view).props.inputProps['aria-describedby'], focused], ['terms-help', ['fullName']]);
  // Everything but the box: only the box's words, and the cursor goes to it; ticking it takes them away.
  await fillIn(view);
  await act(async () => terms(view).props.onChange({ target: { checked: false } }));
  await submit(view);
  assert.deepEqual([asked().length, helpOf(view, 'fullName'), focused], [1, undefined, ['fullName', 'terms']]);
  assert.equal(textOf(helpOf(view, 'terms')), 'Tick the box to accept the terms');
  await act(async () => terms(view).props.onChange({ target: { checked: true } }));
  assert.equal(helpOf(view, 'terms'), undefined);
  await submit(view);
  assert.deepEqual(calls.at(-1), ['post', '/api/auth/signup-code', { email: 'ada@example.org' }]);
});

test("S7.1: the hint has the API's minutes, and a short code is said under the field without a call", async (t) => {
  const view = await openPage(t, { emails: true });
  answers['post /api/auth/signup-code'] = { expires_in_minutes: 15, resend_after_seconds: 60 };
  await fillIn(view);
  await submit(view);
  const hint = 'It works for 15\u00a0minutes. Not there? Check spam or junk.';
  assert.deepEqual([field(view, 'signup-code').props.error, textOf(helpOf(view, 'signup-code'))], [false, hint]);
  await typeCode(view, '12345');
  const asking = calls.length;
  await submit(view);
  assert.equal(calls.length, asking);
  assert.deepEqual(
    [field(view, 'signup-code').props.error, textOf(helpOf(view, 'signup-code'))],
    [true, 'Enter the 6-digit code from your email']
  );
  // Typing takes the words away, and the hint is back.
  await typeCode(view, '123456');
  assert.deepEqual([field(view, 'signup-code').props.error, textOf(helpOf(view, 'signup-code'))], [false, hint]);
});

test('a pasted code is cleaned; a wrong one says the tries left, and after Send again asks for the newest', async (t) => {
  const view = await openPage(t, { emails: true });
  await fillIn(view);
  await submit(view);
  for (const pasted of [' 123456', '123456\n', '123 456']) {
    await typeCode(view, pasted);
    assert.equal(field(view, 'signup-code').props.value, '123456');
  }
  assert.equal(byMst(view, 'create-with-code').props.disabled, false);
  const wrong = (left) => refused(400, { detail: "That code isn't right.", code: 'CODE_WRONG', tries_left: left });
  answers['post /api/auth/register'] = [wrong(4), wrong(3), { id: 'new-user' }];
  await submit(view);
  assert.equal(calls.at(-1)[2].emailCode, '123456');
  assert.equal(field(view, 'signup-code').props.error, true);
  assert.equal(textOf(helpOf(view, 'signup-code')), "That code isn't right. You have 4\u00a0more\u00a0tries.");
  // Send again, once the countdown ends: a new code, the field emptied, the helper says so, and the countdown again.
  await act(async () => t.mock.timers.tick(60_000));
  await act(async () => byMst(view, 'send-code-again').props.onClick());
  assert.deepEqual(calls.at(-1), ['post', '/api/auth/signup-code', { email: 'ada@example.org' }]);
  assert.equal(field(view, 'signup-code').props.value, '');
  assert.equal(textOf(helpOf(view, 'signup-code')), "New code sent. Check spam if it doesn't arrive.");
  assert.equal(waitLine(view), 'Send again in 1:00');
  await typeCode(view, '654321');
  await submit(view);
  assert.equal(
    textOf(helpOf(view, 'signup-code')),
    "That code isn't right. Use the newest code. You have 3\u00a0more\u00a0tries."
  );
  // The right code makes the account, forgets the kept details, signs in and goes on as before.
  await typeCode(view, '111111');
  await submit(view);
  assert.deepEqual([calls.at(-1)[1], calls.at(-1)[2].emailCode], ['/api/auth/register', '111111']);
  assert.equal(tab.has('mst-signup-draft'), false);
  assert.deepEqual(went.at(-1)?.[1], { replace: true });
});

test('locked: the field says so, and it and Create account stay disabled until a new code is sent', async (t) => {
  const view = await openPage(t, { emails: true });
  await fillIn(view);
  await submit(view);
  answers['post /api/auth/register'] = refused(429, { detail: 'Too many wrong tries.', code: 'CODE_LOCKED' });
  await typeCode(view, '123456');
  await submit(view);
  assert.equal(textOf(helpOf(view, 'signup-code')), 'Too many wrong tries. Send a new code.');
  assert.deepEqual(
    [field(view, 'signup-code').props.disabled, byMst(view, 'create-with-code').props.disabled],
    [true, true]
  );
  await act(async () => t.mock.timers.tick(60_000));
  await act(async () => byMst(view, 'send-code-again').props.onClick());
  assert.equal(field(view, 'signup-code').props.disabled, false);
  assert.equal(textOf(helpOf(view, 'signup-code')), "New code sent. Check spam if it doesn't arrive.");
});

test("in the code step, the network's 429 is said at the top, and the account made meanwhile offers Sign in", async (t) => {
  const view = await openPage(t, { emails: true, join: true });
  // From an invitation the form's own title names it, with no banner (the design gate's F8); the code step has its own.
  assert.equal(heading(view), 'Join Oak Hill Academy');
  await fillIn(view);
  await submit(view);
  assert.equal(byMst(view, 'join-banner'), undefined);
  // And the form's own Sign in line, under the bottom line, keeping the invitation (QA Q3-13).
  assert.deepEqual(signInLines(view), [['Already have an account? Sign in', '/login?next=/join-organisation']]);
  answers['post /api/auth/register'] = [
    refused(429, { detail: 'Too many tries. Wait a minute, then try again.' }),
    refused(400, { detail: 'An account with this email already exists.', code: 'ACCOUNT_EXISTS' }),
  ];
  await typeCode(view, '123456');
  await submit(view);
  assert.deepEqual(errors(view).map(textOf), [NETWORK]);
  assert.equal(byMst(view, 'create-with-code').props.disabled, false);
  await submit(view);
  const [exists] = errors(view);
  assert.equal(textOf(exists), 'An account with this email already exists.');
  assert.deepEqual(
    [exists.props.action.props.children, exists.props.action.props.to],
    ['Sign in', '/login?next=/join-organisation']
  );
  // Create account could only be refused again, so it's disabled; and the line under the bottom line hides, as the
  // alert's Sign in keeps the invitation (QD).
  assert.deepEqual([byMst(view, 'create-with-code').props.disabled, signInLines(view)], [true, []]);
});

test('in the code step, too many codes: the alert says how long, and Send again stays muted with no clock (QD)', async (t) => {
  const view = await openPage(t, { emails: true });
  await fillIn(view);
  await submit(view);
  await act(async () => t.mock.timers.tick(60_000));
  answers['post /api/auth/signup-code'] = refused(429, {
    detail: 'Too many codes.',
    code: 'TOO_MANY_CODES',
    retry_after_seconds: 1800,
  });
  await act(async () => byMst(view, 'send-code-again').props.onClick());
  assert.deepEqual(errors(view).map(textOf), ['Too many codes. Try again in 30\u00a0minutes.']);
  // One wait, said once: no "Send again in 29:59" beside the alert, only the muted link (design §4).
  const muted = byMst(view, 'send-code-again');
  assert.deepEqual([waitLine(view), textOf(muted), muted.props.disabled], [undefined, 'Send again', true]);
  // Once the wait is over, Send again is ready, and screen readers hear it then.
  await act(async () => t.mock.timers.tick(1_800_000));
  assert.deepEqual([byMst(view, 'send-code-again').props.disabled, spoken(view)], [false, 'Send again']);
});

test('a refused code send keeps the form: too many codes, the network and a failure at the top; Email under it', async (t) => {
  const view = await openPage(t, { emails: true });
  await fillIn(view);
  const tooMany = (seconds) =>
    refused(429, { detail: 'Too many codes.', code: 'TOO_MANY_CODES', retry_after_seconds: seconds });
  answers['post /api/auth/signup-code'] = [
    tooMany(1800),
    refused(429, { error: 'Rate limit exceeded: 600 per 1 hour' }),
    refused(500, { detail: 'Internal Server Error' }),
    refused(400, { detail: "We can't email this address.", code: 'EMAIL_NOT_SUPPORTED' }),
    tooMany(42),
  ];
  for (const words of [
    'Too many codes. Try again in 30\u00a0minutes.',
    NETWORK,
    "Couldn't send the code. Try again.",
  ]) {
    await submit(view);
    assert.deepEqual([heading(view), errors(view).map(textOf)], ['Create your account', [words]]);
  }
  await submit(view);
  assert.deepEqual([errors(view).length, textOf(helpOf(view, 'email'))], [0, NOT_SUPPORTED]);
  // Another address, then too many codes for 42 s or less: the code step opens, counting those down.
  await act(async () => field(view, 'email').props.onChange({ target: { name: 'email', value: 'ada.l@example.org' } }));
  await submit(view);
  assert.deepEqual([heading(view), waitLine(view)], ['Check your email', 'Send again in 0:42']);
});

test('CODE_REQUIRED (the page thought email was off): it asks again, sends a code, then shows the code step', async (t) => {
  const view = await openPage(t);
  answers['get /api/auth/options'] = { account_emails: true };
  answers['post /api/auth/signup-code'] = SENT;
  answers['post /api/auth/register'] = refused(400, {
    detail: 'Reload this page, then create your account again.',
    code: 'CODE_REQUIRED',
  });
  await fillIn(view);
  await submit(view);
  assert.deepEqual(asked(), [
    'get /api/auth/options',
    'post /api/auth/register',
    'get /api/auth/options',
    'post /api/auth/signup-code',
  ]);
  assert.deepEqual([heading(view), errors(view).length], ['Check your email', 0]);
});

test("the page thought email was off, and the server can't email the address: under Email, in design §5's words", async (t) => {
  const view = await openPage(t);
  answers['post /api/auth/register'] = refused(400, {
    detail: "We can't email this address.",
    code: 'EMAIL_NOT_SUPPORTED',
  });
  await fillIn(view);
  await submit(view);
  assert.deepEqual(
    [heading(view), errors(view).length, textOf(helpOf(view, 'email'))],
    ['Create your account', 0, NOT_SUPPORTED]
  );
});

test('Use a different email: the form with everything kept and the cursor in Email; a reload keeps all but the password', async (t) => {
  const view = await openPage(t, { emails: true });
  await fillIn(view, { accountType: 'parent' });
  await submit(view);
  await act(async () => byMst(view, 'use-different-email').props.onClick());
  assert.equal(heading(view), 'Create your account');
  const values = (page) => ['fullName', 'email', 'password'].map((id) => field(page, id).props.value);
  assert.deepEqual(values(view), ['Ada Lovelace', 'ada@example.org', 'correct-horse']);
  assert.equal(terms(view).props.checked, true);
  assert.deepEqual([field(view, 'fullName').props.autoFocus, field(view, 'email').props.autoFocus], [false, true]);
  const reloaded = await openPage(t, { emails: true, reload: true });
  assert.deepEqual(values(reloaded), ['Ada Lovelace', 'ada@example.org', '']);
  assert.equal(find(reloaded, (node) => node.type === 'input' && node.props.value === 'parent')[0].props.checked, true);
});

test('from an invitation, "Sign in instead" follows ACCOUNT_EXISTS only, never another 400', async (t) => {
  const view = await openPage(t, { join: true });
  answers['post /api/auth/register'] = [
    refused(400, { detail: 'This email is already waiting for an invitation.' }),
    refused(400, { detail: 'An account with this email already exists.', code: 'ACCOUNT_EXISTS' }),
  ];
  await fillIn(view);
  await submit(view);
  let [alert] = errors(view);
  assert.deepEqual(
    [textOf(alert), Boolean(alert.props.action)],
    ['This email is already waiting for an invitation.', false]
  );
  await submit(view);
  [alert] = errors(view);
  assert.equal(textOf(alert), 'You already have an account.');
  assert.deepEqual(
    [alert.props.action.props.children, alert.props.action.props.to],
    ['Sign in instead', '/login?next=/join-organisation']
  );
});

// --- Phase 1.66: sign-up from the email's link (SOT-5.4, design §3.3) ---

const typeEmail = (view, value) =>
  act(async () => field(view, 'email').props.onChange({ target: { name: 'email', value } }));

test("from the email's link: the address is filled in, and Create account and join makes the account and joins with no code", async (t) => {
  const view = await openPage(t, { emails: true, invited: true });
  assert.deepEqual(
    [field(view, 'email').props.value, textOf(formButton(view))],
    ['ada@example.org', 'Create account and join']
  );
  await fillIn(view);
  await submit(view);
  assert.deepEqual(asked(), ['get /api/auth/options', 'post /api/organization-invites/sign-up']);
  const body = calls.at(-1)[2];
  assert.deepEqual(
    [body.email, body.fullName, body.token, body.proof, 'emailCode' in body],
    ['ada@example.org', 'Ada Lovelace', 'invite-token', PROOF, false]
  );
  // Signed in with the same details, then into the organisation, saying so (design §3.5).
  assert.deepEqual(joined, [['open', 'new-user', OAK, "You've joined Oak Hill Academy."]]);
  assert.equal(Boolean(field(view, 'signup-code')), false);
});

test("from the email's link, another address: Continue, then the code step; the words follow the typing", async (t) => {
  const view = await openPage(t, { emails: true, invited: true });
  await fillIn(view);
  await typeEmail(view, 'ada.l@example.org');
  assert.equal(textOf(formButton(view)), 'Continue');
  await typeEmail(view, ' ADA@example.org');
  assert.equal(textOf(formButton(view)), 'Create account and join');
  await typeEmail(view, 'ada.l@example.org');
  await submit(view);
  assert.deepEqual(calls.at(-1), ['post', '/api/auth/signup-code', { email: 'ada.l@example.org' }]);
  assert.equal(heading(view), 'Check your email');
});

test("the server doesn't confirm the proof (403): today's code step for that address, and Continue from then on", async (t) => {
  const view = await openPage(t, { emails: true, invited: true });
  answers['post /api/organization-invites/sign-up'] = refused(403, {
    detail: 'Not proven.',
    code: 'INVITE_NOT_PROVEN',
  });
  await fillIn(view);
  await submit(view);
  assert.deepEqual(asked().slice(1), ['post /api/organization-invites/sign-up', 'post /api/auth/signup-code']);
  assert.deepEqual([heading(view), errors(view).length], ['Check your email', 0]);
  await act(async () => byMst(view, 'use-different-email').props.onClick());
  assert.equal(textOf(formButton(view)), 'Continue');
});

test('the invited address already has an account: Sign in instead, as today, and nothing joins', async (t) => {
  const view = await openPage(t, { emails: true, invited: true });
  answers['post /api/organization-invites/sign-up'] = refused(400, {
    detail: 'An account with this email already exists.',
    code: 'ACCOUNT_EXISTS',
  });
  await fillIn(view);
  await submit(view);
  const [alert] = errors(view);
  assert.deepEqual(
    [textOf(alert), alert.props.action.props.children, alert.props.action.props.to],
    ['You already have an account.', 'Sign in instead', '/login?next=/join-organisation']
  );
  assert.deepEqual(joined, []);
});

test('refused after the account is made (no free seat), or no answer: it signs in if it can, then the invitation page', async (t) => {
  const view = await openPage(t, { emails: true, invited: true });
  answers['post /api/organization-invites/sign-up'] = [
    refused(402, { detail: 'This organisation has no free seat.', code: 'PLAN_LIMIT' }),
    new Error('Network Error'),
  ];
  const signedIn = [];
  globalThis.signUpPage.auth.login = async (email) => {
    signedIn.push(email);
    return { id: 'new-user', email };
  };
  await fillIn(view);
  await submit(view);
  assert.deepEqual(
    [signedIn, went.at(-1), joined],
    [['ada@example.org'], ['/join-organisation', { replace: true }], []]
  );
  // No answer at all, and no account to sign in to: the invitation page all the same, signed out.
  globalThis.signUpPage.auth.login = async () => {
    throw new Error('Incorrect email or password');
  };
  went.length = 0;
  await submit(view);
  assert.deepEqual([went, errors(view).length], [[['/join-organisation', { replace: true }]], 0]);
});

test("the invitation's address fills only an empty field, and not one that already has an account", async (t) => {
  const withAccount = await openPage(t, { emails: true, invited: { hasAccount: true } });
  assert.deepEqual([field(withAccount, 'email').props.value, textOf(formButton(withAccount))], ['', 'Continue']);
  // A sign-up kept for the tab keeps its own address.
  tab.set('mst-signup-draft', JSON.stringify({ fullName: 'Ada', email: 'kept@example.org', accountType: 'teacher' }));
  const kept = await openPage(t, { emails: true, invited: true, reload: true });
  assert.equal(field(kept, 'email').props.value, 'kept@example.org');
});
