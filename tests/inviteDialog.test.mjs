// Phase 1.66 S2.1: the invite dialog and the Invites table as written, drawn with react-test-renderer (1.65 design §3.6,
// §3.7, §4 and §5): Their email and the button's words, "Sent to", where each refusal is said, the table's lines and
// buttons, Send again's dialog and snackbars, Invite again filled in, and nothing new while emails are off.
// Area: organizations
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// MUI is plain elements, so the tests read their props. Stand-ins take the email mode, the snackbar, the confirmation,
// the API client, the query cache and the CSS.
const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mui = ['Alert', 'Button', 'Card', 'Chip', 'Dialog', 'DialogActions', 'DialogContent', 'DialogTitle', 'Table'];
mui.push('TableBody', 'TableCell', 'TableContainer', 'TableHead', 'TableRow', 'TextField', 'Typography');
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': Object.fromEntries(mui.map((name) => [name, name])),
};
const standIns = {
  useAccountEmails: 'export default () => globalThis.invitePage.emails;',
  useSnackbar:
    'export const useSnackbar = () => ({ showSnackbar: (...said) => globalThis.invitePage.snacks.push(said) });',
  ConfirmationModal: "export default 'ConfirmationModal';",
  api: `export default {
    get: (...args) => globalThis.invitePage.server('get', ...args),
    post: (...args) => globalThis.invitePage.server('post', ...args),
  };`,
  queryCache: 'export const sessionGeneration = () => 3; export const invalidateTeacher = async () => {};',
  css: '',
};
const bundle = await build({
  stdin: {
    contents: `export { default as InvitesTable } from './src/areas/organizations/InvitesTable.jsx';
export { default as InviteDialog } from './src/areas/organizations/InviteDialog.jsx';`,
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
        const names = /(^|\/)(useAccountEmails|useSnackbar|ConfirmationModal|api|queryCache)$|\.css$/;
        b.onResolve({ filter: names }, (args) => ({
          path: args.path.endsWith('.css') ? 'css' : args.path.split('/').pop(),
          namespace: 'stand-in',
        }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: standIns[args.path] }));
      },
    },
  ],
});
const loaded = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], loaded, loaded.exports);
const { InviteDialog, InvitesTable } = loaded.exports;

// The server: each `${method} ${url}` answers with a body, a promise of one, or an Error; a list answers in turn.
const calls = [];
let answers = {};
const refused = (status, data) =>
  Object.assign(new Error(`Request failed with status code ${status}`), { response: { status, data } });
globalThis.invitePage = {
  emails: { on: true, loaded: true },
  snacks: [],
  refreshed: 0,
  async server(method, url, body) {
    calls.push(body === undefined ? [method, url] : [method, url, body]);
    const queued = answers[`${method} ${url}`];
    const answer = Array.isArray(queued) ? queued.shift() : queued;
    if (answer === undefined) throw refused(404, { detail: 'Not Found' });
    if (answer instanceof Error) throw answer;
    return { data: await answer };
  },
};
globalThis.window = { location: { origin: 'https://app.test' } }; // the page builds the link from its own address

const NBSP = String.fromCharCode(160);
const ORG = { id: 'o1', name: 'Oak Primary School', role: 'admin' };
const CREATE = 'post /api/organizations/o1/invites';
const EMAIL = 'Their email (optional)';
const WHO = 'Who is it for?';
const DAY = 24 * 60 * 60 * 1000;
const SOON = new Date(Date.now() + 3 * DAY).toISOString();
const made = (extra) => ({ id: 'i1', label: 'Jo Patel', state: 'waiting', expires_at: SOON, ...extra });

