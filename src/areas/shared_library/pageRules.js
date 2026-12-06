// The pages of an import from the library (Phase 1.52 design §3.4, SOT-4), with no UI: at most 20 pages of a PDF at a
// time, so a long file needs a range, and the range is checked as the teacher types. Pure, so tested.
// Area: shared_library

import { LIMITS } from '../../services/sharedLibraryService';
import { PICK } from './importWords';

/** The most pages one import reads (the server refuses more with TOO_MANY_PAGES). */
export const PAGE_CAP = LIMITS.importPages;

/** A PDF of more than 20 pages must name its pages (the server asks with PAGES_REQUIRED); a shorter one is read whole. */
export const needsRange = (pageCount) => Number.isInteger(pageCount) && pageCount > PAGE_CAP;

const wholeNumber = (text) => (/^\d{1,6}$/.test(String(text ?? '').trim()) ? Number(String(text).trim()) : null);

/**
 * What the two boxes make: { first, last, count, problem }. `problem` is null when the range is fine, 'empty' (a box is
 * blank or isn't a number), 'outside' (page 0, or past the file's last page), 'order' (the last page before the first)
 * or 'over' (more than 20 pages). `pageCount` is the file's, or null when it isn't known.
 */
export function rangeState({ from, to }, pageCount) {
  const first = wholeNumber(from);
  const last = wholeNumber(to);
  if (first === null || last === null) return { first, last, count: 0, problem: 'empty' };
  const count = last - first + 1;
  if (first < 1 || (pageCount && (first > pageCount || last > pageCount))) {
    return { first, last, count: Math.max(count, 0), problem: 'outside' };
  }
  if (last < first) return { first, last, count: 0, problem: 'order' };
  return { first, last, count, problem: count > PAGE_CAP ? 'over' : null };
}

/** The `pages` the server takes, "41-60" or "5" (S3.2: "N" or "N-M", 1-based and inclusive), from a range that's fine. */
export const pagesParam = (state) =>
  state.first === state.last ? String(state.first) : `${state.first}-${state.last}`;

/** The page the file's link opens at: the first page chosen, or 1 until there is a range to follow. */
export const startPage = (state) => (state.problem === null || state.problem === 'over' ? state.first : 1);

/** The line under the boxes, as { text, bad }: "20 pages chosen · up to 20", turning bad when the range can't be imported. */
export function rangeLine(state, pageCount) {
  switch (state.problem) {
    case null:
    case 'over':
      return { text: PICK.chosen(state.count, PAGE_CAP), bad: state.problem === 'over' };
    case 'outside':
      return pageCount ? { text: PICK.outside(pageCount), bad: true } : { text: PICK.empty(PAGE_CAP), bad: true };
    case 'order':
      return { text: PICK.order, bad: true };
    default:
      return { text: PICK.empty(PAGE_CAP), bad: false };
  }
}
