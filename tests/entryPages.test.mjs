// The pages of the way in (Phase 1.71, design A5 to A8): both sides' forms, "Check your email", and the short form of the
// other side, drawn with React as they are written. What's typed is kept but never the password, every refusal says what
// to do, a second press makes no second child, and nothing is opened before "Start". The rules alone: codeStep.test.mjs,
// refusals.test.mjs, sides.test.mjs. Phase 1.66 (SOT-5.4): the email's link skips the code and joins at once.
// Area: identity
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const NETWORK = 'Too many tries from this network. Try again in a few minutes.';
const NOT_SUPPORTED = "We can't send email to this address. Use one without accents or non-English letters.";

// MUI is plain elements, so the tests read their props; stand-ins take the sign-in, the invitation, the API client, the
// pictures and the CSS. Everything else is the app's own code.
const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const went = [];
const place = { pathname: '/register/school', search: '', hash: '', state: null };
const go = (to, options) => went.push([to, options]);
const mui = ['Alert', 'Box', 'Button', 'Checkbox', 'CircularProgress', 'FormControl', 'FormControlLabel'];
mui.push('FormHelperText', 'FormLabel', 'IconButton', 'InputAdornment', 'Link', 'OutlinedInput', 'Paper', 'Stack');
mui.push('Tooltip', 'Typography');
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': { ...Object.fromEntries(mui.map((name) => [name, name])), useMediaQuery: () => false },
  '@tanstack/react-query': require('@tanstack/react-query'),
  'react-router-dom': {
    Link: 'RouterLink',
    NavLink: 'RouterLink',
    Navigate: 'Navigate',
    useNavigate: () => go,
    useLocation: () => place,
    useNavigationType: () => 'PUSH',
    useParams: () => ({}),
    matchRoutes: require('react-router-dom').matchRoutes,
  },
};
const standIns = {
  useAuth: 'export const useAuth = () => globalThis.entry.auth;',
  useSnackbar: 'export const useSnackbar = () => ({ showSnackbar: () => {} });',
  useThemeMode: "export const useThemeMode = () => ({ mode: 'light', toggleThemeMode: () => {} });",
  useJoinInvite: 'export default () => globalThis.entry.join;',
  joinActions: 'export default () => globalThis.entry.actions;',
  ParentShell: 'export const useChildren = () => ({ data: [] });',
  GradingLine: 'export default () => null;',
  api: `const call = (method) => (...args) => globalThis.entry.server(method, ...args);
export default { get: call('get'), post: call('post'), put: call('put'), patch: call('patch') };`,
  picture: "export default 'logo.png';",
  css: '',
};
const bundle = await build({
  stdin: {
    contents: `export { default as SchoolForm } from './src/pages/Register.jsx';
export { default as SchoolCode } from './src/areas/identity/SchoolCodePage.jsx';
export { default as SchoolSide } from './src/areas/identity/SchoolSidePage.jsx';
export { default as ParentForm } from './src/areas/identity/ParentFormPage.jsx';
export { default as ParentCode } from './src/areas/identity/ParentCodePage.jsx';
export { default as ParentSide } from './src/areas/identity/ParentSidePage.jsx';
export { default as NewPassword } from './src/areas/identity/NewPasswordPage.jsx';
export { default as Door } from './src/components/common/ProtectedRoute.jsx';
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
  define: { 'import.meta.env': '{}' },
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        b.onResolve({ filter: /^@mui\/icons-material\// }, (args) => ({ path: args.path, namespace: 'icon' }));
        b.onLoad({ filter: /.*/, namespace: 'icon' }, (args) => ({
          contents: `export default ${JSON.stringify(args.path.split('/').pop())};`,
        }));
        const names =
          /(^|\/)(useAuth|useSnackbar|useThemeMode|useJoinInvite|joinActions|ParentShell|GradingLine|api)$|\.(css|png)$/;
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
const { authService, ...pages } = page.exports;

// The server: each `${method} ${url}` answers with a body, or fails with an Error; `inTurn` answers once each, and nothing
// set is a 404. An address that ends in an id is asked for with the id left out.
const calls = [];
let answers = {};
const refused = (status, data) =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    code: 'ERR_BAD_REQUEST',
    isAxiosError: true,
    response: { status, data },
  });
const inTurn = (...list) => ({ inTurn: list });
const offline = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK', isAxiosError: true });
const SENT = { expires_in_minutes: 10, resend_after_seconds: 60 };
const INVITED = {
  active: true,
  token: 'invite-token',
  proof: 'Ab3_dE-fG7hIjKlMnOpQrS', // the email's own, matched by the server to the address it was sent to (Phase 1.66)
  organizationName: 'Oak Hill Academy',
  invitedEmail: 'ada@example.org',
  hasAccount: false,
};
const OAK = { id: 'o1', name: 'Oak Hill Academy', role: 'member' };
const NEW = { id: 'new-user', email: 'ada@example.org', modes: ['teacher'] };
const done = []; // sign-ins, opened sides, and what was asked of the join's two moves
globalThis.entry = {
  async server(method, url, body) {
    calls.push([method, url, body]);
    const queued = answers[`${method} ${url.replace(/\/[0-9a-f-]{36}$/, '/ID')}`];
    const answer = Array.isArray(queued?.inTurn) ? queued.inTurn.shift() : queued;
    if (answer === undefined) throw refused(404, { detail: 'Not Found' });
    if (answer instanceof Error) throw answer;
    return { data: answer };
  },
  actions: {
    join: async (token, user) => done.push(['join', token, user.id]),
    open: (user, organization, message) => done.push(['open', user.id, organization, message]),
  },
};
const storage = () => {
  const kept = new Map();
  return {
    kept,
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => kept.set(key, String(value)),
    removeItem: (key) => kept.delete(key),
  };
};
const online = new Set(); // whoever waits for the internet
globalThis.window = Object.assign(globalThis.window ?? {}, {
  addEventListener: (name, listen) => name === 'online' && online.add(listen),
  removeEventListener: (name, listen) => online.delete(listen),
  dispatchEvent: () => {},
  scrollTo: () => {},
  location: { search: '' },
});
globalThis.document ??= { title: '' };
mock.method(console, 'error', () => {}); // the services log their failures for the developer, as before

const settle = () => act(() => new Promise((resolve) => setImmediate(resolve)));
const focused = [];

/** The answers of a server that sends emails (`emails`) and makes the account, nothing kept, nobody signed in. */
function newVisit(t, { emails = true, invited = null, user = null } = {}) {
  t.mock.timers.reset();
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1_000 });
  globalThis.localStorage = storage();
  globalThis.sessionStorage = storage();
  for (const list of [calls, went, done, focused]) list.length = 0;
  answers = {
    'get /api/auth/options': emails ? { account_emails: true } : undefined,
    'post /api/auth/signup-code': emails ? SENT : undefined,
    'post /api/auth/register': { id: 'new-user' },
    'post /api/organization-invites/sign-up': { organization: OAK },
    'get /api/classes': [],
    'post /api/classes': { id: 'c1', name: '7B Maths' },
    'put /api/parent/settings/manual-learners/ID': { id: 'child' },
  };
  Object.assign(place, { pathname: '/register', search: invited ? '?next=/join-organisation' : '', state: null });
  globalThis.entry.join = invited ? { ...INVITED, ...invited } : { active: false, token: '', organizationName: '' };
  globalThis.entry.auth = {
    user,
    isAuthLoading: false,
    register: (payload) => authService.register(payload),
    login: async (email) => (done.push(['login', email]), { ...NEW, email }),
    renewSignIn: async (password) => {
      done.push(['renew', password]);
      if (password !== 'correct-horse') throw Object.assign(new Error('Refused'), { status: 401 });
    },
    enableMode: async (side) => done.push(['side', side]),
  };
}

async function open(t, name) {
  let view;
  await act(async () => {
    view = create(React.createElement(pages[name]), {
      createNodeMock: ({ type, props }) => ({
        focus: () => type !== 'h1' && focused.push(props.name ?? props.id), // a page's title takes the focus, too
        scrollIntoView() {},
      }),
    });
  });
  await settle(); // the server's answer to `options`
  t.after(() => act(() => view.unmount()));
  return view;
}

const find = (view, match) => view.root.findAll((node) => typeof node.type === 'string' && match(node));
const textOf = (node) => (typeof node === 'string' ? node : node.children.map(textOf).join(''));
const words = (view) => view.root.children.map(textOf).join('');
const heading = (view) => textOf(find(view, (node) => node.type === 'h1')[0]);
const FIELDS = ['OutlinedInput', 'input', 'select'];
const field = (view, name) =>
  find(view, ({ type, props }) => FIELDS.includes(type) && !props.hidden && [props.id, props.name].includes(name))[0];
const helpOf = (view, id) => find(view, (node) => node.type === 'FormHelperText' && node.props.id === `${id}-help`)[0];
const errors = (view) => find(view, (node) => node.type === 'Alert' && node.props.severity === 'error').map(textOf);
const byMst = (view, name) => find(view, (node) => node.props['data-mst'] === name)[0];
const type = (view, name, value) =>
  act(async () => field(view, name).props.onChange({ target: { name, value, checked: value === true } }));
const tick = (view) =>
  act(async () =>
    find(view, (node) => node.type === 'FormControlLabel')[0].props.control.props.onChange({
      target: { checked: true },
    })
  );
const submit = (view) =>
  act(async () =>
    find(view, (node) => node.type === 'form' || node.props.component === 'form')[0].props.onSubmit({
      preventDefault() {},
    })
  );
const asked = () => calls.map(([method, url]) => `${method} ${url.replace(/\/[0-9a-f-]{36}$/, '/ID')}`);
const sent = (address) => calls.filter(([, url]) => url === address).map(([, , body]) => body);
const kept = () => JSON.parse(globalThis.localStorage.getItem('mst.sign-up') ?? '{}');
const lastPage = () => went.at(-1)?.[0]?.pathname ?? went.at(-1)?.[0];

async function fillSchool(view, { className = '' } = {}) {
  await type(view, 'fullName', 'Ada Lovelace');
  await type(view, 'email', ' ada@example.org ');
  if (field(view, 'password')) await type(view, 'password', 'correct-horse');
  if (className) await type(view, 'className', className);
  await tick(view);
}
async function fillParent(view) {
  await type(view, 'given-name', 'Nadia');
  await type(view, 'email', 'nadia@example.org');
  await type(view, 'childName', 'Kai');
  await type(view, 'childYear', 'Year 4');
  await type(view, 'terms', true);
}
/** The code page after the form, as the router would open it. */
async function toCode(t, side) {
  const form = await open(t, `${side}Form`);
  await (side === 'School' ? fillSchool(form, { className: '7B Maths' }) : fillParent(form));
  await submit(form);
  return open(t, `${side}Code`);
}

test('the school’s form: an empty press says what each field needs, asks nothing, and never asks for a password', async (t) => {
  newVisit(t);
  const view = await open(t, 'SchoolForm');
  assert.deepEqual([heading(view), Boolean(field(view, 'password'))], ['Create your school account', false]);
  await submit(view);
  assert.deepEqual(asked(), ['get /api/auth/options']);
  assert.deepEqual(
    ['fullName', 'email', 'terms'].map((id) => textOf(helpOf(view, id))),
    ['Type your name.', 'Please enter a valid email address.', 'Tick the box to accept the terms.']
  );
});

test('the school’s code is asked for this side, and the kept answers never hold a password', async (t) => {
  newVisit(t);
  const view = await toCode(t, 'School');
  assert.deepEqual(sent('/api/auth/signup-code'), [{ email: 'ada@example.org', side: 'teacher' }]);
  assert.equal(lastPage(), '/register/school/code');
  assert.equal(heading(view), 'Check your email');
  await type(view, 'signup-code', '12 34 56\n');
  await type(view, 'password', 'correct-horse');
  assert.equal(field(view, 'signup-code').props.value, '123456');
  assert.equal(
    JSON.stringify([...globalThis.localStorage.kept, ...globalThis.sessionStorage.kept]).includes('horse'),
    false
  );
  assert.deepEqual([kept().name, kept().className], ['Ada Lovelace', '7B Maths']);
  await submit(view);
  assert.deepEqual(
    [sent('/api/auth/register')[0].emailCode, sent('/api/auth/register')[0].accountType, sent('/api/classes').at(-1)],
    ['123456', 'teacher', { name: '7B Maths' }]
  );
  assert.deepEqual([done, kept(), lastPage()], [[['login', 'ada@example.org']], {}, '/']);
});

test('a short code and a short password are said under their fields without a call', async (t) => {
  newVisit(t);
  const view = await toCode(t, 'School');
  await type(view, 'signup-code', '12345');
  await submit(view);
  assert.equal(textOf(helpOf(view, 'signup-code')), 'Enter the 6-digit code from your email');
  assert.equal(textOf(helpOf(view, 'password')), 'Password must be at least 8 characters.');
  assert.equal(asked().includes('post /api/auth/register'), false);
});

test('a wrong code says the tries left, and after Send again asks for the newest; the countdown is a minute', async (t) => {
  newVisit(t);
  const view = await toCode(t, 'School');
  const wrong = (left) => refused(400, { detail: "That code isn't right.", code: 'CODE_WRONG', tries_left: left });
  answers['post /api/auth/register'] = inTurn(wrong(4), wrong(3));
  await type(view, 'signup-code', '123456');
  await type(view, 'password', 'correct-horse');
  await submit(view);
  assert.equal(textOf(helpOf(view, 'signup-code')), "That code isn't right. You have 4\u00a0more\u00a0tries.");
  assert.deepEqual(
    [Boolean(byMst(view, 'send-code-again')), words(view).includes('Send again in 1:00')],
    [false, true]
  );
  await act(async () => t.mock.timers.tick(60_000));
  await act(async () => byMst(view, 'send-code-again').props.onClick());
  assert.equal(field(view, 'signup-code').props.value, '');
  assert.equal(textOf(helpOf(view, 'signup-code')), "New code sent. Check spam if it doesn't arrive.");
  await type(view, 'signup-code', '654321');
  await submit(view);
  assert.match(textOf(helpOf(view, 'signup-code')), /Use the newest code\. You have 3/);
  assert.equal(field(view, 'password').props.value, 'correct-horse', 'the password stays');
});

test('locked: only a new code helps, so the field and the button wait for it', async (t) => {
  newVisit(t);
  const view = await toCode(t, 'School');
  answers['post /api/auth/register'] = refused(429, { detail: 'Too many wrong tries.', code: 'CODE_LOCKED' });
  await type(view, 'signup-code', '123456');
  await type(view, 'password', 'correct-horse');
  await submit(view);
  const shut = () => [field(view, 'signup-code').props.disabled, byMst(view, 'create-with-code').props.disabled];
  assert.deepEqual(
    [textOf(helpOf(view, 'signup-code')), ...shut()],
    ['Too many wrong tries. Send a new code.', true, true]
  );
  await act(async () => t.mock.timers.tick(60_000));
  await act(async () => byMst(view, 'send-code-again').props.onClick());
  assert.deepEqual(shut(), [false, false]);
});

test('a refused code keeps the form: too many, the network and a failure on top, an odd address under Email', async (t) => {
  newVisit(t);
  const view = await open(t, 'SchoolForm');
  await fillSchool(view);
  answers['post /api/auth/signup-code'] = inTurn(
    refused(429, { detail: 'Too many codes.', code: 'TOO_MANY_CODES', retry_after_seconds: 1800 }),
    refused(429, { error: 'Rate limit exceeded: 600 per 1 hour' }),
    refused(500, { detail: 'Internal Server Error' }),
    refused(400, { detail: "We can't email this address.", code: 'EMAIL_NOT_SUPPORTED' }),
    refused(429, { detail: 'Too many codes.', code: 'TOO_MANY_CODES', retry_after_seconds: 42 })
  );
  for (const said of ['Too many codes. Try again in 30\u00a0minutes.', NETWORK, "Couldn't send the code. Try again."]) {
    await submit(view);
    assert.deepEqual([errors(view), went.length], [[said], 0]);
  }
  await submit(view);
  assert.deepEqual([errors(view), textOf(helpOf(view, 'email')), went.length], [[], NOT_SUPPORTED, 0]);
  await submit(view); // the minute isn't over: the last code still works, so the page goes on with it
  assert.equal(lastPage(), '/register/school/code');
  assert.match(words(await open(t, 'SchoolCode')), /Send again in 0:42/);
});

test('while the server sends no emails, the password alone makes the account; if it does after all, back to the form', async (t) => {
  newVisit(t, { emails: false });
  const view = await toCode(t, 'School');
  assert.deepEqual([heading(view), Boolean(field(view, 'signup-code'))], ['Make a password', false]);
  await type(view, 'password', 'correct-horse');
  answers['post /api/auth/register'] = inTurn(refused(400, { detail: 'Reload.', code: 'CODE_REQUIRED' }), {
    id: 'new-user',
  });
  await submit(view);
  assert.equal(lastPage(), '/register/school');
  assert.equal('emailCode' in sent('/api/auth/register')[0], false);
});

test('the address has an account: the way to sign in, and a lost answer signs in instead of failing', async (t) => {
  newVisit(t);
  const view = await toCode(t, 'School');
  answers['post /api/auth/register'] = inTurn(
    refused(400, { detail: 'An account with this email already exists.', code: 'ACCOUNT_EXISTS' }),
    offline()
  );
  await type(view, 'signup-code', '123456');
  await type(view, 'password', 'correct-horse');
  await submit(view);
  assert.deepEqual(
    [errors(view), byMst(view, 'create-with-code').props.disabled],
    [['An account with this email already exists.'], true]
  );
  const second = await open(t, 'SchoolCode');
  await type(second, 'signup-code', '123456');
  await type(second, 'password', 'correct-horse');
  await submit(second);
  assert.deepEqual([done.at(-1), lastPage()], [['login', 'ada@example.org'], '/']);
});

test('from the email’s link the invited address is filled in and joins with no code; the words follow the typing', async (t) => {
  newVisit(t, { invited: {} });
  const view = await open(t, 'SchoolForm');
  const button = () => textOf(byMst(view, 'sign-up-next'));
  assert.deepEqual(
    [heading(view), field(view, 'email').props.value, button()],
    ['Join Oak Hill Academy', 'ada@example.org', 'Create account and join']
  );
  await type(view, 'email', 'ada.l@example.org');
  assert.equal(button(), 'Continue');
  await fillSchool(view);
  await submit(view);
  const [body] = sent('/api/organization-invites/sign-up');
  assert.deepEqual(
    [body.fullName, body.email, body.token, 'emailCode' in body],
    ['Ada Lovelace', 'ada@example.org', 'invite-token', false]
  );
  assert.deepEqual(done, [
    ['login', 'ada@example.org'],
    ['open', 'new-user', OAK, "You've joined Oak Hill Academy."],
  ]);
});

test('the proof isn’t confirmed: a code for that address, the password is not asked twice, then the school is joined', async (t) => {
  newVisit(t, { invited: {} });
  const form = await open(t, 'SchoolForm');
  answers['post /api/organization-invites/sign-up'] = refused(403, {
    detail: 'Not proven.',
    code: 'INVITE_NOT_PROVEN',
  });
  await fillSchool(form);
  await submit(form);
  assert.equal(lastPage(), '/register/school/code');
  const view = await open(t, 'SchoolCode');
  assert.equal(Boolean(field(view, 'password')), false);
  await type(view, 'signup-code', '123456');
  await submit(view);
  assert.equal(sent('/api/auth/register')[0].password, 'correct-horse');
  assert.deepEqual(done.at(-1), ['join', 'invite-token', 'new-user']);
});

test('an invited address with an account: Sign in instead, and an address typed before the invitation isn’t kept', async (t) => {
  newVisit(t, { invited: { hasAccount: true } });
  globalThis.localStorage.setItem('mst.sign-up', JSON.stringify({ email: 'before@example.org', at: Date.now() }));
  const view = await open(t, 'SchoolForm');
  assert.deepEqual([field(view, 'email').props.value, textOf(byMst(view, 'sign-up-next'))], ['', 'Continue']);
  newVisit(t, { invited: {} });
  const known = await open(t, 'SchoolForm');
  answers['post /api/organization-invites/sign-up'] = refused(400, { detail: 'Exists.', code: 'ACCOUNT_EXISTS' });
  await fillSchool(known);
  await submit(known);
  const [alert] = find(known, (node) => node.type === 'Alert');
  assert.deepEqual(
    [textOf(alert), alert.props.action.props.children, alert.props.action.props.to],
    ['You already have an account.', 'Sign in instead', '/login/school?next=%2Fjoin-organisation&chosen=1']
  );
});

test('the parents’ form: everything on one page, the missing in plain words, and the first one gets the cursor', async (t) => {
  newVisit(t);
  const view = await open(t, 'ParentForm');
  await submit(view);
  for (const said of [
    'Type your first name.',
    'Type your email, like name@example.com.',
    'Type your child’s first name.',
    'Choose a school year.',
    'Tick the box to go on.',
  ])
    assert.ok(words(view).includes(said), said);
  assert.deepEqual(focused, ['given-name']);
  await fillParent(view);
  await submit(view);
  assert.deepEqual(sent('/api/auth/signup-code'), [{ email: 'nadia@example.org', side: 'parent' }]);
  assert.equal(lastPage(), '/register/parent/code');
});

test('a parent’s account comes with the child, always under one id; "Add your child" opens when that fails', async (t) => {
  newVisit(t);
  const view = await toCode(t, 'Parent');
  answers['put /api/parent/settings/manual-learners/ID'] = offline();
  await type(view, 'code', '123456');
  await type(view, 'new-password', 'correct-horse');
  await submit(view);
  assert.equal(sent('/api/auth/register')[0].accountType, 'parent');
  assert.equal(lastPage(), '/family/add-child');
  const { childId, childName, year } = kept();
  assert.deepEqual([childName, year], ['Kai', 'Year 4']);
  // The next try, from the kept answers, asks for the same child again.
  newVisit(t, { user: { id: 'u1', fullName: 'Ada Lovelace', modes: ['teacher'] } });
  globalThis.localStorage.setItem('mst.sign-up', JSON.stringify({ childId, childName, year, at: Date.now() }));
  const again = await open(t, 'ParentSide');
  await submit(again);
  assert.ok(calls.at(-1)[1].endsWith(childId));
  assert.deepEqual([kept(), lastPage()], [{}, `/family/children/${childId}`]);
});

test('a parent without internet reads so, and the page tries again by itself when it’s back', async (t) => {
  newVisit(t);
  let back = false;
  globalThis.entry.auth.login = async (email) => {
    if (!back) throw offline();
    return { ...NEW, email, modes: ['parent'] };
  };
  const view = await toCode(t, 'Parent');
  answers['post /api/auth/register'] = inTurn(offline(), { id: 'new-user' });
  await type(view, 'code', '123456');
  await type(view, 'new-password', 'correct-horse');
  await submit(view);
  assert.match(words(view), /No internet just now/);
  assert.equal(online.size, 1);
  back = true;
  await act(async () => [...online][0]());
  await settle();
  assert.match(lastPage(), /^\/family\/children\//);
});

test('a parent’s new password: typed once, saved, and then the sign-in; a used link offers a new one', async (t) => {
  newVisit(t);
  const at = globalThis.window.location;
  t.after(() => Object.assign(globalThis.window, { location: at }));
  Object.assign(globalThis.window, {
    location: { hash: '#a-token', pathname: '/reset-password/parent', search: '' },
    history: { replaceState: (...to) => done.push(['address', to[2]]) },
  });
  const view = await open(t, 'NewPassword');
  assert.deepEqual(done, [['address', '/reset-password/parent']], 'the token leaves the address');
  await type(view, 'password', 'short');
  await submit(view);
  assert.match(words(view), /Use at least 8 letters or numbers/);
  assert.deepEqual(sent('/api/auth/reset-password'), []);
  await type(view, 'password', 'correct-horse');
  answers['post /api/auth/reset-password'] = inTurn(offline(), '');
  await submit(view);
  assert.match(words(view), /We’ll try again when it’s back/);
  calls.length = 0;
  await act(async () => [...online][0]());
  await settle();
  assert.deepEqual(sent('/api/auth/reset-password'), [{ token: 'a-token', new_password: 'correct-horse' }]);
  assert.equal(heading(view), 'Your new password is saved');
  assert.equal(byMst(view, 'go-to-sign-in').props.to, '/login');
  answers['post /api/auth/reset-password'] = refused(410, { detail: 'RESET_LINK_INVALID' });
  const late = await open(t, 'NewPassword');
  await type(late, 'password', 'correct-horse');
  await submit(late);
  assert.equal(heading(late), 'This link doesn’t work any more');
  assert.equal(byMst(late, 'send-new-link').props.to, '/login?forgot=1');
});

test('the other side opens only with "Start": missing answers and the way back open nothing', async (t) => {
  newVisit(t, { user: { id: 'u1', fullName: 'Ada Lovelace', modes: ['teacher'] } });
  const view = await open(t, 'ParentSide');
  await submit(view);
  assert.deepEqual([done, asked().length], [[], 1 - 1]);
  assert.ok(words(view).includes('Choose a school year.'));
  assert.equal(byMst(view, 'back-to-school').props.to, '/');
  await type(view, 'childName', 'Kai');
  await type(view, 'childYear', 'Year 4');
  await submit(view);
  assert.deepEqual(done, [['side', 'parent']]);
  assert.match(lastPage(), /^\/family\/children\//);
});

test('the school side with an old sign-in asks for the password first; a wrong one opens nothing (QA R2-1)', async (t) => {
  newVisit(t, { user: { id: 'u1', email: 'nadia@example.org', fullName: 'Nadia', modes: ['parent'] } });
  const made = Buffer.from(JSON.stringify({ iat: 1 - 171 * 60 })).toString('base64url');
  globalThis.localStorage.setItem('authToken', `x.${made}.y`);
  answers['patch /api/auth/me'] = {};
  const view = await open(t, 'SchoolSide');
  await submit(view);
  assert.equal(textOf(helpOf(view, 'password')), 'Type your password.');
  await type(view, 'password', 'wrong-horse');
  await submit(view);
  assert.deepEqual([done, went], [[['renew', 'wrong-horse']], []]);
  assert.equal(errors(view).length, 1);
  await type(view, 'password', 'correct-horse');
  await type(view, 'fullName', 'Nadia Khan');
  await type(view, 'className', '7B Maths');
  await submit(view);
  assert.deepEqual(done.slice(1), [
    ['renew', 'correct-horse'],
    ['side', 'teacher'],
  ]);
  assert.deepEqual(
    [sent('/api/auth/me'), sent('/api/classes').at(-1)],
    [[{ fullName: 'Nadia Khan' }], { name: '7B Maths' }]
  );
  assert.equal(lastPage(), '/');
});

test('a young sign-in isn’t asked for a password, and an invitation goes back to the school’s page to join', async (t) => {
  newVisit(t, { user: { id: 'u1', email: 'nadia@example.org', fullName: 'Nadia', modes: ['parent'] } });
  place.state = { from: { pathname: '/join-organisation', search: '' }, signedIn: true };
  const view = await open(t, 'SchoolSide');
  assert.deepEqual([Boolean(field(view, 'password')), Boolean(field(view, 'className'))], [false, false]);
  await submit(view);
  assert.deepEqual(done, [['side', 'teacher']]);
  assert.deepEqual(went.at(-1), ['/join-organisation', { replace: true, state: { joinNow: true } }]);
});

test('an address that never was asks no parent to set up the school side (QA, 12:37)', async (t) => {
  newVisit(t, { user: { id: 'u1', fullName: 'Nadia', modes: ['parent'] } });
  globalThis.entry.auth.isAuthenticated = true;
  const leadsTo = async (pathname) => {
    Object.assign(place, { pathname, search: '' });
    let view;
    await act(async () => {
      view = create(React.createElement(pages.Door, { requiredRole: 'teacher' }, 'a school page'));
    });
    return view.toJSON() === 'a school page' ? 'the page' : view.root.findByType('Navigate').props.to;
  };
  assert.equal(await leadsTo('/nonsense'), '/family/not-found');
  assert.equal(await leadsTo('/classes'), '/switch/school'); // a real school page still asks
  globalThis.entry.auth.user.modes = ['teacher'];
  assert.equal(await leadsTo('/nonsense'), 'the page'); // the school's own "not found", as before
});
