// "Listen": what a box says, as words for a voice (Phase 1.71, design B20). Both voices read the same: player.js has
// the voice, ListenButton.jsx the button.
// Area: family

import { drawnFraction, sumWords, writtenSum } from './sumWords.js';

export { quiet } from './player.js';

// Letters that English doesn't write (Greek ones stand in sums): Urdu's, Polish "ł".
const OTHER_LETTERS = /(?![A-Za-z\u0370-\u03ff\u00b5])\p{L}/u;
// Words of a short line about a sum that isEnglish() doesn't count, "speed = distance ÷ time".
const SUM_ENGLISH =
  /\b(is|are|of|at|for|by|it|be|has|if|one|two|find|work|out|value|round|solve|calculate|per|how|area|speed|distance|time|length|width|height|mass|volume|force|price|cost|total|half)\b/i;
const CHAIN = /\p{L}+(?:\s*→\s*\p{L}+)+/gu; // a food chain's names aren't a sentence

/** Words that are another language's keep their signs, which that language's voice knows. */
function isOther(words) {
  if (isEnglish(words)) return false; // also with a "Zoë" in it
  const some = new Set(
    words
      .replace(CHAIN, ' ')
      .toLowerCase()
      .match(/[a-z]{2,}/g)
  );
  return OTHER_LETTERS.test(words) || (some.size >= 3 && !SUM_ENGLISH.test(words));
}

/**
 * The words of a text as one says them: "3 eighths", "x squared", "blank" for a gap, without quotation marks. `around`
 * is the words without their sums, which tell its language where the page doesn't know it (`english`).
 */
export function sayable(text, around = text, english = !isOther(around)) {
  return sumWords(text.replace(/[“”„"]/g, ' '), english)
    .replace(/\s+/g, ' ')
    .replace(/,(?=\s*(?:[,.;?!]|$))/g, '') // a bracket's comma where a sentence ends anyway
    .replace(/ (?=[,.;:?!)\]])/g, '')
    .replace(/\( /g, '(')
    .trim();
}

/** Only English is read out: an English voice makes nonsense of Polish or Urdu. */
export function isEnglish(text) {
  if (/[^\s\u0020-\u024f\u2000-\u22ff]/.test(text)) return false;
  const words = text.toLowerCase().replace(/’/g, "'");
  const english = new Set(
    words.match(
      /\b(the|and|you|your|with|what|which|how|this|that|these|have|does|did|when|where|why|who|many|much|then|there|from|they|them|show|read|count|look|draw|write|think|tell|ask|together|again|eat|into|pieces|number|numbers|times|would|could|should|because|it's|i'm|let's|don't|we're|you're|multiply|divide|add|adds|adding|subtract|make|makes|left|same|first|each|every|answer|right)\b/g
    ) || []
  ).size; // words that stand in no other language
  const all = new Set(words.match(/\p{L}[\p{L}']*/gu)).size; // each word once, and no numbers: "What is 1/4 + 2/4?"
  return english >= (all < 8 ? 1 : 2);
}

/**
 * The text of a box as a voice is to say it, sums included. What carries `data-unsaid` isn't said. A quiz and a test are
 * English as a whole: they pass `english`.
 */
export function wordsOf(box, english) {
  const without = (selector) => {
    const clone = box.cloneNode(true);
    clone.querySelectorAll(selector).forEach((e) => e.remove());
    return clone;
  };
  const unsaid = '.pa-say-name, .pa-listen, [data-unsaid]';
  const copy = without(unsaid);
  const around = without(`${unsaid}, .katex, .katex-error, .pa-frac`); // without the sums, to tell the language by
  // A formula is said from what was written, which KaTeX keeps beside what it draws: "3⁴", never its letters' "34".
  // (A formula KaTeX couldn't draw is left as it was written.)
  copy.querySelectorAll('.katex, .katex-error').forEach((e) => {
    e.replaceWith(` ${writtenSum((e.querySelector('annotation') ?? e).textContent)} `);
  });
  // a fraction in our own letters, "x-2" over "2" as a whole
  copy.querySelectorAll('.pa-frac').forEach((e) => {
    e.replaceWith(drawnFraction(...[...e.children].map(({ textContent }) => textContent)));
  });
  // in a sum drawn with our letters "15 000" is one number, "15,000", and a minus before a fraction is a minus
  copy.querySelectorAll('.pa-sum').forEach((e) => {
    e.textContent = e.textContent.replace(/(\d) (?=\d{3}(?!\d))/g, '$1,').replace(/-(?=\s*[^\s/]+\/)/g, '−');
  });
  copy.querySelectorAll('[role="img"][aria-label]').forEach((e) => e.replaceWith(` ${e.getAttribute('aria-label')} `));
  copy.querySelectorAll('ol').forEach((list) => {
    [...list.children].forEach((step, n) => step.prepend(`${(list.start ?? 1) + n}. `)); // the number, as it's seen
  });
  copy.querySelectorAll('li, p').forEach((e) => e.textContent.trim() && e.append('. ')); // not a line of the name alone
  copy.querySelectorAll('br, .pa-gap').forEach((e) => e.replaceWith('. '));
  return sayable(copy.textContent, around.textContent, english).replace(/([.?!:;,])(\s*\.)+/g, '$1');
}

/** It can be read out when its words are English. */
export const offer = (box, onChange) => onChange(isEnglish(wordsOf(box)));

/** What a yellow box's "Listen" reads: the box it stands in. */
export const boxWords = (button) => [wordsOf(button.closest('.pa-say'))];

/** What a quiz's and a test's "Listen" reads: the question, then each of its answers. */
export const questionWords = (button) =>
  [...button.closest('.pa-col').querySelectorAll('h1, .pa-option > [dir]')].map((part) => wordsOf(part, true));
