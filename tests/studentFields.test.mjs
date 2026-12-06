// A one-letter student name (Phase 1.54 C3, #264): Save stays off, and once the field is left it says why.
// Area: academics
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// MUI as plain elements, with a Dialog that shows its content only while open.
const mui = { Dialog: ({ open, children }) => (open ? children : null) };
for (const name of [
  'Alert',
  'Button',
  'CircularProgress',
  'DialogActions',
  'DialogContent',
  'DialogTitle',
  'IconButton',
  'Stack',
  'TextField',
]) {
  mui[name] = name;
}
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': mui,
  '@mui/icons-material/CloseOutlined': 'CloseOutlined', // a default import from a CJS package is the module itself
};
const bundle = await build({
  stdin: {
    contents: `export { default as StudentFields } from './src/components/classes/StudentFields';
export { default as StudentModal } from './src/components/classes/StudentModal';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  logLevel: 'error',
  external: Object.keys(packages),
});
const loaded = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], loaded, loaded.exports);
const { StudentFields, StudentModal } = loaded.exports;

const field = (view, name) => view.root.findAll((node) => node.type === 'TextField' && node.props.name === name)[0];
const type = (view, name, text) => act(async () => field(view, name).props.onChange({ target: { name, value: text } }));
// The hint as the name field shows it: its error flag and helper text.
const hint = (view) => {
  const { error, helperText } = field(view, 'name').props;
  return { error, helperText };
};
const NONE = { error: false, helperText: undefined };
const SHORT = { error: true, helperText: 'Use at least 2 characters.' };

// StudentFields kept in a small parent, so what is typed comes back in as the value, as in both windows.
function Holder({ start = { name: '', studentId: '' }, optionalId }) {
  const [value, setValue] = React.useState(start);
  return React.createElement(StudentFields, { value, onChange: setValue, optionalId });
}
async function show(start, optionalId = false) {
  let view;
  await act(async () => {
    view = create(React.createElement(Holder, { start, optionalId }));
  });
  return view;
}

test('a one-letter name shows no hint until the field has been left', async () => {
  const view = await show();
  await type(view, 'name', 'A');
  assert.deepEqual(hint(view), NONE); // after the first keypress of a name, nothing flashes red
  await act(async () => field(view, 'name').props.onBlur());
  assert.deepEqual(hint(view), SHORT);
});

test('the hint goes when the name reaches 2 characters, and an empty field never has one', async () => {
  const view = await show({ name: 'A', studentId: '' });
  await act(async () => field(view, 'name').props.onBlur());
  assert.deepEqual(hint(view), SHORT);
  await type(view, 'name', 'Al');
  assert.deepEqual(hint(view), NONE);
  await type(view, 'name', '');
  assert.deepEqual(hint(view), NONE);
  await type(view, 'name', '   ');
  assert.deepEqual(hint(view), NONE);
});

test('spaces around one letter still count as one character', async () => {
  const view = await show({ name: '  A ', studentId: '' });
  await act(async () => field(view, 'name').props.onBlur());
  assert.deepEqual(hint(view), SHORT);
});

test('the student ID field never shows the hint, and the one-student tab (optional ID) shows it for the name', async () => {
  const view = await show({ name: 'A', studentId: 'B' }, true);
  await act(async () => field(view, 'name').props.onBlur());
  assert.deepEqual(hint(view), SHORT);
  const id = field(view, 'studentId').props;
  assert.equal(id.error, undefined);
  assert.equal(id.helperText, 'Leave it blank and MST will make one. It starts with MST-.');
});

// Edit student: Save changes is the form's submit button.
async function saveButton(name, studentId) {
  let view;
  await act(async () => {
    view = create(
      React.createElement(StudentModal, {
        open: true,
        onClose() {},
        onSubmit() {},
        mode: 'edit',
        initialData: { name, studentId },
        isLoading: false,
        error: null,
      })
    );
  });
  return view.root.findAll((node) => node.type === 'Button' && node.props.type === 'submit')[0];
}

test('Edit student: Save changes is off for a one-letter name, on for two letters', async () => {
  assert.equal((await saveButton('A', 'S-1')).props.disabled, true);
  assert.equal((await saveButton(' A ', 'S-1')).props.disabled, true);
  assert.equal((await saveButton('', 'S-1')).props.disabled, true);
  assert.equal((await saveButton('Al', 'S-1')).props.disabled, false);
  assert.equal((await saveButton('Al', '  ')).props.disabled, true); // the ID is still required here
});
