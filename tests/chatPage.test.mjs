// The Assistant page's layout (Phase 1.63 R4, SOT-5): the window's near-bottom maths, what a change of the messages
// does to the scroll, and chatPage.css's rules, all scoped by .mst-chat-page so parent mode and other pages stay put.
// Area: chat
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  followStep,
  isScrolledUp,
  nextScroll,
  NEAR_BOTTOM_PX,
  scrolledUpAfter,
} from '../src/components/chatbot/useStickToBottom.js';

// A 2,000 px page in an 800 px window, read this many px above its bottom.
const above = (px) => ({ scrollTop: 2000 - 800 - px, scrollHeight: 2000, clientHeight: 800 });

test('the reader counts as at the bottom within 100 px of it, as before', () => {
  assert.equal(NEAR_BOTTOM_PX, 100);
  assert.equal(isScrolledUp(above(0)), false);
  assert.equal(isScrolledUp(above(100)), false);
  assert.equal(isScrolledUp(above(101)), true);
  // A page shorter than the window can't be scrolled up.
  assert.equal(isScrolledUp({ scrollTop: 0, scrollHeight: 600, clientHeight: 800 }), false);
});

test('only the reader moving up sets "scrolled up"; the page\'s own scroll down never does', () => {
  const top = (px) => above(px).scrollTop;
  // The reader moves up 300 px: following stops.
  assert.equal(scrolledUpAfter(false, above(300), top(0)), true);
  // The page smooth-scrolls down towards a long new part, still 280 px short of the bottom: following goes on.
  assert.equal(scrolledUpAfter(false, above(280), top(300)), false);
  // Up stays up while the reader is away from the bottom, whichever way they move.
  assert.equal(scrolledUpAfter(true, above(200), top(400)), true);
  // Back near the bottom, it clears.
  assert.equal(scrolledUpAfter(true, above(60), top(200)), false);
});

test('a new message, or another chat opened, goes to the newest message and forgets a scroll up', () => {
  assert.equal(nextScroll({ count: 3, lastCount: 2, busy: false, scrolledUp: true }), 'reset');
  assert.equal(nextScroll({ count: 12, lastCount: 0, busy: false, scrolledUp: false }), 'reset');
  assert.equal(nextScroll({ count: 4, lastCount: 9, busy: false, scrolledUp: true }), 'reset');
});

test('a streaming answer is followed only while the reader is at the bottom', () => {
  assert.equal(nextScroll({ count: 3, lastCount: 3, busy: true, scrolledUp: false }), 'follow');
  assert.equal(nextScroll({ count: 3, lastCount: 3, busy: true, scrolledUp: true }), 'stay');
  assert.equal(nextScroll({ count: 3, lastCount: 3, busy: false, scrolledUp: false }), 'stay');
});

test('a new chat empties the list and stays at the top (SOT-5 test 1: scrollY is 0)', () => {
  assert.equal(nextScroll({ count: 0, lastCount: 8, busy: false, scrolledUp: false }), 'stay');
  assert.equal(nextScroll({ count: 0, lastCount: 0, busy: false, scrolledUp: false }), 'stay');
});

test('the render where an answer ends is followed once more, so a long answer is followed to its end (D41)', () => {
  // One question and its answer, render by render, as useChatWebSocket sends them.
  let last = { count: 2, busy: false };
  const render = (count, busy, scrolledUp = false) => {
    const next = followStep(last, { count, busy, scrolledUp });
    last = next.last;
    return next.step;
  };
  assert.equal(render(3, true), 'reset'); // the question is sent and the assistant thinks
  assert.equal(render(4, true), 'reset'); // the answer's bubble starts
  assert.equal(render(4, true), 'follow'); // its words stream in
  assert.equal(render(4, false), 'follow'); // stream_end: the finished answer, taller on a phone, is followed once more
  assert.equal(render(4, false), 'stay'); // a later change of the messages leaves the page where it is
});

test('a reader who scrolled up during an answer is not moved when it ends (D41)', () => {
  assert.equal(followStep({ count: 4, busy: true }, { count: 4, busy: false, scrolledUp: true }).step, 'stay');
});

// Every selector in a stylesheet, with comments taken out and @media blocks opened.
function selectors(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...text.matchAll(/([^{}]+)\{/g)]
    .map((match) => match[1].trim())
    .filter((selector) => !selector.startsWith('@'))
    .flatMap((selector) => selector.split(',').map((one) => one.trim()));
}

const PAGE = /\.mst-chat-page(?![\w-])/;
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const pageCss = read('../src/components/chatbot/chatPage.css');

test('every rule in chatPage.css is scoped by .mst-chat-page (MA condition 1, design §2)', () => {
  const all = selectors(pageCss);
  assert.ok(all.length > 10, 'the sheet was read');
  for (const selector of all) assert.match(selector, PAGE, selector);
  // Only main and its page box sit outside the page, and only through :has(.mst-chat-page).
  const outside = all.filter((selector) => !selector.startsWith('.mst-chat-page'));
  assert.deepEqual(outside, ['.mst-app-main:has(.mst-chat-page)', '.mst-app-main > :has(> .mst-chat-page)']);
});

test('the height comes from the three scoped rules, with no fixed height left anywhere (design §3.6)', () => {
  const flat = pageCss.replace(/\s+/g, ' ');
  assert.ok(flat.includes('.mst-app-main:has(.mst-chat-page) { padding-bottom: 0; }'));
  assert.ok(
    flat.includes('.mst-app-main > :has(> .mst-chat-page) { flex: 1 0 auto; display: flex; flex-direction: column; }')
  );
  assert.ok(flat.includes('.mst-chat-page:not([data-empty]) { flex: 1; }'));
  assert.doesNotMatch(flat, /dvh/);
  const moved = selectors(read('../src/theme/app.css')).filter((selector) => PAGE.test(selector));
  assert.deepEqual(moved, [], 'app.css keeps no .mst-chat-page rule');
});
