// iPhones and iPads before iOS 16.4 (a 6s or a 7 never gets it) don't know a pattern that looks behind, "(?<!…)": just making
// one is an error there, and the page stays empty. So such a pattern is made here only, with a simpler one beside it.
// Area: platform

/** Whether this browser knows patterns that look behind. */
export const LOOKS_BEHIND = (() => {
  try {
    return Boolean(new RegExp('(?<!a)b'));
  } catch {
    return false;
  }
})();

/** The exact pattern; on an old phone the simpler one. Both as functions, so that only one of them is made. */
export const pattern = (exact, simpler) => (LOOKS_BEHIND ? exact() : simpler());
