// What a talk keeps in the tab, so that a reload or an accidental Back loses nothing (Phase 1.71, B12): what's half written in
// its field, and the questions that still wait.
// Area: family
//
// The keys begin with mst.family.draft., which signing out removes (services/queryCache).

/**
 * The name of a new talk's draft, by the address's state. A question that came with the address has one of its own, so
 * the field always holds one question with its own files; pressed again, it finds itself.
 */
export const draftOf = (state) =>
  state?.ask ? [state.ask, ...(state.materialIds ?? [])].join('|') : (state?.draft ?? 'new');

/** The address's state once its question is on its way, so that it isn't asked again: the way back stays. */
export const stateAfter = (state) => ({ ...state, ask: undefined, materialIds: undefined, draft: draftOf(state) });

/** What was kept under `key`, or {}. */
export function kept(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key)) ?? {};
  } catch {
    return {};
  }
}

/** Keeps `value`; null forgets what was there. */
export function keep(key, value) {
  try {
    if (value) sessionStorage.setItem(key, JSON.stringify(value));
    else sessionStorage.removeItem(key);
  } catch {
    /* Storage is optional: the words stay on the page. */
  }
}
