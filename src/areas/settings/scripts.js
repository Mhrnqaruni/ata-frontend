// How many scripts a marking upload counts as (Phase 1.53, SOT-2 and SOT-5.5): one script for each `pages per script` pages of a
// file, rounded up, the same sum the server holds against the allowance. Pure, so it is tested and the wizard and check share it.
// Area: settings

/** Pages in one script until the plan read says otherwise: the owner's setting, 4 to begin with (a paper of 1 to 4 pages is one). */
export const DEFAULT_PAGES_PER_SCRIPT = 4;

const sizeOf = (perScript) => (Number.isFinite(perScript) && perScript >= 1 ? perScript : DEFAULT_PAGES_PER_SCRIPT);

/** The scripts that files with these page counts make: the sum of ceil(pages ÷ size), an unreadable file as one page. */
export const scriptsFor = (pages, perScript) =>
  pages.reduce((sum, count) => sum + Math.ceil(Math.max(1, count ?? 1) / sizeOf(perScript)), 0);

/** Manual marking counts each pupil's pages together: `groups` is a list of page-count lists, one for each pupil. */
export const scriptsForPupils = (groups, perScript) =>
  scriptsFor(
    groups.map((pages) => pages.reduce((total, count) => total + Math.max(1, count ?? 1), 0)),
    perScript
  );

/** The scripts each file makes on its own, in order: papers of 9, 1 and 1 pages make [3, 1, 1] (Phase 1.61, "Grade up to N papers"). */
export const scriptsPerFile = (pages, perScript) => pages.map((count) => scriptsFor([count], perScript));

/** Quick counts the whole upload's pages together (Phase 1.61, D25): ceil(all pages ÷ size), and none with no files. */
export const uploadScripts = (pages, perScript) => (pages.length ? scriptsForPupils([pages], perScript) : 0);
