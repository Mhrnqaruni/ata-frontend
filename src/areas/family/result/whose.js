// Whose sheet a homework is (Phase 1.71's follow-up, D80): the AI only reads the names on it, and this compares them with
// the parent's own children, so that the page can ask. Tested in tests/familyWhose.test.mjs.
// Area: family

import { isolated } from '../ui/inSentence.js';

// A name's words in small letters and without accents: "KELLY, José" is "kelly" and "jose".
const wordsOf = (name) =>
  String(name ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .match(/\p{L}+/gu) ?? [];

/**
 * The other child of the family whose first name stands on a sheet, or undefined. A sheet with this child's first name is
 * theirs, "Amelia and Kai", too. A nickname, a friend, another alphabet and a brother with the same first name say nothing.
 */
export function otherChildOn(names, child, children) {
  const [own] = wordsOf(child.displayName);
  const sheets = (names ?? []).map(wordsOf).filter((words) => !words.includes(own));
  const isOn = ([first]) => sheets.some((words) => words.includes(first));
  return children.find(({ id, displayName }) => id !== child.id && isOn(wordsOf(displayName)));
}

/** "The name on this sheet is Kai, not Amelia. Is it the right sheet?", or '' when there's nothing to ask. */
export function askWhose({ result, sourceFiles = [] }, child, children) {
  const other = otherChildOn(result?.names, child, children);
  if (!other) return '';
  const names = `${isolated(other.displayName)}, not ${isolated(child.displayName)}`;
  const sheets = sourceFiles.reduce((sum, { pages = 1 }) => sum + pages, 0);
  return sheets > 1
    ? `One of the sheets says ${names}. Is it the right one?`
    : `The name on this sheet is ${names}. Is it the right sheet?`;
}
