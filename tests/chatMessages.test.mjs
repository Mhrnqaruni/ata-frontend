// How the Assistant's transcript renders (Phase 1.64, R6; SOT-6, design §3.7): the assistant's words are tidied and the
// teacher's are not, inline code stays inline while a block of code is a block, lists end with 8 px, a first message
// that did not go shows its notice under the same bubble, and the working sign carries the server's words.
// Area: chat
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window = { addEventListener() {}, removeEventListener() {} };

// MUI as plain elements whose props the tests read; the sign-in hook and the charts stand aside; each icon is its name.
const mui = Object.fromEntries(['Box', 'Stack', 'Typography', 'Avatar', 'Alert', 'Button'].map((name) => [name, name]));
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': mui,
  '@mui/material/styles': { styled: () => () => 'span' },
};
const stubs = {
  useAuth: 'export const useAuth = () => ({ user: null });',
  ChartRenderer: 'export default () => null;',
};
const bundle = await build({
  stdin: {
    contents: `export { default as MessageList } from './src/components/chatbot/MessageList';`,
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
        build.onResolve({ filter: /(hooks\/useAuth|common\/ChartRenderer)$/ }, (args) => ({
          path: args.path.split('/').pop(),
          namespace: 'stub',
        }));
        build.onLoad({ filter: /.*/, namespace: 'stub' }, (args) => ({ contents: stubs[args.path], loader: 'js' }));
      },
    },
  ],
});
const chat = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(
  (id) => packages[id] ?? require(id), // the packages above, else Node's own (some parsers use node:path)
  chat,
  chat.exports
);
const { MessageList } = chat.exports;

function render(props) {
  let root;
  act(() => {
    root = create(React.createElement(MessageList, props));
  });
  return root.root;
}
const text = (node) => (typeof node === 'string' ? node : node.children.map(text).join(''));
const bot = (content) => ({ id: `bot-${content.length}`, role: 'bot', content });
const user = (content) => ({ id: `user-${content.length}`, role: 'user', content });
// The nearest element of this host type above `node`, or null.
const above = (node, type) => {
  for (let parent = node.parent; parent; parent = parent.parent) if (parent.type === type) return parent;
  return null;
};
const inside = (node, type) => above(node, type) !== null;

test("a closing sentence after the assistant's list is its own paragraph; the teacher's own words are left as typed", () => {
  const words = '- a\n- b\nClosing.';
  const assistant = render({ messages: [bot(words)] });
  assert.equal(assistant.findAllByType('li').length, 2);
  const closing = assistant.findAllByType('p').find((paragraph) => text(paragraph) === 'Closing.');
  assert.ok(closing, 'the closing sentence is a paragraph of its own');
  assert.equal(inside(closing, 'ul'), false);

  const teacher = render({ messages: [user(words)] });
  assert.equal(teacher.findAllByType('li').length, 2);
  assert.match(text(teacher.findAllByType('li')[1]), /Closing\./, 'untidied, it joins the last bullet, as typed');
});

test('inline code stays inline and a block of code is a block, whether or not it names a language', () => {
  const view = render({ messages: [bot('Press `Save` now.\n\n```\nblock\n```\n\n```js\nlet x;\n```')] });
  const code = view.findAllByType('code');
  assert.equal(code.length, 3);
  assert.equal(inside(code[0], 'pre'), false, 'the first is inline, in a paragraph');
  assert.equal(inside(code[0], 'p'), true);
  assert.equal(inside(code[1], 'pre') && inside(code[2], 'pre'), true, 'both blocks sit in a pre');
  assert.equal(view.findAllByType('pre').length, 2);
  assert.equal(view.findAllByType('pre')[0].props.style.padding, '12px', 'the block is styled on its pre');
  // The inline style is the Box's: an inline code has none of its own.
  assert.equal(code[0].props.style, undefined);
  const rules = view.findAllByType('Box').find((box) => box.props.sx?.['& :not(pre) > code']);
  assert.ok(rules, 'the Box styles code that is not in a pre');
});

test('a list ends with 8 px, like a paragraph', () => {
  const view = render({ messages: [bot('- a\n- b')] });
  const rules = view.findAllByType('Box').find((box) => box.props.sx?.['& ul, & ol']);
  assert.equal(rules.props.sx['& ul, & ol'].margin, '0.25em 0 8px');
});

test('a first message that did not go shows "Not sent." under the same bubble, with Try again', () => {
  const failed = { ...user('Give me an overview.'), notSent: { reason: 'Selected entity not found.' } };
  let retried = null;
  const view = render({ messages: [failed, bot('Hello.')], onRetry: (message) => (retried = message) });
  const alert = view.findByProps({ role: 'alert' });
  assert.match(text(alert), /Not sent\.Selected entity not found\.Try again/);
  // The bubble and its notice are one block in the list, so the list's gap does not come between them.
  const block = above(alert, 'div');
  assert.equal(block.findAllByProps({ 'data-role': 'user' }).length, 1, "the user's bubble is in the same block");
  act(() => view.findByType('Button').props.onClick());
  assert.equal(retried, failed, 'Try again hands back the same message, so the same bubble is sent again');
  // A message that went has no notice.
  assert.equal(render({ messages: [user('Fine.')] }).findAllByProps({ role: 'alert' }).length, 0);
});

test('the working sign shows the server\'s words, or "Thinking…" before any come', () => {
  const sign = (props) =>
    text(render({ messages: [user('Q')], isThinking: true, ...props }).findByProps({ role: 'status' }));
  assert.equal(sign({}), 'Thinking…');
  assert.equal(sign({ words: 'Gathering data…' }), 'Gathering data…');
  assert.equal(render({ messages: [user('Q')], isThinking: false }).findAllByProps({ role: 'status' }).length, 0);
});
