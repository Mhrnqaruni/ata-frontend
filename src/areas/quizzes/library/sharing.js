// Sharing quizzes with an organisation, with no UI (Phase 1.51 S5.2; Phase 1.52 S4.1; design §3.7): the tabs, a row's menu
// item, the Shared chip, the colleagues' list, and what a refused call says. Pure, so tested.
// Area: quizzes

import { formatDay } from '../../../utils/dates';
import { codeWords } from '../../organizations/orgWords';
import { readSharedWith, whoHasIt } from '../../organizations/share/shareRules';
import { SHARE } from '../../organizations/share/shareWords';
import { isUntitled } from '../untitled';
import { SHARING } from './sharingWords';

export const TABS = { mine: 'mine', shared: 'shared' };

/**
 * Where the teacher works, as the quiz list needs it, from the shell's space (useSpace()): the organisation they're in
 * ({ id, name }, or null), whether this tab works in it (the tabs, the chip and Share exist only there), and whether
 * they administer it.
 */
export function sharingContext(shell) {
  const organization = shell?.organization?.id ? { id: shell.organization.id, name: shell.organization.name } : null;
  const inOrganization = Boolean(organization) && shell.space?.id === organization.id;
  return { organization, inOrganization, isAdmin: inOrganization && Boolean(shell.isAdmin) };
}

/** The tab the address (?tab=shared) asks for. Only an organisation has the second one: Personal never changes. */
export const libraryTab = (search, inOrganization) =>
  inOrganization && search.get('tab') === TABS.shared ? TABS.shared : TABS.mine;

/**
 * The classes Make a copy starts with: a quiz of the teacher's own keeps its classes, but a colleague's shared quiz
 * starts with none, because its classes are another teacher's and the copy lands without them (plan check 9b, SOT-7 Q59).
 */
export const copyStartClasses = (quiz, shared) => (shared ? [] : quiz.classes || []);

/** Whether the colleagues in the organisation can see this quiz of the teacher's (the library row's `shared_at`). */
export const isShared = (quiz) => Boolean(quiz?.shared_at || quiz?.shared_with);

/**
 * The Shared chip of one of the teacher's own quizzes: { label, tip } with its tooltip naming who has it, or null when
 * it isn't shared. `organization` is { name }.
 */
export const sharedChip = (quiz, organization) =>
  isShared(quiz) ? { label: SHARE.chip, tip: whoHasIt(readSharedWith(quiz.shared_with), organization.name) } : null;

/**
 * The ⋯ menu item sharing adds after Make a copy, for one row: in an organisation Share… (which also changes who has it
 * and stops sharing); in Personal, for a teacher who is in an organisation, Copy to ⟨Org⟩. An archived quiz, or one with
 * no questions, can't be shared or copied there, so it has neither: a control that can only refuse is worse than none.
 * One without a title isn't shared until it has one; its copy in ⟨Org⟩ is an untitled draft again, so it may go there.
 */
export function sharingItems(quiz, { organization, inOrganization } = {}) {
  if (!organization || quiz.archived_at || quiz.question_count === 0) return [];
  if (inOrganization && isUntitled(quiz) && !isShared(quiz)) return []; // a shared one can still be stopped
  return [inOrganization ? 'share' : 'copyToOrg'];
}

/** The ⋯ menu's label for a sharing item, with the organisation's name. */
export const sharingLabel = (action, orgName) =>
  ({ share: () => SHARE.menu, copyToOrg: SHARING.copyToOrg })[action](orgName);

/**
 * The colleagues' shared quizzes as the app holds them (GET /api/quiz-library/shared, { items }, SOT-7). The server
 * sends colleagues' quizzes only, newest share first: the teacher's own stay in My quizzes with their chip.
 */
export function readShared(data) {
  return (data?.items ?? []).map((row) => ({
    id: row.id,
    title: String(row.title ?? ''),
    questionCount: Number.isInteger(row.question_count) ? row.question_count : null,
    sharedBy: String(row.shared_by_name ?? ''),
    sharedById: row.shared_by_id ?? null, // the owner's id, when the server says it: the Share dialog leaves them out
    sharedByLeft: Boolean(row.shared_by_left),
    sharedWith: readSharedWith(row.shared_with),
    sharedAt: row.shared_at ?? null,
    updatedAt: row.updated_at ?? null,
  }));
}

/** "Jo Patel", or "Ana Diaz (left)" when the sharer is no longer in the organisation (design §3.7). */
export const sharedByText = (row) => (row.sharedByLeft ? SHARING.left(row.sharedBy) : row.sharedBy);

/**
 * The small line under a shared quiz's title: "20 questions", and where the table has no column for them "Edited
 * yesterday" and, on a phone, who shared it. `layout` is the library's: wide, narrow or phone.
 */
export function sharedMeta(row, layout, now = new Date()) {
  const day = formatDay(row.updatedAt, { now });
  const edited = day === 'Today' || day === 'Yesterday' ? day.toLowerCase() : day;
  return [
    layout === 'phone' ? sharedByText(row) : null,
    row.questionCount === null ? null : SHARING.questions(row.questionCount),
    layout === 'wide' ? null : SHARING.editedOn(edited),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** The rows whose title or sharer's name has the search's words in it, in any case; no search keeps them all. */
export function filterShared(rows, text) {
  const words = String(text ?? '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return rows;
  return rows.filter((row) => {
    const haystack = `${row.title} ${row.sharedBy}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

/** A copy refused because the quiz isn't shared any more (QUIZ_NOT_SHARED): it was stopped, archived or deleted meanwhile. */
export const isGone = (error) => error?.data?.code === 'QUIZ_NOT_SHARED';

const REFUSALS = {
  QUIZ_ARCHIVED: SHARING.archived,
  QUIZ_EMPTY: SHARING.empty,
  NOT_IN_ORGANIZATION: SHARING.notInOrganization,
  QUIZ_NOT_SHARED: SHARING.gone,
};

/**
 * What a refused call says (design §3.7), by the server's code; `kind` is 'share', 'unshare' or 'copy'. "Add a question
 * before sharing" doesn't fit a copy, so that one has its own words. Any other refusal keeps the server's own sentence,
 * and the admin-only ones the organisation's words.
 */
export function refusalWords(error, kind) {
  const code = error?.data?.code;
  if (kind === 'copy' && code === 'QUIZ_EMPTY') return SHARING.emptyCopy;
  return REFUSALS[code] ?? codeWords(code, '', error?.message);
}
