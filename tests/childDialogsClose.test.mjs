// Closing the child's window (Phase 1.59 A1, #393): Save changes, Cancel and Escape close it at once and only once, with the
// real address hook over a history whose step back lands late, as the browser's popstate does.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
const { Router } = require('react-router-dom');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// MUI as plain elements (a closed dialog still draws its insides, so tests read `open`). React Router is the real one,
// without the `v7_startTransition` flag, because production has none and the flag changes when the router's update lands.
const mui = ['Alert', 'Button', 'Dialog', 'DialogActions', 'DialogContent', 'DialogContentText', 'DialogTitle'];
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': {
    ...Object.fromEntries([...mui, 'FormHelperText', 'TextField', 'Typography'].map((name) => [name, name])),
    useMediaQuery: () => false,
  },
  'react-router-dom': require('react-router-dom'),
};
// Stand-ins: the parent, the cache and the API client, which records each request (`server.hold` keeps answers waiting).
// The address hook is the real one.
const standIns = {
  useAuth: "export const useAuth = () => ({ user: { id: 'parent-1' } });",
  queryCache:
    'export const sessionGeneration = () => 3;' +
    ' export const queryClient = { setQueryData: () => {}, invalidateQueries: async () => {} };',
  api:
    'export const calls = []; export const server = { hold: null };' +
    ' const call = (method) => async (url, body) => { calls.push([method, url, body]); await server.hold;' +
    ' return { data: {} }; };' +
    " export default { get: call('get'), put: call('put'), patch: call('patch'), delete: call('delete') };",
  css: '',
};
const bundle = await build({
  stdin: {
    contents: `export { default } from './src/areas/family/child/ChildDialogs';
export { calls, server } from './src/services/api';`,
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
      setup(build) {
        build.onResolve({ filter: /^@mui\/icons-material\// }, (args) => ({ path: args.path, namespace: 'icon' }));
        build.onLoad({ filter: /.*/, namespace: 'icon' }, (args) => ({
          contents: `export default ${JSON.stringify(args.path.split('/').pop())};`,
        }));
        build.onResolve({ filter: /(^|\/)(useAuth|queryCache|api)$|\.css$/ }, (args) => ({
          path: args.path.endsWith('.css') ? 'css' : args.path.split('/').pop(),
          namespace: 'stand-in',
        }));
        build.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: standIns[args.path] }));
      },
    },
  ],
});
const dialogs = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(
  (id) => packages[id],
  dialogs,
  dialogs.exports
);
const { default: ChildDialogs, calls, server } = dialogs.exports;

/**
 * The browser's session history, with what a MemoryRouter can't show: `go` only asks, and the step lands later, when
 * `land()` is called, as popstate does (on dev's build it came 7–12 ms after, and a slow one stretches that gap). Each
 * step that lands tells the router. A step before the first entry leaves the app (`left`), as in a browser.
 */
function createHistory(entries, index) {
  let keys = 0;
  const make = (to, state) => ({
    pathname: to.pathname,
    search: to.search || '',
    hash: to.hash || '',
    state: state ?? to.state ?? null,
    key: `k${++keys}`,
  });
  const listeners = new Set();
  const history = { entries: entries.map((entry) => make(entry)), index, waiting: [], log: [], left: false };
  const emit = () => listeners.forEach((listener) => listener(history.entries[history.index]));
  Object.assign(history, {
    here: () => history.entries[history.index],
    subscribe: (listener) => (listeners.add(listener), () => listeners.delete(listener)),
    push(to, state) {
      history.log.push(['push', to.search || '']);
      history.entries.splice(history.index + 1, Infinity, make(to, state));
      history.index += 1;
      emit();
    },
    replace(to, state) {
      history.log.push(['replace', to.search || '']);
      history.entries[history.index] = make(to, state);
      emit();
    },
    go(step) {
      history.log.push(['go', step]);
      history.waiting.push(step);
    },
    land() {
      while (history.waiting.length) {
        const next = history.index + history.waiting.shift();
        if (next < 0) history.left = true;
        else history.index = next;
        emit();
      }
    },
  });
  return history;
}

// The real Router over that history, as BrowserRouter does it: the location it shows changes when the history says so.
function TestRouter({ history, children }) {
  const [location, setLocation] = React.useState(history.here());
  React.useEffect(() => history.subscribe(setLocation), [history]);
  const navigator = React.useMemo(
    () => ({
      createHref: (to) => (typeof to === 'string' ? to : `${to.pathname}${to.search || ''}`),
      encodeLocation: (to) => ({ pathname: to.pathname, search: to.search || '', hash: to.hash || '' }),
      go: history.go,
      push: history.push,
      replace: history.replace,
    }),
    [history]
  );
  return React.createElement(Router, { location, navigator, navigationType: 'POP' }, children);
}

const sam = { id: 'child-1', displayName: 'Sam', gradeLevel: 'Year 4', notes: 'Finds reading aloud hard' };
const noYear = { id: 'child-3', displayName: 'Noa', gradeLevel: '', notes: '' };
const profile = '/family/children/child-1/profile';
const patched = (child, details) => ['patch', `/api/parent/settings/manual-learners/${child.id}`, details];

