// Which numbered steps stand in an AI's words (follow-up 3.3b, design C11 "A step has a line of its own"): lines that
// begin "1.", "2.", "3.", or the same after the end of a sentence. Plain function, tested in tests/familySteps.test.mjs.
// Area: family

import { withoutStars } from './sums.js';

// A line that begins with a number, a dot and a space: "2. Add them", but not "2.5 km" or "2.Add".
const LINE = /^(\d{1,2})\.\s+(?=\S)/;
// The same in the middle of a text without line breaks.
const IN_TEXT = /(\d{1,2})\.\s+(?=\S)/g;
// What may stand before such a number there: the end of a sentence; before the first one a colon, too. "e.g." ends none.
const ENDED = /[.!?…]["”’')\]]*\s+$/;
const OPENED = /[.!?…:]["”’')\]]*\s+$/;
const SHORT = /(?:^|[\s(])(?:e\.g|i\.e|vs)\.\s+$/i;

function byLines(text) {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const starts = []; // the line that begins step 1, step 2 …
  lines.forEach((line, at) => {
    const [, number] = line.match(LINE) ?? [];
    if (Number(number) === starts.length + 1) starts.push(at);
  });
  if (starts.length < 2) return null;
  // Lines between two steps belong to the first of them; what follows the last step's line is a paragraph.
  const end = starts.at(-1) + 1;
  const steps = starts.map((from, n) =>
    lines
      .slice(from, starts[n + 1] ?? end)
      .join(' ')
      .replace(LINE, '')
  );
  return { before: lines.slice(0, starts[0]).join('\n'), steps, after: lines.slice(end).join('\n') };
}

function bySentences(text) {
  const found = []; // where each step's number stands, and where its words begin
  for (const match of text.matchAll(IN_TEXT)) {
    if (Number(match[1]) !== found.length + 1) continue;
    const before = text.slice(0, match.index);
    if (before && (!(found.length ? ENDED : OPENED).test(before) || SHORT.test(before))) continue;
    found.push({ at: match.index, from: match.index + match[0].length });
  }
  if (found.length < 2) return null;
  const steps = found.map(({ from }, n) => text.slice(from, found[n + 1]?.at).trim());
  return { before: text.slice(0, found[0].at).trim(), steps, after: '' };
}

/**
 * { before, steps, after } when `text` holds at least two steps numbered from 1 on; else null. `before` and `after` are
 * the words that stay a paragraph, or ''.
 */
export function findSteps(text) {
  const words = withoutStars(text).trim();
  return words.includes('\n') ? byLines(words) : bySentences(words);
}
