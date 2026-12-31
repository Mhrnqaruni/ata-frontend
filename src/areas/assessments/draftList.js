// The Assessments grid as one list (Phase 1.64, SOT-3, T-C3): the drafts among the assessments, newest first, through the
// page's filters. A draft is there from its name on (Phase 1.73, W2), also while its paper is on the way or being read.
// Area: assessments

/** The Status filter's choice that shows only drafts. It comes first in the filter's list (design §3.1). */
export const DRAFT = 'Draft';

/** When a draft last changed. A server from before Phase 1.73 doesn't say it: then its last save, or when it was read. */
export const changedAt = (draft) => draft.changedAt || draft.savedAt || draft.readAt;

/** Where a draft opens: at the reading that runs for it, if one does, so what's typed there is never thrown away. */
export const draftPath = (draft) => `/assessments/new?analysisId=${encodeURIComponent(draft.openId || draft.id)}`;

/**
 * The drafts with the papers that are still on the way from this tab (sendingPapers.js), which the server can't know:
 * such a draft is 'sending'. A paper without a draft (it couldn't be named) has a card of its own, `onlyHere`.
 */
export function withPapers(drafts, papers) {
  const cards = [...drafts];
  for (const paper of papers) {
    // A marking that is tried again is no draft; and what the server lists already, it has.
    if (paper.retry || cards.some((card) => card.id === paper.id || card.openId === paper.id)) continue;
    const place = cards.findIndex((card) => card.id === paper.draftId);
    if (place >= 0) cards[place] = { ...cards[place], state: 'sending', openId: undefined };
    else
      cards.push({ id: paper.id, assessmentName: paper.name, state: 'sending', changedAt: paper.at, onlyHere: true });
  }
  return cards;
}

const dateOf = (item) => Date.parse(item.draft ? changedAt(item) : item.createdAt) || 0;

/**
 * The grid's cards, newest first, with each draft as `{ ...draft, draft: true }`. Search matches a name and class,
 * for a draft as for an assessment (D35). The Status filter's Draft shows only drafts, and any other status hides
 * them; so does a focused assessment (opened from a link).
 * @param {object[]} assessments - the list's assessments, newest first (GET /api/assessments)
 * @param {object[]} drafts - the open drafts (GET /api/assessment-analyses)
 * @param {{ search?: string, status?: string, focus?: string|null }} [filters] - the page's filters
 * @returns {object[]}
 */
export function gridItems(assessments, drafts, { search = '', status = '', focus = null } = {}) {
  if (focus) return assessments.filter((job) => job.id === focus);
  const words = search.trim().toLocaleLowerCase();
  const found = (item) => `${item.assessmentName} ${item.className || ''}`.toLocaleLowerCase().includes(words);
  const shownDrafts = !status || status === DRAFT ? drafts.map((row) => ({ ...row, draft: true })) : [];
  const shownJobs = assessments.filter((job) => !status || job.status === status);
  return [...shownDrafts, ...shownJobs].filter(found).sort((a, b) => dateOf(b) - dateOf(a));
}

/** Whether the grid has anything to show: drafts count, so a teacher with only drafts sees them, not the empty state. */
export const hasWork = (assessments, drafts) => assessments.length + drafts.length > 0;

/**
 * What stands in the grid's place while it has nothing to show: 'loading' until every list has answered, so nobody who
 * has work reads "Create your first assessment" (Phase 1.73, trap 7); 'first', that offer, when all are empty; or ''
 * when a list didn't load (its notice says so) or only a Quick assessment is there, above the grid.
 * @param {object[]} queries - the assessments', the drafts' and Quick's
 */
export function withoutCards(queries) {
  if (queries.some((query) => query.data === undefined && query.error)) return '';
  if (queries.some((query) => query.data === undefined)) return 'loading';
  return queries.some((query) => query.data.length) ? '' : 'first';
}
