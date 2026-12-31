// The review map's ring after a press on a number (Phase 1.73), on the real layout with react-test-renderer and a stand-in
// for the browser's observer: the pressed question keeps the ring, although the end of the card before it stands in the
// band, too, and once the teacher has scrolled on, the first card in the band has it, as always.
// Area: platform
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const cards = new Map();
const cardOf = (id) => {
  if (!cards.has(id)) cards.set(id, { dataset: { reviewId: id }, scrollIntoView() {}, focus() {} });
  return cards.get(id);
};
globalThis.window = {};
globalThis.document = { getElementById: (domId) => cardOf(domId.replace('review-q-', '')) };
let cross; // tells the page which cards came into the band and which left it
globalThis.IntersectionObserver = class {
  constructor(callback) {
    cross = (came, left = []) =>
      act(() =>
        callback([
          ...came.map((id) => ({ target: cardOf(id), isIntersecting: true })),
          ...left.map((id) => ({ target: cardOf(id), isIntersecting: false })),
        ])
      );
  }
  observe() {}
  disconnect() {}
};

const packages = { react: React, 'react/jsx-runtime': require('react/jsx-runtime') };
const bundle = await build({
  entryPoints: ['src/components/review/ReviewLayout.jsx'],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  logLevel: 'error',
  external: Object.keys(packages),
  loader: { '.css': 'empty' },
});
const loaded = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], loaded, loaded.exports);
const ReviewLayout = loaded.exports.default;

function open(t) {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const items = ['1', '2', '3', '4'].map((id) => ({ id, label: id, state: 'right', changed: false, needsLook: false }));
  const told = [];
  let view;
  act(() => {
    view = create(
      React.createElement(ReviewLayout, { items, renderCard: () => null, onActive: (id) => told.push(id) })
    );
  });
  t.after(() => act(() => view.unmount()));
  const squares = () => view.root.findAll((node) => node.props.className === 'mst-rv-square');
  return {
    press: (id) => act(() => squares()[Number(id) - 1].props.onClick()),
    // The ringed number, after checking that the page's head was told the same one.
    ring() {
      const ringed = squares().filter((node) => node.props['aria-current'] === 'true');
      assert.equal(ringed.length, 1);
      assert.equal(told.at(-1), ringed[0].props.children);
      return ringed[0].props.children;
    },
    later: (ms) => t.mock.timers.tick(ms),
  };
}

test('the pressed question keeps the ring, although the card before it ends in the band', (t) => {
  const page = open(t);
  cross(['1']);
  page.press('3');
  page.later(300);
  cross(['2'], ['1']); // on the way
  assert.equal(page.ring(), '3');
  page.later(400);
  cross(['3']);
  page.later(5000);
  cross(['4']); // the window grew, or a card did
  assert.equal(page.ring(), '3');
});

test('a slow way there changes nothing', (t) => {
  const page = open(t);
  cross(['1']);
  page.press('4');
  page.later(1500);
  cross(['2', '3'], ['1']);
  assert.equal(page.ring(), '4');
  page.later(300);
  cross(['4'], ['2']);
  assert.equal(page.ring(), '4');
});

test('scrolling on by hand moves the ring, at once and up as well as down', (t) => {
  const page = open(t);
  cross(['1']);
  page.press('3');
  page.later(100);
  cross(['2', '3'], ['1']);
  cross(['4'], ['2', '3']);
  assert.equal(page.ring(), '4');
  cross(['3']); // back up: the first card in the band, not the pressed one for ever
  assert.equal(page.ring(), '3');
  cross(['2']);
  assert.equal(page.ring(), '2');
});

test('the last question, whose card never gets up to the band, keeps the ring until the teacher scrolls', (t) => {
  const page = open(t);
  cross(['1']);
  page.press('4');
  page.later(600);
  cross(['3'], ['1']); // the page ends here
  page.later(10_000);
  assert.equal(page.ring(), '4');
  cross(['2']);
  assert.equal(page.ring(), '2');
});
