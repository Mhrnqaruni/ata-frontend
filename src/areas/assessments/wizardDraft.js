// The kept set-up (Phase 1.59, SOT-5): this tab's one record of a half-finished New assessment, so a teacher whose
// sign-in ran out comes back to it. Plain functions; the only reader and writer of the record.
// Area: assessments

/** The wizard's address. Sign-in returns only to this exact path; the reading's id comes from the record. */
export const WIZARD_PATH = '/assessments/new';

// One record per tab: { userId, spaceId, analysisId, resultOf, step, config, uploadMode, assessmentName, outsiders,
// savedAt }. sessionStorage goes when the tab closes, so a shared school computer doesn't keep it. Never log it.
const KEY = 'mst.wizard.draft';
const MAX_AGE_MS = 24 * 60 * 60 * 1000; // a set-up is offered for a day (design.md, 18:10)

// Storage is optional: it can be missing or throw (private mode, a full quota). The wizard then has no kept set-up.
function storage() {
  try {
    return globalThis.sessionStorage || null;
  } catch {
    return null;
  }
}

function load() {
  try {
    const record = JSON.parse(storage()?.getItem(KEY) || 'null');
    return record && typeof record === 'object' ? record : null;
  } catch {
    return null;
  }
}

/** Forgets the kept set-up. */
export function clear() {
  try {
    storage()?.removeItem(KEY);
  } catch {
    /* Storage is optional. */
  }
}

/**
 * Keeps the set-up, stamped now. A write that fails removes the old record, so a stale set-up is never offered. A
 * reading's set-up stays in the space it was kept in: a space switch mounts the open wizard again in the new space,
 * and its first save mustn't write over it (QA P2-1).
 */
export function save(draft) {
  const kept = load();
  if (kept && kept.userId === draft.userId && kept.analysisId === draft.analysisId && kept.spaceId !== draft.spaceId) {
    return;
  }
  try {
    storage()?.setItem(KEY, JSON.stringify({ ...draft, savedAt: Date.now() }));
  } catch {
    clear();
  }
}

/**
 * The set-up kept for this teacher in this space, or null. Another account's record, or one older than a day, is
 * dropped; another space's stays for when the teacher goes back to that space.
 */
export function read(userId, spaceId) {
  const record = load();
  if (!record || !userId) return null;
  if (record.userId !== userId || !(Date.now() - record.savedAt < MAX_AGE_MS)) {
    clear();
    return null;
  }
  return record.spaceId === spaceId ? record : null;
}

/** Forgets the kept set-up only if it is for this reading: its restore failed, so it can't come back. */
export function forget(analysisId) {
  if (analysisId && load()?.analysisId === analysisId) clear();
}

/** The wizard's address with the kept reading for this teacher in this space, or '' when none is kept. */
export function returnPath(userId, spaceId) {
  const record = read(userId, spaceId);
  return record?.analysisId ? `${WIZARD_PATH}?analysisId=${encodeURIComponent(record.analysisId)}` : '';
}