const settle = () => act(() => new Promise((resolve) => setImmediate(resolve)));
const find = (view, match) => view.root.findAll((node) => typeof node.type === 'string' && match(node));
const textOf = (node) => (typeof node === 'string' ? node : node.children.map(textOf).join(''));
const byMst = (view, name) => find(view, (node) => node.props['data-mst'] === name);
const field = (view, label) => find(view, (node) => node.type === 'TextField' && node.props.label === label)[0];
const linkField = (view) => find(view, (node) => node.type === 'TextField' && node.props.inputProps?.readOnly)[0];
const mainButton = (view) => textOf(byMst(view, 'invite-create')[0]);
const alerts = (view) => find(view, (node) => node.type === 'Alert').map(textOf);
const warnings = (view) => find(view, (node) => node.props.className === 'mst-invite-warning');
const type = (view, label, value) => act(async () => field(view, label).props.onChange({ target: { value } }));
const press = (view, name, index = 0) => act(async () => byMst(view, name)[index].props.onClick());
const submit = (view) =>
  act(async () => find(view, (node) => node.type === 'Dialog')[0].props.PaperProps.onSubmit({ preventDefault() {} }));

function reset(emails) {
  calls.length = 0;
  answers = {};
  globalThis.invitePage.snacks = [];
  globalThis.invitePage.refreshed = 0;
  globalThis.invitePage.emails = {
    on: emails,
    loaded: true,
    refresh: async () => {
      globalThis.invitePage.refreshed += 1;
      return emails;
    },
  };
}

async function draw(t, element) {
  let view;
  await act(async () => {
    view = create(element);
  });
  t.after(() => act(() => view.unmount()));
  return view;
}

async function openDialog(t, { emails = true, ...props } = {}) {
  reset(emails);
  const closed = [];
  const onClose = () => closed.push(true);
  const view = await draw(t, React.createElement(InviteDialog, { organization: ORG, onClose, ...props }));
  return { view, closed };
}

test('while emails are off the dialog is as before: no Their email, Create link, and the link step warns', async (t) => {
  const { view, closed } = await openDialog(t, { emails: false });
  assert.equal(field(view, EMAIL), undefined);
  assert.equal(mainButton(view), 'Create link');
  answers[CREATE] = made({ token: 'tok_1', emailed: false });
  await type(view, WHO, 'Jo Patel');
  await submit(view);
  assert.deepEqual(calls, [['post', '/api/organizations/o1/invites', { label: 'Jo Patel' }]]);
  assert.equal(linkField(view).props.value, 'https://app.test/join-organisation#tok_1');
  assert.deepEqual([byMst(view, 'invite-sent').length, warnings(view).length], [0, 1]);
  assert.equal(byMst(view, 'copy-invite-link')[0].props.variant, 'contained');
  await press(view, 'invite-done'); // not copied: closing asks first, as before
  assert.deepEqual([closed.length, find(view, (node) => node.type === 'ConfirmationModal').length], [0, 1]);
});

test('while emails are on: Their email, Send invite once it has one, Sending…, then "Sent to" and no warning', async (t) => {
  const { view, closed } = await openDialog(t);
  const email = field(view, EMAIL);
  assert.deepEqual([email.props.type, email.props.helperText], ['email', "We'll email them the link."]);
  assert.equal(mainButton(view), 'Create link');
  await type(view, WHO, 'Jo Patel');
  await type(view, EMAIL, '  Jo@Example.org ');
  assert.equal(mainButton(view), 'Send invite');
  let answer;
  answers[CREATE] = new Promise((resolve) => (answer = resolve));
  await act(async () => {
    void find(view, (node) => node.type === 'Dialog')[0].props.PaperProps.onSubmit({ preventDefault() {} });
  });
  assert.equal(mainButton(view), 'Sending…');
  await act(async () =>
    answer(made({ email: 'jo@example.org', email_state: 'waiting', token: 'tok_2', emailed: true }))
  );
  await settle();
  assert.deepEqual(calls.at(-1), [
    'post',
    '/api/organizations/o1/invites',
    { label: 'Jo Patel', email: 'Jo@Example.org' },
  ]);
  assert.equal(textOf(byMst(view, 'invite-sent')[0]), 'Sent to jo@example.org.');
  assert.equal(linkField(view).props.value, 'https://app.test/join-organisation#tok_2', 'Copy link: the bare token');
  assert.deepEqual([byMst(view, 'copy-invite-link')[0].props.variant, warnings(view).length], ['outlined', 0]);
  await press(view, 'invite-done'); // emailed: closing doesn't ask
  assert.equal(closed.length, 1);
});

