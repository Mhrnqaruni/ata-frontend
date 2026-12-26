// Where a formula begins and ends in a text, for the teachers' side and the parents': $$…$$, $…$, \(…\) and \[…\], in this
// order. A written dollar, "\$", never begins or ends one, a price like $5 neither; in words it's shown as "$".
// Area: platform

import { pattern } from './oldPhones.js';

/** Formulas between dollars: [1] is what stands in $$…$$, [2] in $…$. */
export const DOLLAR_FORMULA = pattern(
  () => /(?<!\\)\$\$([\s\S]+?)\$\$|(?<![\\$])\$(?!\$)((?:\\[^\n]|[^$\\\n])+?)\$(?![\d$])/g,
  () => /\$\$([\s\S]+?)\$\$|\$(?!\$)((?:\\[^\n]|[^$\\\n])+?)\$(?![\d$])/g
);

const BRACKETS = /\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\]/;
/** The same, and [3] for \(…\) and [4] for \[…\]. */
export const FORMULA = new RegExp(`${DOLLAR_FORMULA.source}|${BRACKETS.source}`, 'g');

/** Words outside of a formula: "\$11.30" is $11.30. */
export const plainDollars = (words) => words.replace(/\\\$/g, '$');

/** For a reader of Markdown, which ends a formula at every dollar: one inside gets its name. */
export const namedDollars = (text) =>
  text.replace(DOLLAR_FORMULA, (formula) => formula.replace(/\\\$/g, '\\text{\\textdollar}'));
