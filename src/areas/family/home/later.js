// "Later" on Home (Phase 1.71, design B2): hides one step's card until tomorrow, on this device only. Storage is
// optional: without it the card is just back at the next visit.
// Area: family

import { idOf } from './nextStep.js';

const storeKey = (userId, childId) => `mst.family.later.${userId}.${childId}`;
/** The same thing in the same state is the same step; when something new happens, it's another one. */
export const laterKey = (step) => `${idOf(step)}:${step.row}`;
const dayOf = (now) => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

/** What was put off for this child: { step: the day it was pressed }. */
export function readLater(userId, childId, storage) {
  try {
    const kept = JSON.parse((storage ?? localStorage).getItem(storeKey(userId, childId)));
    return kept && typeof kept === 'object' ? kept : {};
  } catch {
    return {};
  }
}

/** Whether "Later" was pressed on this step today. */
export const isLater = (kept, step, now = new Date()) => kept[laterKey(step)] === dayOf(now);

/** Puts a step off until tomorrow and returns the new list; earlier days' entries are dropped. */
export function putLater(userId, childId, step, { now = new Date(), storage } = {}) {
  const today = dayOf(now);
  const before = Object.entries(readLater(userId, childId, storage)).filter(([, day]) => day === today);
  const kept = { ...Object.fromEntries(before), [laterKey(step)]: today };
  try {
    (storage ?? localStorage).setItem(storeKey(userId, childId), JSON.stringify(kept));
  } catch {
    /* Storage is optional. */
  }
  return kept;
}
