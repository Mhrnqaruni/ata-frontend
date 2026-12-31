// The shared page header (Phase 1.68 S2.9, the Designer's fixes F15a and F15b): it condenses by the LAST entry of the
// sentinel's batch, and a page can turn sticking off: the review page does below 1200 px, where the condensed bar covered
// the card a jump from the map landed on. The real PageHeader and ReviewHeader are drawn with stand-ins for MUI, the
// router and the browser's IntersectionObserver. The review card's scroll margin from 1200 px is pinned here too.
// Area: platform
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const h = React.createElement;

// IntersectionObserver as the header sees it: each one notes what it watches and whether it is still live, and report()
// sends the newest live one a batch of entries, oldest first.
const observers = [];
globalThis.IntersectionObserver = class {
  constructor(callback, options) {
    this.callback = callback;
    this.options = options;
    this.targets = [];
    this.live = true;
    observers.push(this);
  }
  observe(node) {
    this.targets.push(node);
  }
  disconnect() {
    this.live = false;
  }
};
const live = () => observers.filter((observer) => observer.live);
const report = (...inView) =>
  act(async () =>
    live()
      .at(-1)
      .callback(inView.map((isIntersecting) => ({ isIntersecting })))
  );

// The media query the review header asks, and what it answers.
const media = { matches: true, asked: [] };
const mui = {
  Tooltip: ({ children }) => children,
  useMediaQuery: (query) => (media.asked.push(query), media.matches),
};
for (const name of ['Breadcrumbs', 'IconButton', 'Link', 'Typography']) mui[name] = name;
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': mui,
  'react-router-dom': { Link: 'RouterLink', useNavigate: () => () => {} },
};
const built = await build({
  stdin: {
    contents: `export { default as PageHeader } from './src/components/common/PageHeader.jsx';
export { default as ReviewHeader } from './src/components/review/ReviewHeader.jsx';`,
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
      setup(b) {
        b.onResolve({ filter: /^@mui\/icons-material\// }, (args) => ({ path: args.path, namespace: 'icon' }));
        b.onLoad({ filter: /.*/, namespace: 'icon' }, (args) => ({
          contents: `export default ${JSON.stringify(args.path.split('/').pop())};`,
        }));
      },
    },
  ],
});
const loaded = { exports: {} };
new Function('require', 'module', 'exports', built.outputFiles[0].text)((id) => packages[id], loaded, loaded.exports);
const { PageHeader, ReviewHeader } = loaded.exports;

// The header drawn with a real node for its sentinel (the observer needs something to watch).
async function draw(element) {
  let view;
  await act(async () => {
    view = create(element, { createNodeMock: () => ({}) });
  });
  return view;
}
const headerOf = (view) => view.root.findAll((node) => node.type === 'header')[0];
const state = (view) => [headerOf(view).props['data-stick'], headerOf(view).props['data-condensed']];

test('by default the header sticks, as on every other page, and condenses by the last entry of a batch (F15a)', async () => {
  observers.length = 0;
  const view = await draw(h(PageHeader, { title: 'Maya Rowan' }));
  assert.deepEqual(state(view), ['true', 'false']);
  assert.equal(live().length, 1);
  assert.equal(live()[0].options.rootMargin, '-12px 0px 0px 0px');
  assert.equal(live()[0].targets.length, 1, 'it watches the sentinel above it');
  // A jump as the page opens gives one batch: in view, then out of view. The header must follow the later entry.
  await report(true, false);
  assert.deepEqual(state(view), ['true', 'true']);
  await report(false, true);
  assert.deepEqual(state(view), ['true', 'false']);
  await report(false);
  assert.deepEqual(state(view), ['true', 'true']);
  await report(true);
  assert.deepEqual(state(view), ['true', 'false']);
  await act(async () => view.unmount());
  assert.equal(live().length, 0, 'leaving the page lets the observer go');
});

test('stick={false}: no observer, never condensed, and turning it off lets go of the one it had (F15b)', async () => {
  observers.length = 0;
  const view = await draw(h(PageHeader, { title: 'Maya Rowan', stick: true }));
  await report(false);
  assert.deepEqual(state(view), ['true', 'true']);
  await act(async () => view.update(h(PageHeader, { title: 'Maya Rowan', stick: false })));
  assert.deepEqual(state(view), ['false', 'false'], 'a bar that scrolls away has no glass to wear');
  assert.equal(live().length, 0, 'the observer is gone');
  await act(async () => view.update(h(PageHeader, { title: 'Maya Rowan', stick: true })));
  assert.equal(live().length, 1, 'sticking again watches again');
  await report(false);
  assert.deepEqual(state(view), ['true', 'true']);
  observers.length = 0;
  const never = await draw(h(PageHeader, { title: 'Maya Rowan', stick: false }));
  assert.equal(observers.length, 0, 'a page that starts unstuck never watches');
  assert.deepEqual(state(never), ['false', 'false']);
});

test('condensed, the head gives the height it loses back as margin, so a page never gets shorter (Phase 1.58)', async () => {
  let view;
  let measured;
  const margins = []; // every margin that is set, in order
  const head = {
    height: 76,
    getBoundingClientRect: () => ({ height: head.height }),
    get dataset() {
      return { condensed: headerOf(view).props['data-condensed'] };
    },
    style: { set marginBottom(value) { margins.push(value); } }, // prettier-ignore
  };
  globalThis.getComputedStyle = () => ({ marginBottom: '28px' });
  globalThis.ResizeObserver = class {
    constructor(callback) {
      measured = callback;
    }
    observe() {}
    disconnect() {}
  };
  await act(async () => {
    view = create(h(PageHeader, { title: 'Oak School' }), {
      createNodeMock: (element) => (element.type === 'header' ? head : {}),
    });
  });
  measured(); // the browser's first call: 76 px, and 28 px below it
  assert.deepEqual(margins, [''], 'the whole head has the margin of the style sheet');
  head.height = 38;
  await report(false);
  assert.deepEqual(margins.slice(1), ['104px', '66px'], 'at once, and never too short: a page would jump back');
  head.height = 50; // the bar grows for a moment
  measured();
  assert.equal(margins.at(-1), '54px');
  head.height = 76;
  await report(true);
  assert.equal(margins.at(-1), '');
  delete globalThis.ResizeObserver;
  delete globalThis.getComputedStyle;
});

test('what measures the head ends together with it, before the browser can measure again (Phase 1.58)', async () => {
  let measures = false;
  globalThis.ResizeObserver = class {
    observe() {
      measures = true;
    }
    disconnect() {
      measures = false;
    }
  };
  const view = await draw(h(PageHeader, { title: 'Oak School' }));
  assert.equal(measures, true);
  view.unmount(); // without act: what React leaves for after the paint hasn't run yet
  assert.equal(measures, false);
  delete globalThis.ResizeObserver;
});

test('the review header sticks from 1200 px and scrolls away below it (F15b)', async () => {
  observers.length = 0;
  media.asked.length = 0;
  media.matches = true;
  const props = { title: 'Maya Rowan', score: 6, max: 12 };
  const wide = await draw(h(ReviewHeader, props));
  assert.deepEqual(media.asked, ['(min-width:1200px)']);
  assert.deepEqual(state(wide), ['true', 'false']);
  assert.equal(live().length, 1);
  media.matches = false;
  const narrow = await draw(h(ReviewHeader, props));
  assert.deepEqual(state(narrow), ['false', 'false']);
  assert.equal(live().length, 1, 'only the wide one watches');
  assert.match(JSON.stringify(narrow.toJSON()), /Maya Rowan/);
});

test('the style sheet: a header that does not stick is static, and the old workspace rule is gone', () => {
  const css = fs.readFileSync('src/theme/app.css', 'utf8');
  assert.ok(css.includes('.mst-page-head[data-stick="false"] { position: static; }'));
  assert.ok(css.includes('.mst-page-head {\n  position: sticky;'), 'the header still sticks by default');
  assert.doesNotMatch(css, /\.mst-review-workspace \.mst-page-head \{ position: static; \}/);
});

test("the review card's scroll margin clears the bar from 1200 px: 128 px, and 96 px below it", () => {
  const css = fs.readFileSync('src/components/review/review.css', 'utf8');
  const margin = (rule) => rule.match(/scroll-margin-top: (\d+)px/)?.[1];
  assert.equal(margin(css.match(/\.mst-rv-card \{[^}]*\}/)[0]), '96', 'below 1200 px the header scrolls away');
  const wide = css.match(/@media \(min-width: 1200px\) \{\s*\.mst-rv-card \{([^}]*)\}\s*\}/);
  assert.ok(wide, 'from 1200 px the card has a margin of its own');
  // the bar ends at 112 px, or 86 px once condensed: at 128 px the card is clear of it either way
  assert.equal(margin(wide[1]), '128');
  const header = fs.readFileSync('src/components/review/ReviewHeader.jsx', 'utf8');
  assert.ok(header.includes('stickFrom = 1200,'), 'the same width the header starts to stick at, by default');
  assert.ok(header.includes('useMediaQuery(`(min-width:${stickFrom}px)`)'));
});

test('the assessment review header sticks from 1440 px, where its actions fit on one row', () => {
  const page = fs.readFileSync('src/pages/assessments/AssessmentReviewPage.jsx', 'utf8');
  assert.ok(page.includes('const STICK_FROM = 1440;'));
  assert.ok(page.includes('stickFrom={STICK_FROM}'));
});