test("the email's refusals are said under Their email, the cap in an alert, and Who is it for? stays clear", async (t) => {
  const { view } = await openDialog(t);
  await type(view, WHO, 'Jo Patel');
  await type(view, EMAIL, 'jo@');
  answers[CREATE] = [
    refused(422, { detail: [{ loc: ['body', 'email'], msg: 'value is not a valid email address' }] }),
    refused(400, { detail: "We can't email this address.", code: 'EMAIL_NOT_SUPPORTED' }),
    refused(429, { detail: 'Too many.', code: 'TOO_MANY_INVITE_EMAILS', retry_after_seconds: 5400 }),
  ];
  const said = () => [
    field(view, EMAIL).props.error,
    field(view, EMAIL).props.helperText,
    field(view, WHO).props.error,
  ];
  await submit(view);
  assert.deepEqual(said(), [true, 'Please enter a valid email address.', false]);
  await type(view, EMAIL, 'jö@example.org'); // typing takes the words away
  assert.deepEqual(said(), [false, "We'll email them the link.", false]);
  await submit(view);
  const notSupported = "We can't send email to this address. Use another one, or leave it empty to create a link.";
  assert.deepEqual(said(), [true, notSupported, false]);
  await type(view, EMAIL, 'jo@example.org');
  await submit(view);
  assert.deepEqual(alerts(view), [`Too many invitation emails. Try again in 2${NBSP}hours.`]);
  assert.deepEqual(said(), [false, "We'll email them the link.", false]);
});

// The table's invites, as getInvites reads them.
const AT = '2026-12-14T12:52:00Z';
const invite = (id, label, state, email, emailState) => ({
  id,
  label,
  state,
  expiresAt: SOON,
  email,
  emailedAt: AT,
  emailState,
});
const LIST = [
  invite('a', 'Ann', 'waiting', 'ann@example.org', 'sent'),
  invite('b', 'Ben', 'waiting', 'ben@example.net', 'failed'),
  invite('c', 'Cat', 'waiting', 'cat@example.org', 'waiting'),
  invite('d', 'Dan', 'expired', 'dan@example.org', null),
  invite('e', 'Eve', 'cancelled', null, null),
  { ...invite('f', 'Fay', 'used', 'fay@example.org', null), usedByName: 'Fay' },
  invite('g', 'Gus', 'waiting', null, null),
];

async function openTable(t, { emails = true } = {}) {
  reset(emails);
  return draw(t, React.createElement(InvitesTable, { organization: ORG, invites: LIST }));
}

// Each row as [name, the line under it ('' for none), its buttons].
const rows = (view) =>
  find(view, (node) => node.type === 'TableRow' && node.parent?.type === 'TableBody').map((row) => [
    textOf(row.findAll((node) => node.props.className === 'mst-person-name')[0]),
    row.findAll((node) => node.props['data-mst'] === 'invite-email-line').map(textOf)[0] ?? '',
    row.findAll((node) => node.type === 'Button').map(textOf),
  ]);

test("each row has its email's line and its buttons: Send again never on a not-delivered one", async (t) => {
  const view = await openTable(t);
  const listed = rows(view);
  assert.match(listed[0][1], new RegExp(`^ann@example\\.org · emailed 14${NBSP}Dec,${NBSP}\\d{2}:\\d{2}$`));
  assert.deepEqual(
    listed.map(([name, line, buttons], index) => [name, index === 0 ? 'emailed' : line, buttons]),
    [
      ['Ann', 'emailed', ['Send again', 'Cancel invite']],
      ['Ben', 'ben@example.net · not delivered. Check the address.', ['Cancel invite']],
      ['Cat', 'cat@example.org · sending…', ['Send again', 'Cancel invite']],
      ['Dan', 'dan@example.org', ['Invite again']],
      ['Eve', '', ['Invite again']],
      ['Fay', 'fay@example.org', []],
      ['Gus', '', ['Cancel invite']],
    ]
  );
  // A not-delivered line is marked, so it reads in the warning ink (the design gate).
  const marks = find(view, (node) => node.props['data-mst'] === 'invite-email-line').map(
    (node) => node.props['data-email-state'] ?? null
  );
  assert.deepEqual(marks, ['sent', 'failed', 'waiting', null, null]);
  // The actions column has room for two buttons side by side.
  assert.equal(find(view, (node) => node.type === 'TableCell' && node.props.sx?.width)[0].props.sx.width, 264);
});

