// The one sign-in for parents and teachers, and "Are you a parent or a teacher?" after "Sign up" (Phase 1.71's follow-up, C1;
// Source of Truth F1.1 to F1.8): every address of the way in with the real router, as people walk it. A phone's own
// filling-in counts, what's wrong is said at its field, and a side that a link named goes with the step, so whoever goes
// back has left it behind. The rules alone: sides.test.mjs.
// Area: identity
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// The pages are the app's own code. MUI and the pictures are plain elements; stand-ins take the sign-in, the invitation,
// the API client and the CSS.
const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
const router = require('react-router-dom');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mui = ['Alert', 'Box', 'Button', 'Checkbox', 'CircularProgress', 'Dialog', 'FormControl', 'FormControlLabel'];
mui.push('FormHelperText', 'FormLabel', 'IconButton', 'InputAdornment', 'Link', 'OutlinedInput', 'Paper', 'Stack');
mui.push('Tooltip', 'Typography');
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  'react-router-dom': router,
  '@tanstack/react-query': require('@tanstack/react-query'),
  '@mui/material': { ...Object.fromEntries(mui.map((name) => [name, name])), useMediaQuery: () => screen.wide },
};
const screen = { wide: false }; // a phone; true is a computer
const standIns = {
  useAuth: 'export const useAuth = () => globalThis.way.auth;',
  useSnackbar: 'export const useSnackbar = () => ({ showSnackbar: () => {} });',
  useThemeMode: "export const useThemeMode = () => ({ mode: 'light', toggleThemeMode: () => {} });",
  useJoinInvite: 'export default () => globalThis.way.join;',
  joinActions: 'export default () => ({});',
  ParentShell: 'export const useChildren = () => ({ data: [] });',
  GradingLine: "export default () => 'How marking works';",
  BothSides: "export default () => 'At home. At school.';",
  api: `const call = (method) => (...args) => globalThis.way.server(method, ...args);
export default { get: call('get'), post: call('post'), put: call('put'), patch: call('patch') };`,
  picture: "export default 'logo.png';",
  css: '',
};
const bundle = await build({
  stdin: {
    contents: "export { entryRoutes } from './src/areas/identity/EntryRoutes.jsx';",
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  logLevel: 'error',
  external: Object.keys(packages),
  define: { 'import.meta.env': '{}', 'import.meta.url': '"https://app.example.org/assets/index.js"' },
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        b.onResolve({ filter: /^@mui\/icons-material\// }, (args) => ({ path: args.path, namespace: 'icon' }));
        b.onLoad({ filter: /.*/, namespace: 'icon' }, (args) => ({
          contents: `export default ${JSON.stringify(args.path.split('/').pop())};`,
        }));
        const names =
          /(^|\/)(useAuth|useSnackbar|useThemeMode|useJoinInvite|joinActions|ParentShell|GradingLine|BothSides|api)$|\.(css|png)$/;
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
const { entryRoutes } = loaded.exports;

const refused = (status, extra = {}) => Object.assign(new Error('Refused'), { status, ...extra });
const offline = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK', isAxiosError: true });
const JOIN = '/join-organisation';
const WIZARD = '/assessments/new';
const CHAT = '/family/children/c1/notebook?chat=k9';
const teacher = { id: 't1', role: 'teacher', modes: ['teacher'] };
const parent = { id: 'p1', role: 'parent', modes: ['parent'] };
const both = { id: 'b1', role: 'teacher', modes: ['teacher', 'parent'], lastSide: 'parent' };

const storage = () => {
  const kept = new Map();
  return {
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => kept.set(key, String(value)),
    removeItem: (key) => kept.delete(key),
  };
};
const online = new Set(); // whoever waits for the internet
const listens = { addEventListener: (name, l) => name === 'online' && online.add(l) };
globalThis.window = Object.assign(globalThis.window ?? {}, listens, {
  removeEventListener: (name, l) => online.delete(l),
  dispatchEvent: () => {},
  scrollTo: () => {},
  matchMedia: () => ({ matches: screen.wide }), // a computer has a mouse
  location: { pathname: '/', search: '', hash: '', origin: 'https://app.example.org' },
});
globalThis.document ??= { title: '' };
globalThis.document.getElementById ??= () => null;
mock.method(console, 'error', () => {});
mock.method(console, 'warn', () => {});

const settle = () => act(() => new Promise((resolve) => setImmediate(resolve)));
const calls = []; // every call to the server, but the sign-ins
const signIns = [];
const focused = []; // the fields that got the cursor
const filled = {}; // what a browser wrote into a field without a word to the page
let here = null; // the router's location and its navigate()

const Here = () => {
  here = { at: router.useLocation(), go: router.useNavigate() };
  return null;
};
const address = () => here.at.pathname + here.at.search;

/** Opens an address on a device that nobody used before; `user` is signed in already, `account` signs in. */
async function open(t, entry, { user = null, account = teacher, emails = true, refusals = [], ...set } = {}) {
  for (const list of [calls, signIns, focused]) list.length = 0;
  for (const name of Object.keys(filled)) delete filled[name];
  online.clear();
  screen.wide = set.wide ?? false;
  globalThis.localStorage = storage();
  globalThis.sessionStorage = storage();
  for (const [key, value] of Object.entries(set.kept ?? {})) globalThis.localStorage.setItem(key, value);
  if (set.voucher) globalThis.sessionStorage.setItem('mst-voucher', set.voucher);
  globalThis.way = {
    join: set.join ?? { active: false, token: '', organizationName: '' },
    auth: {
      user,
      isAuthLoading: false,
      isAuthenticated: Boolean(user),
      async login(email, password) {
        signIns.push([email, password]);
        await set.answer;
        const refusal = refusals.shift();
        if (refusal) throw refusal;
        return Object.assign(globalThis.way.auth, { user: { ...account, email }, isAuthenticated: true }).user;
      },
    },
    async server(method, url, body) {
      calls.push([method, url, body]);
      if (url === '/api/auth/options' && emails) return { data: { account_emails: true } };
      if (url === '/api/auth/forgot-password' && emails) return { data: {} };
      throw Object.assign(new Error('Not Found'), { code: 'ERR_BAD_REQUEST', response: { status: 404, data: {} } });
    },
  };
  const nodes = ({ props }) => ({
    focus: () => props.name && focused.push(props.name),
    scrollIntoView() {},
    value: props.value ?? '',
    get elements() {
      const fields = find(view, (node) => node.type === 'input');
      const field = ({ props: { name, value } }) => ({ value: filled[name] ?? value, focus: () => focused.push(name) });
      return Object.fromEntries(fields.map((node) => [node.props.name, field(node)]));
    },
  });
  let view;
  await act(async () => {
    view = create(
      React.createElement(
        router.MemoryRouter,
        { initialEntries: [entry] },
        React.createElement(Here),
        React.createElement(
          React.Suspense,
          { fallback: null },
          React.createElement(
            router.Routes,
            null,
            entryRoutes,
            React.createElement(router.Route, { path: '*', element: 'the app' })
          )
        )
      ),
      { createNodeMock: nodes }
    );
  });
  for (let n = 0; n < 3; n += 1) await settle(); // the doors, a page's code, and the server's answer to `options`
  t.after(() => act(() => view.unmount()));
  return view;
}

const find = (view, match) => view.root.findAll((node) => typeof node.type === 'string' && match(node));
const textOf = (node) => (typeof node === 'string' ? node : node.children.map(textOf).join(''));
const words = (view) => view.root.children.map(textOf).join('');
const heading = (view) => textOf(find(view, (node) => node.type === 'h1')[0]);
const input = (view, name) => find(view, (node) => node.type === 'input' && node.props.name === name)[0];
const byMst = (view, name) => find(view, (node) => node.props['data-mst'] === name)[0];
const frame = (view) => find(view, (node) => node.props.className === 'mst-auth')[0];
/** The left half's picture: 'marking', 'cards', 'both' while one turns into the other, or undefined on a phone. */
const beside = (view) => find(view, (node) => node.type === 'aside')[0]?.props['data-shows'];
/** The red words at a field, '' for none. */
const wrongAt = (view, name) => {
  const [box] = find(view, (node) => node.props.className === 'pa-field').filter((node) =>
    node.findAll(({ type, props }) => type === 'input' && props.name === name).at(0)
  );
  return box.findAll(({ type, props }) => type === 'span' && props.className === 'pa-wrong').map(textOf)[0] ?? '';
};
const messages = (view) => find(view, (node) => node.props.className === 'pa-alert').map(textOf);

const type = (view, name, value) =>
  act(async () => input(view, name).props.onChange({ target: { value, checked: value } }));
const press = async (view, name) => {
  const { onClick, to } = byMst(view, name).props; // MUI's Link is a plain element here: `to` is where it leads
  const click = { button: 0, defaultPrevented: false, preventDefault() {}, stopPropagation() {} };
  await act(async () => (onClick ? onClick(click) : here.go(to)));
  for (let n = 0; n < 3; n += 1) await settle();
};
async function submit(view, form = 0) {
  await act(async () => {
    find(view, (node) => node.type === 'form')[form].props.onSubmit({ preventDefault() {} }); // not waited for
  });
  await settle();
}
async function signIn(view) {
  await type(view, 'username', ' ada@example.org ');
  await type(view, 'password', 'correct-horse');
  await submit(view);
}
const back = async () => {
  await act(async () => here.go(-1));
  await settle();
};

test('one sign-in for everybody, on a device that nobody used: nothing is asked in front of it', async (t) => {
  const view = await open(t, '/login');
  assert.deepEqual([address(), heading(view), frame(view).props['data-for']], ['/login', 'Sign in', 'all']);
  assert.match(words(view), /Homework help for parents\.Marking for teachers\./);
  const inputs = find(view, (node) => node.type === 'input').map(({ props }) => [props.name, props.autoComplete]);
  assert.deepEqual(inputs, [
    ['username', 'username'],
    ['password', 'current-password'],
    ['remember', undefined],
  ]);
  assert.deepEqual([byMst(view, 'sign-in'), byMst(view, 'sign-up')].map(textOf), ['Sign in', 'Sign up']);
  assert.match(words(view), /Remember my emailForgot your password\?Sign inNew here\?Sign up/);
  assert.doesNotMatch(words(view), /I’m a parent|Who are you|How marking works/);
  assert.equal(document.title, 'Sign in · MySmartTeach');
  assert.deepEqual(focused, [], 'on a phone the keyboard doesn’t cover the page');
});

test('only a computer loads the pictures beside it, and the cursor waits in the first empty field', async (t) => {
  const phone = await open(t, '/login');
  assert.deepEqual([beside(phone), /How marking works|At school/.test(words(phone))], [undefined, false]);
  const view = await open(t, '/login', { wide: true });
  assert.equal(beside(view), 'marking');
  assert.match(words(view), /How marking worksAt home\. At school\./, 'the cards lie ready behind it');
  assert.deepEqual(focused, ['username']);
  await open(t, '/login', { wide: true, kept: { rememberedEmail: 'ada@example.org' } });
  assert.deepEqual(focused, ['password']);
});

test('nothing typed: each empty field says what it needs, the first one gets the cursor, and nobody is asked', async (t) => {
  const view = await open(t, '/login');
  await submit(view);
  assert.deepEqual(
    ['username', 'password'].map((name) => wrongAt(view, name)),
    ['Type your email, like name@example.com.', 'Type your password.']
  );
  assert.deepEqual([focused, signIns], [['username'], []]);
  await type(view, 'username', 'ada@example.org');
  assert.deepEqual([wrongAt(view, 'username'), wrongAt(view, 'password')], ['', 'Type your password.']);
});

test('a browser fills the fields in without telling the page: what stands in them signs in', async (t) => {
  const view = await open(t, '/login');
  Object.assign(filled, { username: 'ada@example.org ', password: 'correct-horse' });
  await submit(view);
  assert.deepEqual([signIns, address()], [[['ada@example.org', 'correct-horse']], '/']);
});

test('a wrong email or password is said at the password; both stay, and typing takes the words away', async (t) => {
  const view = await open(t, '/login', { refusals: [refused(401), refused(401)] });
  await signIn(view);
  const said = 'That email or password isn’t right. Try again, or press “Forgot your password?”';
  assert.deepEqual([wrongAt(view, 'username'), wrongAt(view, 'password'), messages(view)], ['', said, []]);
  assert.deepEqual([input(view, 'password').props['aria-invalid'], focused.at(-1)], [true, 'password']);
  assert.deepEqual(
    ['username', 'password'].map((name) => input(view, name).props.value),
    [' ada@example.org ', 'correct-horse']
  );
  await type(view, 'username', 'eve@example.org');
  assert.equal(wrongAt(view, 'password'), '');
  await submit(view);
  assert.equal(wrongAt(view, 'password'), said);
  await type(view, 'password', 'battery-staple');
  await submit(view);
  assert.deepEqual([signIns.at(-1), address()], [['eve@example.org', 'battery-staple'], '/']);
});

test('while it signs in, the button says so and can’t be pressed twice, and the fields stay as they are', async (t) => {
  let answer;
  const view = await open(t, '/login', { answer: new Promise((resolve) => (answer = resolve)) });
  await signIn(view);
  await submit(view);
  const { props } = byMst(view, 'sign-in');
  assert.deepEqual([textOf(byMst(view, 'sign-in')), props['aria-disabled'], signIns.length], ['Signing in…', true, 1]);
  assert.deepEqual(
    [input(view, 'username').props.disabled, input(view, 'password').props.disabled],
    [undefined, undefined]
  );
  await act(async () => answer());
  await settle();
  assert.equal(address(), '/');
});

test('too many tries and no internet stand over the fields; when it’s back the page tries again by itself', async (t) => {
  const view = await open(t, '/login', { refusals: [refused(429, { retryAfterSeconds: 700 }), offline()] });
  await signIn(view);
  assert.deepEqual([messages(view), wrongAt(view, 'password')], [['Too many tries. Try again in 12 minutes.'], '']);
  const [form] = find(view, (node) => node.type === 'form');
  assert.equal(form.children[0].findByProps({ className: 'pa-alert' }).props.role, 'alert', 'over the first field');
  await submit(view);
  assert.deepEqual(messages(view), ['No internet just now. We’ll try again when it’s back.']);
  await act(async () => [...online].at(-1)());
  await settle();
  assert.deepEqual([signIns.length, address()], [3, '/']);
});

test('a sign-in that ran out says why: on a family page, while setting up an assessment, and nothing for an invitation', async (t) => {
  const signedOut = 'You were signed out. Sign in to go on.';
  const wizard = 'Your sign-in ran out. Sign in again to carry on where you left off.';
  assert.deepEqual(messages(await open(t, `/login?next=${encodeURIComponent(CHAT)}`)), [signedOut]);
  assert.deepEqual(messages(await open(t, `/login?next=${encodeURIComponent(WIZARD)}`)), [wizard]);
  const guard = { pathname: '/login', state: { from: { pathname: WIZARD } } };
  assert.deepEqual(messages(await open(t, guard)), [wizard]);
  for (const entry of ['/login', `/login?next=${JOIN}`, '/login?next=//evil.example'])
    assert.deepEqual(messages(await open(t, entry)), [], entry);
});

test('it leads back to the page that ran out, a guard’s page too; a voucher leads to the plans', async (t) => {
  for (const [entry, account, to, set] of [
    [`/login?next=${encodeURIComponent(CHAT)}`, parent, CHAT],
    [{ pathname: '/login', state: { from: { pathname: '/classes/7' } } }, teacher, '/classes/7'],
    [`/login?next=${JOIN}`, teacher, JOIN],
    ['/login', teacher, '/plans', { voucher: 'SPRING' }],
    ['/login', parent, '/family'],
    ['/login', both, '/family'],
  ]) {
    await signIn(await open(t, entry, { account, ...set }));
    assert.equal(address(), to, JSON.stringify(entry));
  }
});

test('the doors: /login/parent and /login/school lead to /login with everything they carried (F1.8)', async (t) => {
  for (const [entry, at, side] of [
    ['/login/parent', '/login', ''],
    ['/login/school', '/login', ''],
    ['/login/parent?chosen=1', '/login', 'parent'],
    ['/login/school?chosen=1', '/login', 'teacher'],
    ['/login/parent?forgot=1', '/login?forgot=1', ''],
    [`/login/school?next=${JOIN}&chosen=1`, '/login?next=%2Fjoin-organisation', 'teacher'],
    [`/login/parent?chosen=1&next=${encodeURIComponent(CHAT)}`, `/login?next=${encodeURIComponent(CHAT)}`, 'parent'],
  ]) {
    const view = await open(t, entry);
    assert.deepEqual([address(), here.at.state.side, heading(view)], [at, side, 'Sign in'], entry);
  }
  const from = { pathname: '/family/settings', search: '' };
  await signIn(await open(t, { pathname: '/login/parent', state: { from } }, { account: parent }));
  assert.equal(address(), '/family/settings', 'the page that a guard sent from goes along');
});

test('a side that an email named opens after signing in, or its short form; without it the account’s own side', async (t) => {
  for (const [entry, account, to] of [
    ['/login/school?chosen=1', both, '/'],
    ['/login/parent?chosen=1', both, '/family'],
    ['/login/school', both, '/family'], // a bookmark names no side: the one used last
    ['/login/parent?chosen=1', teacher, '/switch/parent'],
    ['/login/school?chosen=1', parent, '/switch/school'],
    ['/login/parent', teacher, '/'],
  ]) {
    await signIn(await open(t, entry, { account }));
    assert.equal(here.at.pathname, to, entry);
  }
});

test('the side goes with the step: whoever came as a parent, went back and signs in, lands in the classes', async (t) => {
  const view = await open(t, '/login', { account: teacher });
  await act(async () => here.go('/register/parent'));
  for (let n = 0; n < 3; n += 1) await settle();
  await press(view, 'have-account');
  assert.deepEqual([address(), here.at.state.side], ['/login', 'parent']);
  await back();
  assert.equal(address(), '/register/parent');
  await back();
  assert.equal(address(), '/login');
  await signIn(view);
  assert.equal(address(), '/');
});

test('somebody who is signed in already lands in their app, whichever way in they open', async (t) => {
  for (const [entry, user, to] of [
    ['/login', teacher, '/'],
    ['/login', parent, '/family'],
    ['/register', teacher, '/'],
    ['/register', parent, '/family'],
    ['/register/school', parent, '/family'],
    ['/register/parent', teacher, '/'],
    ['/parents', both, '/family'],
    ['/login/school', both, '/family'],
    ['/login/school?chosen=1', both, '/'],
    [`/login?next=${JOIN}`, teacher, JOIN],
  ]) {
    const view = await open(t, entry, { user });
    assert.deepEqual([address(), words(view)], [to, 'the app'], entry);
  }
});

const QUESTION = 'Are you a parent or a teacher?';

test('"Sign up" asks, in the same card: two answers, and one press opens each form', async (t) => {
  const view = await open(t, '/login');
  await press(view, 'sign-up');
  assert.deepEqual([address(), heading(view), frame(view).props['data-for']], ['/register', QUESTION, 'all']);
  assert.equal(
    words(view),
    `${QUESTION}I’m a parentOr anyone who helps a child at homeI’m a teacherOr anyone who works in a school` +
      'Already have an account? Sign inDark' // the last is the switch in the corner
  );
  await press(view, 'i-am-a-parent');
  assert.deepEqual([address(), heading(view)], ['/register/parent', 'Get started']);
  await back();
  await press(view, 'i-am-a-teacher');
  assert.deepEqual([address(), heading(view)], ['/register/school', 'Create your school account']);
  await back();
  await press(view, 'have-account');
  assert.deepEqual([address(), heading(view)], ['/login', 'Sign in']);
});

test('one frame stays while its pages change, and only the question has the two cards beside it', async (t) => {
  const view = await open(t, '/login', { wide: true });
  const [stays, card] = [frame(view), find(view, (node) => /mst-auth-card$/.test(node.props.className))[0]];
  const same = () => frame(view) === stays && card.parent.parent.parent.parent === stays;
  const seen = [beside(view)];
  for (const name of ['sign-up', 'have-account', 'sign-up', 'i-am-a-teacher']) {
    await press(view, name);
    seen.push(beside(view));
    assert.ok(same(), name);
  }
  assert.deepEqual(seen, ['marking', 'cards', 'marking', 'cards', 'marking']);
  await back();
  assert.deepEqual([beside(view), same()], ['cards', true]);
  await press(view, 'i-am-a-parent');
  assert.equal(frame(view), undefined, 'the parents’ form is a page of their own side');
  await back();
  assert.equal(beside(view), 'cards', 'and the question stands there again');
});

test('the new-password page stands in the same frame', async (t) => {
  const view = await open(t, '/reset-password', { wide: true });
  assert.deepEqual([frame(view).props['data-for'], beside(view)], ['all', 'marking']);
  assert.equal(heading(view), "This link doesn't work");
});

test('it asks on every device, whoever used it last, and takes along what the address carried', async (t) => {
  for (const kept of [{}, { 'mst.side': 'teacher' }, { 'mst.side': 'parent' }])
    assert.equal(heading(await open(t, '/register', { kept })), QUESTION, JSON.stringify(kept));
  const next = `?next=${encodeURIComponent(CHAT)}`;
  const view = await open(t, `/register${next}`, { kept: { 'mst.side': 'teacher' } });
  assert.deepEqual(
    ['i-am-a-parent', 'i-am-a-teacher', 'have-account'].map((name) => byMst(view, name).props.href),
    [`/register/parent${next}`, `/register/school${next}`, `/login${next}`]
  );
});

test('it doesn’t ask when an invitation or a voucher has answered, or at a form’s own address', async (t) => {
  const view = await open(t, `/login?next=${JOIN}`);
  await press(view, 'sign-up');
  assert.deepEqual([address(), heading(view)], [`/register/school?next=${JOIN}`, 'Create your school account']);
  await back();
  assert.equal(address(), `/login?next=${JOIN}`, 'one step back, not a loop');
  const voucher = await open(t, '/register', { voucher: 'SPRING', kept: { 'mst.side': 'parent' } });
  assert.deepEqual([address(), heading(voucher)], ['/register/school', 'Create your school account']);
  assert.equal(heading(await open(t, '/register/parent', { kept: { 'mst.side': 'teacher' } })), 'Get started');
  assert.equal(heading(await open(t, '/register/school')), 'Create your school account');
  assert.equal(heading(await open(t, '/parents')), 'Help your child with homework');
});

test('a teacher who pressed "I’m a parent", went back and signs in lands in the classes', async (t) => {
  const view = await open(t, '/login', { account: teacher });
  await press(view, 'sign-up');
  await press(view, 'i-am-a-parent');
  await back();
  await back();
  assert.equal(address(), '/login');
  await signIn(view);
  assert.equal(address(), '/');
  // The same with the buttons of the pages.
  const again = await open(t, '/register', { account: teacher });
  for (const name of ['i-am-a-parent', 'back', 'have-account']) await press(again, name);
  await signIn(again);
  assert.equal(address(), '/');
});

test('the parents’ form says what it’s for and that it’s free, and "Back" leads to the question', async (t) => {
  const view = await open(t, '/register/parent');
  assert.match(
    words(view),
    /^BackGet startedTake a photo of homework\. We check it, and you see what to say to your child\./
  );
  assert.match(words(view), /child\.Free to use\. You don’t need a bank card\.You/);
  assert.match(words(view), /Which year is your child in\?/);
  assert.doesNotMatch(words(view), /School year|I’m a teacher/);
  await type(view, 'email', 'nadia@example.org');
  await press(view, 'back');
  assert.deepEqual([address(), heading(view)], ['/register', QUESTION]);
  await press(view, 'i-am-a-teacher'); // a wrong press is no drama: what was typed goes along
  const typed = find(view, (node) => node.type === 'OutlinedInput').map((node) => node.props.value);
  assert.ok(typed.includes('nadia@example.org'));
  await press(view, 'i-am-a-parent'); // and straight to the other form
  assert.deepEqual([address(), input(view, 'email').props.value], ['/register/parent', 'nadia@example.org']);
});

test('from an invitation: the school’s name, and its address in an empty field, with the cursor at the password', async (t) => {
  const join = { active: true, token: 'x', organizationName: 'Oak Hill Academy', invitedEmail: 'ada@example.org' };
  const view = await open(t, `/login?next=${JOIN}`, { join });
  assert.deepEqual([heading(view), input(view, 'username').props.value], ['Join Oak Hill Academy', 'ada@example.org']);
  assert.match(words(view), /Sign in to continue\./);
  assert.deepEqual(focused, ['password']);
  const known = await open(t, `/login?next=${JOIN}`, { join, kept: { rememberedEmail: 'jo@example.org' } });
  assert.equal(input(known, 'username').props.value, 'jo@example.org', 'an address that stands there stays');
});

test('"Remember my email" keeps the address on this device once the sign-in worked, or forgets it', async (t) => {
  const kept = () => globalThis.localStorage.getItem('rememberedEmail');
  const view = await open(t, '/login', { refusals: [refused(401)] });
  assert.equal(input(view, 'remember').props.checked, false);
  await type(view, 'remember', true);
  await signIn(view);
  assert.equal(kept(), null);
  await submit(view);
  assert.equal(kept(), 'ada@example.org');
  const again = await open(t, '/login', { kept: { rememberedEmail: 'ada@example.org' } });
  assert.deepEqual(
    [input(again, 'username').props.value, input(again, 'remember').props.checked],
    ['ada@example.org', true]
  );
  await type(again, 'remember', false);
  await signIn(again);
  assert.equal(kept(), null);
});

test('"Forgot your password?" serves both sides: it names none, and says the same for every address', async (t) => {
  const view = await open(t, '/login');
  await type(view, 'username', 'nadia@example.org');
  await press(view, 'forgot-password');
  assert.equal(input(view, 'email').props.value, 'nadia@example.org');
  await submit(view, 1);
  assert.deepEqual(calls.at(-1), ['post', '/api/auth/forgot-password', { email: 'nadia@example.org' }]);
  assert.match(words(view), /If nadia@example\.org has an account, we sent it a link/);
  await press(view, 'forgot-done');
  assert.equal(input(view, 'email'), undefined);
});

test('/login?forgot=1 opens it at once; closing takes only that out of the address, and the door’s side stays', async (t) => {
  const view = await open(t, `/login/parent?forgot=1&chosen=1&next=${JOIN}`);
  const [window] = find(view, (node) => node.type === 'Dialog');
  assert.equal(address(), '/login?forgot=1&next=%2Fjoin-organisation');
  assert.match(textOf(window), /Forgot your password\?/);
  await act(async () => window.props.onClose());
  assert.deepEqual([address(), here.at.state.side], ['/login?next=%2Fjoin-organisation', 'parent']);
  assert.equal(find(view, (node) => node.type === 'Dialog').length, 0);
  // While the server sends no emails, a person helps.
  assert.match(words(await open(t, '/login?forgot=1', { emails: false })), /Write to us, and we help you/);
});
