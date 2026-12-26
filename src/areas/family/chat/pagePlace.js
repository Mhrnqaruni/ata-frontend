// The page beside the chat (follow-up 2, K9): where a press on it closes the chat, and how it keeps its place while its column
// makes room. No React in here.
// Area: family

const HOLDS = 320; // ms: a little longer than the movement (chat.css)

const topOf = (element) => element.getBoundingClientRect().top;

/** The first piece of the page that's in sight. */
export const firstInSight = (page) =>
  [...page.querySelectorAll('main :is(h1, h2, p, .pa-card, .pa-btn, .rs-q)')].find(
    (one) => one.getBoundingClientRect().bottom > 0 && topOf(one) >= 0
  );

/** Keeps it at its height while the lines of a narrower column break anew. */
export function holdStill(element) {
  if (!element) return;
  const top = topOf(element);
  const end = performance.now() + HOLDS;
  const give = () => {
    if (!element.isConnected) return;
    window.scrollBy(0, topOf(element) - top);
    if (performance.now() < end) requestAnimationFrame(give);
  };
  requestAnimationFrame(give);
}

/** Brings the question that the chat is about now into the middle of the page beside it, and gives its button. */
export function goToNow(page) {
  const now = page.querySelector('.rs-q[data-now]:not([hidden])');
  if (!now) return undefined;
  const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  now.scrollIntoView({
    block: now.offsetHeight < window.innerHeight ? 'center' : 'start',
    behavior: isStill ? 'auto' : 'smooth',
  });
  return [...now.querySelectorAll('[data-mst="ask-one"]')].find((button) => button.offsetParent);
}

// Whatever does something when it's pressed, holds something to read, or lies over the page.
const TAKEN = `a, button, input, textarea, select, label, summary, details, li, svg, img, .pa-card, .pa-say, .katex, .pa-sum,
  .pa-frac, .pa-foot, .pa-big-idea, .pa-read, .pa-chat, .MuiModal-root`;

// Whether the press is on the words of this very element, and not beside them.
const isOnWords = (element, x, y) =>
  [...element.childNodes].some((node) => {
    if (node.nodeType !== Node.TEXT_NODE) return false;
    const range = document.createRange();
    range.selectNodeContents(node);
    return [...range.getClientRects()].some(
      ({ left, right, top, bottom }) => x >= left && x <= right && y >= top && y <= bottom
    );
  });

const isMarking = () => window.getSelection()?.isCollapsed === false;

/** Calls `press` after a press on nothing: down and up at one place, and no text is marked. Gives the function that ends it. */
export function onEmptyPress(press) {
  let from = null;
  const down = ({ target, button, clientX: x, clientY: y }) => {
    const isEmpty = button === 0 && !target.closest?.(TAKEN) && !isOnWords(target, x, y) && !isMarking();
    from = isEmpty ? { x, y } : null;
  };
  const click = ({ clientX, clientY }) => {
    const isOne = from && Math.hypot(clientX - from.x, clientY - from.y) < 10 && !isMarking();
    from = null;
    if (isOne) press();
  };
  document.addEventListener('pointerdown', down);
  document.addEventListener('click', click);
  return () => {
    document.removeEventListener('pointerdown', down);
    document.removeEventListener('click', click);
  };
}
