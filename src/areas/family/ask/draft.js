// What a talk's field holds, kept in the tab so that a reload or an accidental Back loses nothing (Phase 1.71, B12).
// The keys begin with mst.family.draft., which signing out removes (services/queryCache).
// Area: family

/**
 * The name of a new talk's draft, by the address's state. A question that came with the address has one of its own, so
 * the field always holds one question with its own files; pressed again, it finds itself.
 */
export const draftOf = (state) =>
  state?.ask ? [state.ask, ...(state.materialIds ?? [])].join('|') : (state?.draft ?? 'new');

/** The address's state once its question is on its way, so that it isn't asked again: the way back stays. */
export const stateAfter = (state) => ({ ...state, ask: undefined, materialIds: undefined, draft: draftOf(state) });

/** The files of a draft, by their ids. Before 24 December 2026 it had one: `photo`, or the question's `materialId`. */
export const filesOf = ({ files, photo, pending }) =>
  [].concat(files?.length ? files : photo || pending?.materialIds || pending?.materialId || []);

export function load(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key) || '{}') || {};
  } catch {
    return {};
  }
}

export function save(key, draft) {
  try {
    if (draft && (draft.text || draft.files?.length || draft.pending))
      sessionStorage.setItem(key, JSON.stringify(draft));
    else sessionStorage.removeItem(key);
  } catch {
    /* Storage is optional: the words stay on the page. */
  }
}