// The profile page, then the window's own history entry, as the Edit details button leaves it: ?dialog= and its state.
async function mount({ child = sam, search = '?dialog=edit-child', state = { dialog: true } } = {}) {
  calls.length = 0;
  server.hold = null;
  const history = createHistory([{ pathname: profile }, { pathname: profile, search, state }], 1);
  let view;
  await act(async () => {
    view = create(
      React.createElement(TestRouter, { history }, React.createElement(ChildDialogs, { child, children: [child] }))
    );
  });
  return { view, history };
}
const find = (view, match) => view.root.findAll((node) => typeof node.type === 'string' && match(node));
const textOf = (node) => (typeof node === 'string' ? node : node.children.map(textOf).join(''));
const byType = (view, type) => find(view, (node) => node.type === type);
const byMst = (view, name) => find(view, (node) => node.props['data-mst'] === name)[0];
const cancel = (view) => byType(view, 'Button').find((node) => textOf(node) === 'Cancel');
const field = (view, label) => byType(view, 'TextField').find((node) => node.props.label.startsWith(label));
const isOpen = (view) => byType(view, 'Dialog')[0].props.open;
const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 10)));
const save = async (view) => {
  await act(async () => byMst(view, 'family-save-child').props.onClick());
  await settle();
};

test('Save changes closes the window at once, before the history’s step back has landed', async () => {
  const { view, history } = await mount();
  assert.equal(isOpen(view), true);
  await save(view);
  assert.deepEqual(calls, [
    patched(sam, { displayName: 'Sam', gradeLevel: 'Year 4', notes: 'Finds reading aloud hard' }),
  ]);
  // The step back is on its way and has not landed: the window doesn't wait for it.
  assert.deepEqual(history.log, [['go', -1]]);
  assert.equal(isOpen(view), false);
  await act(async () => history.land());
  assert.deepEqual([history.here().search, history.left], ['', false]); // the profile page, one step back
  assert.equal(isOpen(view), false);
});

test('an edit is never marked saved: no "Try the upload again" and no locked fields while the step back is on its way', async () => {
  const { view } = await mount();
  server.hold = new Promise(() => {}); // the save never answers: it shows Saving…, with the fields locked
  await act(async () => {
    byMst(view, 'family-save-child').props.onClick();
  });
  assert.equal(textOf(byMst(view, 'family-save-child')), 'Saving…');
  assert.equal(field(view, 'First name').props.disabled, true);
  assert.equal(isOpen(view), true);
  server.hold = null;
  const { view: other } = await mount();
  await save(other);
  assert.doesNotMatch(textOf(byMst(other, 'family-save-child')), /upload again/);
});

test('Cancel and Escape close the window at once, whatever the history does', async () => {
  const first = await mount();
  await act(async () => cancel(first.view).props.onClick());
  assert.deepEqual([isOpen(first.view), first.history.log], [false, [['go', -1]]]);
  const second = await mount();
  await act(async () => byType(second.view, 'Dialog')[0].props.onClose());
  assert.deepEqual([isOpen(second.view), second.history.log], [false, [['go', -1]]]);
  await act(async () => second.history.land());
  assert.deepEqual([second.history.here().search, second.history.left], ['', false]);
});

test('a second close does nothing: hurried clicks and Escape during the gap step back once, not as far as the page before the app', async () => {
  const { view, history } = await mount();
  // The handlers on screen as the window opens: they go on being clicked after the first close (a stale closure).
  const earlier = { cancel: cancel(view).props.onClick, escape: byType(view, 'Dialog')[0].props.onClose };
  await save(view); // the save, whose close starts the step back
  // What a hurried parent does while it's on its way: Cancel, Escape, the Save button, Cancel again.
  await act(async () => earlier.cancel());
  await act(async () => earlier.escape());
  await act(async () => cancel(view).props.onClick());
  await act(async () => byMst(view, 'family-save-child').props.onClick());
  await settle();
  assert.equal(calls.length, 1); // no second request
  assert.deepEqual(history.log, [['go', -1]]); // dev's build stepped back once for each of these
  await act(async () => history.land());
  assert.deepEqual([history.index, history.left], [0, false]); // on the page before the window, still in the app
});

test('the window opens again after it closed, and closes again', async () => {
  const { view, history } = await mount();
  await act(async () => cancel(view).props.onClick());
  await act(async () => history.land());
  assert.equal(isOpen(view), false);
  // Edit details again: its own history entry, as the button makes it.
  await act(async () => history.push({ pathname: profile, search: '?dialog=edit-child' }, { dialog: true }));
  assert.equal(isOpen(view), true);
  assert.equal(field(view, 'First name').props.value, 'Sam');
  await act(async () => cancel(view).props.onClick());
  assert.equal(isOpen(view), false);
  assert.equal(history.log.filter(([kind]) => kind === 'go').length, 2);
});

test('an address that came with ?dialog= (a reload, a link) closes by dropping it, at once', async () => {
  const { view, history } = await mount({ state: null });
  await save(view);
  assert.deepEqual([isOpen(view), history.log, history.here().search], [false, [['replace', '']], '']);
});

test('a child with no school year can be edited, with no red line; adding one still needs the year', async () => {
  const { view, history } = await mount({ child: noYear });
  server.hold = new Promise((resolve) => setTimeout(resolve, 10));
  await act(async () => {
    byMst(view, 'family-save-child').props.onClick();
  });
  const missing = () => find(view, (node) => node.type === 'FormHelperText' && node.props.error).map(textOf);
  assert.deepEqual(missing(), []); // saving without a year isn't blocked, so it isn't scolded either
  await settle();
  await settle();
  assert.deepEqual(calls, [patched(noYear, { displayName: 'Noa', gradeLevel: '', notes: null })]);
  assert.deepEqual([isOpen(view), history.log], [false, [['go', -1]]]);

  const added = await mount({ search: '?dialog=add-child' });
  await act(async () => field(added.view, 'First name').props.onChange({ target: { value: 'Mia' } }));
  calls.length = 0;
  await act(async () => byMst(added.view, 'family-save-child').props.onClick());
  assert.deepEqual(calls, []);
  assert.equal(isOpen(added.view), true);
  assert.deepEqual(find(added.view, (node) => node.type === 'FormHelperText' && node.props.error).map(textOf), [
    'Choose your child’s school year.',
  ]);
});
