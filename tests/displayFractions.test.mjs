// Fractions at the text's size in the quiz editor's previews (Phase 1.54 #328 b): the rewrite of a written \frac, what
// it changes in KaTeX's output, and the option that turns it on in MathTextDisplay and MathInputWithPreview.
// Area: platform
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { toDisplayFractions } from '../src/utils/displayFractions.js';
import { parseTextWithMath } from '../src/utils/mathRenderer.js';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const raw = String.raw;

test('a written \\frac inside a formula becomes \\dfrac, whichever way the formula is marked', () => {
  assert.equal(toDisplayFractions(raw`$\frac{3}{4}$`), raw`$\dfrac{3}{4}$`);
  assert.equal(toDisplayFractions(raw`$$\frac{a}{b}$$`), raw`$$\dfrac{a}{b}$$`);
  assert.equal(toDisplayFractions(raw`\(\frac{1}{2}\)`), raw`\(\dfrac{1}{2}\)`);
  assert.equal(toDisplayFractions(raw`\[\frac{1}{2}\]`), raw`\[\dfrac{1}{2}\]`);
  // A fraction in a fraction, and a formula after a formula.
  assert.equal(
    toDisplayFractions(raw`$\frac{\frac{1}{2}}{3}$ then $\frac{1}{4}$`),
    raw`$\dfrac{\dfrac{1}{2}}{3}$ then $\dfrac{1}{4}$`
  );
  // A bare formula, which the renderer wraps in $ itself, is a formula here too (the same as before the rewrite).
  assert.equal(toDisplayFractions(raw`\frac{1}{2}`), raw`$\dfrac{1}{2}$`);
});

test('anything that is not a written \\frac in a formula comes back as it was', () => {
  const same = [
    '',
    'plain words',
    '$3/4$', // mathjs builds this fraction, so it keeps today's size
    '1/2',
    'Price $5 and $10.',
    raw`$\dfrac{1}{2}$`,
    raw`$\tfrac{1}{2}$ and $\cfrac{1}{2}$`,
    raw`$\fracture$`,
    raw`$a\\frac{1}{2}$`, // an escaped backslash before the word
    raw`The answer is \frac{1}{2}`, // prose, which the renderer shows as it is
  ];
  for (const text of same) assert.equal(toDisplayFractions(text), text, text);
  // Prose around a formula isn't touched.
  assert.equal(toDisplayFractions(raw`Type \frac{1}{2} like $\frac{1}{2}$`), raw`Type \frac{1}{2} like $\dfrac{1}{2}$`);
  for (const value of [null, undefined, 7]) assert.equal(toDisplayFractions(value), value);
});

// KaTeX's HTML for the formulas in a text.
const mathHtml = (text) =>
  parseTextWithMath(text)
    .filter((part) => part.type === 'math')
    .map((part) => part.content)
    .join('');

test('the rewrite is what makes the digits the text size: KaTeX sets a fraction in a line smaller (mtight)', () => {
  const written = raw`$\frac{3}{4}$`;
  assert.match(mathHtml(written), /mtight/);
  assert.doesNotMatch(mathHtml(toDisplayFractions(written)), /mtight/);
  assert.equal(parseTextWithMath(toDisplayFractions(written)).filter((part) => part.type === 'error').length, 0);
  // A fraction mathjs builds from 3/4 isn't written in the text, so it keeps today's size.
  assert.match(mathHtml(toDisplayFractions('$3/4$')), /mtight/);
});

// The two components as the app draws them: React as it is, MUI as plain elements, and no CSS.
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': { TextField: 'TextField', Box: 'Box', Typography: 'Typography' },
  katex: require('katex'),
  mathjs: require('mathjs'),
};
const bundle = await build({
  stdin: {
    contents: `export { default as MathTextDisplay } from './src/components/common/MathTextDisplay.jsx';
export { default as MathInputWithPreview } from './src/components/common/MathInputWithPreview.jsx';`,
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
      name: 'no-css',
      setup(build) {
        build.onResolve({ filter: /\.css$/ }, () => ({ path: 'css', namespace: 'stand-in' }));
        build.onLoad({ filter: /.*/, namespace: 'stand-in' }, () => ({ contents: '' }));
      },
    },
  ],
});
const components = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(
  (id) => packages[id],
  components,
  components.exports
);
const { MathTextDisplay, MathInputWithPreview } = components.exports;

async function render(type, props) {
  let view;
  await act(async () => {
    view = create(React.createElement(type, props));
  });
  return view;
}
const htmlOf = (view) =>
  view.root
    .findAll((node) => node.props.dangerouslySetInnerHTML)
    .map((node) => node.props.dangerouslySetInnerHTML.__html)
    .join('');

test('the option is off by default, and never reaches the span or the TextField', async () => {
  const written = raw`$\frac{3}{4}$`;
  // Off: today's look, in both components.
  assert.match(htmlOf(await render(MathTextDisplay, { text: written })), /mtight/);
  assert.match(htmlOf(await render(MathInputWithPreview, { value: written, onChange() {} })), /mtight/);
  // On: the digits at the text's size.
  const shown = await render(MathTextDisplay, { text: written, displayFractions: true, className: 'preview' });
  const typed = await render(MathInputWithPreview, { value: written, onChange() {}, displayFractions: true });
  assert.doesNotMatch(htmlOf(shown), /mtight/);
  assert.doesNotMatch(htmlOf(typed), /mtight/);
  // The span and the TextField keep every other prop, and never get the option.
  for (const view of [shown, typed]) {
    const elements = view.root.findAll((node) => typeof node.type === 'string');
    assert.ok(elements.length > 0);
    for (const element of elements) assert.equal('displayFractions' in element.props, false, element.type);
  }
  assert.equal(shown.root.findAll((node) => node.type === 'span' && node.props.className === 'preview').length, 1);
  // A text with no formula shows as plain text either way.
  assert.equal(htmlOf(await render(MathTextDisplay, { text: 'Just words', displayFractions: true })), '');
});
