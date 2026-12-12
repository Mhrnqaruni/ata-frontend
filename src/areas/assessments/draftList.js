// The Assessments grid as one list (Phase 1.64, SOT-3, T-C3): the open drafts among the assessments, newest first,
// through the page's filters. A draft's date is its last change (savedAt, else readAt); an assessment's, createdAt.
// Area: assessments

/** The Status filter's choice that shows only drafts. It comes first in the filter's list (design §3.1). */
export const DRAFT = 'Draft';

const dateOf = (item) => Date.parse(item.draft ? item.savedAt || item.readAt : item.createdAt) || 0;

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
