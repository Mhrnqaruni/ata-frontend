// Display-style fractions for the quiz editor's previews (Phase 1.54 #328): a written \frac becomes \dfrac, so its
// digits are the text's size, not the smaller size KaTeX gives a fraction inside a line. Prose is left as it is.
// Area: platform

import { normalizeMathText } from './mathRenderer.js';

// The formulas parseTextWithMath splits out: $$…$$, $…$, \(…\) and \[…\], with its rules for currency and escapes.
const FORMULA = /(?<!\\)\$\$[\s\S]+?\$\$|(?<![\\$])\$(?!\$)[^$\n]+?\$(?![\d$])|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\]/g;
// \frac alone: not \dfrac, \tfrac or \cfrac, not a longer name, and not behind an escaped backslash.
const FRAC = /(?<!\\)\\frac(?![A-Za-z])/g;

/**
 * `text` with the \frac inside its formulas written as \dfrac. A fraction that mathjs builds from "3/4" isn't written
 * in the text, so it keeps today's size. A text with no \frac comes back as it is.
 */
export function toDisplayFractions(text) {
  if (typeof text !== 'string' || !text.includes('\\frac')) return text;
  // A bare formula, which parseTextWithMath would wrap in $, is wrapped first, so it is a formula here too.
  return normalizeMathText(text).replace(FORMULA, (formula) => formula.replace(FRAC, '\\dfrac'));
}
