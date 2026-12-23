// The Assistant's words and examples (Phase 1.63 R4, R5; design §3.6, §5.4): the empty page's greeting, the box's hint
// in both chats, and the three examples in their two groups, each sending its question; the floating chat's welcome
// stays as it was.
// Area: chat
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// MUI as plain elements whose props the tests read, and each icon as its own name.
const mui = Object.fromEntries(
  ['Box', 'Button', 'IconButton', 'InputAdornment', 'Stack', 'TextField'].map((name) => [name, name])
);
const packages = { react: React, 'react/jsx-runtime': require('react/jsx-runtime'), '@mui/material': mui };
const bundle = await build({
  stdin: {
    contents: `export { default as ChatExamples } from './src/components/chatbot/ChatExamples';
export { default as ChatInput } from './src/components/chatbot/ChatInput';
export { default as ChatWelcome } from './src/components/chatbot/ChatWelcome';
export { default as NotSent } from './src/components/chatbot/NotSent';
export { default as ThinkingIndicator } from './src/components/chatbot/ThinkingIndicator';`,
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
      name: 'icons',
      setup(build) {
        build.onResolve({ filter: /^@mui\/icons-material\// }, (args) => ({ path: args.path, namespace: 'icon' }));
        build.onLoad({ filter: /.*/, namespace: 'icon' }, (args) => ({
          contents: `export default ${JSON.stringify(args.path.split('/').pop())};`,
        }));
      },
    },
  ],
});
const chat = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], chat, chat.exports);
const { ChatExamples, ChatInput, ChatWelcome, NotSent, ThinkingIndicator } = chat.exports;

function render(type, props) {
  let root;
  act(() => {
    root = create(React.createElement(type, props));
  });
  return root.root;
}
const text = (node) => (typeof node === 'string' ? node : node.children.map(text).join(''));

test('both chats say at their start that an AI answers; the floating one offers an overview too', () => {
  const page = render(ChatWelcome, { greetingOnly: true });
  assert.equal(text(page.findByType('h2')), 'How can I help?');
  assert.equal(text(page.findByType('p')), 'Answers by AI');
  assert.equal(page.findAllByType('Button').length, 0, 'the examples sit under the box instead');

  const asked = [];
  const floating = render(ChatWelcome, { entityName: 'Year 6 Maple', onSend: (question) => asked.push(question) });
  assert.equal(text(floating.findByType('h2')), 'Ask about Year 6 Maple');
  assert.equal(text(floating.findByType('p')), 'Answers by AI, from your own data. Or start with a full overview.');
  act(() => floating.findByType('Button').props.onClick());
  assert.deepEqual(asked, ['Give me a comprehensive overview of Year 6 Maple.']);
});

test('the box hints at both kinds of question in both chats, and takes focus only when asked to', () => {
  const box = (props) => render(ChatInput, { onSendMessage() {}, ...props }).findByType('TextField').props;
  assert.equal(box({}).placeholder, 'Ask about your data or the app…');
  // While the assistant works the box keeps its words and only goes grey; the working sign says what is happening.
  assert.equal(box({ disabled: true }).placeholder, 'Ask about your data or the app…');
  assert.equal(box({ disabled: true }).disabled, true);
  assert.equal(box({}).autoFocus, false);
  assert.equal(box({ autoFocus: true }).autoFocus, true);
});

test('the working sign: the server\'s stage words when it sent them, else "Thinking…", and it never changes by itself', () => {
  const sign = (words) => {
    const view = render(ThinkingIndicator, words === undefined ? {} : { words });
    return { role: view.findByProps({ role: 'status' }), line: text(view.findAllByType('span').at(-1)) };
  };
  assert.equal(sign().line, 'Thinking…');
  assert.equal(sign(null).line, 'Thinking…');
  assert.equal(sign('Gathering data…').line, 'Gathering data…');
  assert.equal(sign().role.props.role, 'status');
  // No timer cycles phrases that say nothing true about the work: the old ones are gone.
  mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  try {
    const view = render(ThinkingIndicator, { words: 'Gathering data…' });
    mock.timers.tick(10000);
    assert.equal(text(view.findAllByType('span').at(-1)), 'Gathering data…');
  } finally {
    mock.timers.reset();
  }
});

test('Stop shows only while an answer streams and the screen can really stop it', () => {
  const buttons = (props) => render(ChatInput, { onSendMessage() {}, ...props }).findAllByType('Button');
  assert.equal(buttons({ isResponding: true }).length, 0, 'no handler, no button that does nothing');
  assert.equal(buttons({ onStopGeneration() {} }).length, 0, 'nothing to stop while it is not answering');
  let stopped = 0;
  const [stop] = buttons({ isResponding: true, onStopGeneration: () => (stopped += 1) });
  assert.equal(text(stop), 'Stop');
  act(() => stop.props.onClick());
  assert.equal(stopped, 1);
});

test('a first message that did not go says "Not sent.", gives the server\'s reason if there is one, and offers Try again', () => {
  let tried = 0;
  const reason = 'Selected entity not found or access denied.';
  const failed = render(NotSent, { reason, onRetry: () => (tried += 1) });
  const words = (view) => view.findAllByType('span').map(text);
  assert.equal(failed.findByType('Box').props.role, 'alert');
  assert.deepEqual(words(failed), ['Not sent.', reason]);
  assert.equal(text(failed.findByType('Button')), 'Try again');
  act(() => failed.findByType('Button').props.onClick());
  assert.equal(tried, 1);
  // The server gave none (it didn't answer): no empty line, only "Not sent." and the button.
  assert.deepEqual(words(render(NotSent, { reason: null, onRetry() {} })), ['Not sent.']);
});

test('the examples: the overview alone about data, two about the app, each sending its question', () => {
  const asked = [];
  const examples = render(ChatExamples, { onSend: (question) => asked.push(question) });
  const groups = examples.findAll((node) => node.props.role === 'group');
  const buttons = (group) => group.findAllByType('Button');
  assert.deepEqual(
    groups.map((group) => text(group.findByType('p'))),
    ['About your data', 'Using MySmartTeach']
  );
  assert.deepEqual(
    groups.map((group) => buttons(group).map(text)),
    [
      ['Give me a comprehensive overview'],
      ['How do I create an assessment?', "How do I download a whole class's marked papers?"],
    ]
  );
  assert.deepEqual(
    groups.map((group) => buttons(group).map((button) => button.props.startIcon.type)),
    [['Insights'], ['HelpOutline', 'HelpOutline']]
  );
  // Each has its own UI log name, which never holds its words.
  assert.deepEqual(
    examples.findAllByType('Button').map((button) => button.props['data-mst']),
    ['chat-example-overview', 'chat-example-create-assessment', 'chat-example-marked-papers']
  );
  // The overview sends today's fuller question; the how-to examples send themselves (A4's routing tests use them).
  for (const button of examples.findAllByType('Button')) act(() => button.props.onClick());
  assert.deepEqual(asked, [
    'Give me a comprehensive overview of my teaching data.',
    'How do I create an assessment?',
    "How do I download a whole class's marked papers?",
  ]);
});