test('while emails are off there is no Send again; Invite again and Cancel invite stay', async (t) => {
  const view = await openTable(t, { emails: false });
  assert.deepEqual(
    rows(view).map(([name, , buttons]) => [name, buttons]),
    [
      ['Ann', ['Cancel invite']],
      ['Ben', ['Cancel invite']],
      ['Cat', ['Cancel invite']],
      ['Dan', ['Invite again']],
      ['Eve', ['Invite again']],
      ['Fay', []],
      ['Gus', ['Cancel invite']],
    ]
  );
  assert.equal(find(view, (node) => node.type === 'TableCell' && node.props.sx?.width)[0].props.sx.width, 160);
});

test('Send again: too soon is a snackbar; sent, the dialog shows the new link and "Sent again to"', async (t) => {
  const view = await openTable(t);
  const url = 'post /api/organizations/o1/invites/a/send-again';
  answers[url] = [
    refused(429, { detail: 'Wait.', code: 'SEND_AGAIN_TOO_SOON', retry_after_seconds: 30 }),
    made({ id: 'a', label: 'Ann', email: 'ann@example.org', email_state: 'waiting', token: 'tok_new', emailed: true }),
  ];
  await press(view, 'send-invite-again');
  assert.deepEqual(globalThis.invitePage.snacks, [['Wait a minute before sending again.', 'error']]);
  assert.equal(byMst(view, 'invite-dialog').length, 0);
  await press(view, 'send-invite-again');
  assert.deepEqual(calls.at(-1), ['post', '/api/organizations/o1/invites/a/send-again']);
  assert.equal(
    textOf(byMst(view, 'invite-sent')[0]),
    'Sent again to ann@example.org. The earlier link no longer works.'
  );
  assert.equal(linkField(view).props.value, 'https://app.test/join-organisation#tok_new');
  assert.equal(textOf(find(view, (node) => node.type === 'DialogTitle')[0]), 'Link for Ann');
  assert.deepEqual([byMst(view, 'copy-invite-link')[0].props.variant, warnings(view).length], ['outlined', 0]);
});

test('Send again refused: not waiting any more, too many emails, emails turned off, or no answer', async (t) => {
  const view = await openTable(t);
  answers['post /api/organizations/o1/invites/c/send-again'] = [
    refused(409, { detail: 'x', code: 'INVITE_NOT_WAITING' }),
    refused(429, { detail: 'x', code: 'TOO_MANY_INVITE_EMAILS', retry_after_seconds: 1800 }),
    refused(404, { detail: 'x', code: 'EMAILS_OFF' }),
    new Error('Network Error'),
  ];
  for (let attempt = 0; attempt < 4; attempt += 1) await press(view, 'send-invite-again', 1); // Cat's
  assert.deepEqual(
    globalThis.invitePage.snacks.map(([words]) => words),
    [
      "This invite isn't waiting any more.",
      `Too many invitation emails. Try again in 30${NBSP}minutes.`,
      "Couldn't send the email. Try again.",
      "Couldn't send the email. Try again.",
    ]
  );
  assert.equal(globalThis.invitePage.refreshed, 1, 'EMAILS_OFF asks the server again, so Send again goes');
});

test('Invite again opens the dialog filled in with the name and the email, ready to send', async (t) => {
  const view = await openTable(t);
  await press(view, 'invite-again'); // Dan's
  assert.deepEqual([field(view, WHO).props.value, field(view, EMAIL).props.value], ['Dan', 'dan@example.org']);
  assert.equal(mainButton(view), 'Send invite');
});
