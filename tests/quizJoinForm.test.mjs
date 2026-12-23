// The join form (Phase 1.70, design.md §3.10): pupils read that an AI helps mark before they type anything, in a live
// quiz and in homework. The real form, drawn with plain elements in place of MUI.
// Area: quizzes
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mui = {};
for (const name of ['Alert', 'Box', 'Button', 'Paper', 'TextField', 'Typography']) mui[name] = name;
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': mui,
  '@mui/icons-material/CheckRounded': 'CheckRounded',
  'react-router-dom': { Link: 'Link' },
};
const bundle = await build({
  entryPoints: ['src/areas/quizzes/play/JoinForm.jsx'],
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
const JoinForm = loaded.exports.default;

const LINE = 'An AI helps mark typed answers and writes comments. Your teacher can change both.';
const FOUND = { data: { quiz_title: 'Cells', teacher_name: 'Ms Patel' } };
const draw = (props) => {
  let view;
  act(() => {
    view = create(React.createElement(JoinForm, { code: 'K7M2QX', lookup: FOUND, onJoin: async () => {}, ...props }));
  });
  return view.root;
};

test("the line about the AI is the card's last row, in a live quiz and in homework, before and after typing", () => {
  for (const homework of [false, true]) {
    for (const initial of [{}, { name: 'Alex Morgan', number: '1042' }]) {
      const rows = draw({ homework, initial }).findByType('Paper').children;
      const [button, line] = rows.slice(-2);
      assert.equal(button.findByType('Button').props.type, 'submit');
      assert.equal(line.type, 'Typography');
      assert.equal(line.props.children, LINE);
    }
  }
});

test("a code that isn't found shows no form, so nothing about marking", () => {
  const root = draw({ lookup: { error: { status: 404, message: 'No quiz has this code.' } } });
  assert.equal(root.findAll((node) => node.props.children === LINE).length, 0);
  assert.equal(root.findAll((node) => node.type === 'TextField').length, 0);
});
