// Every call about organisations (Phase 1.51, SOT-4 to SOT-6): the teacher's spaces, create and rename, the members
// and the invite links. All in this file, so a change in the server's answer is one edit.
// Area: organizations

import api from './api';
import { invalidateTeacher, sessionGeneration } from './queryCache';

/** The server's code beside `detail` (SOT-2, round 3 Q6): 'LAST_ADMIN', 'NAME_INVALID' and the like; '' if none. */
export const codeOf = (error) => error?.response?.data?.code || '';

// The server's owner (or admin) is an admin in the app, and any other role a member.
const readRole = (role) => (role === 'admin' || role === 'owner' ? 'admin' : 'member');

/** An organisation as the app holds it: { id, name, role: 'admin' | 'member' }, or null for none. */
export function readOrganization(data) {
  return data?.id ? { id: data.id, name: String(data.name ?? ''), role: readRole(data.role) } : null;
}

/** The teacher's spaces (SOT-4): Personal's id, their one organisation, if any, and whether they were in one before. */
export const readSpaces = (data) => ({
  personalId: data?.personal?.id ?? null,
  organization: readOrganization(data?.organization),
  wasInOrganization: Boolean(data?.was_in_organization),
});

export const spacesKey = (userId) => ['teacher', sessionGeneration(), userId, 'spaces'];

/** GET /api/spaces never reads the space header, so it answers the same from either space. */
export async function getSpaces({ signal } = {}) {
  const { data } = await api.get('/api/spaces', { signal });
  return readSpaces(data);
}

/** Reads the spaces again: after the teacher's own organisation actions, and when an answer may be old. */
export const refreshSpaces = () => invalidateTeacher(['spaces'], false);
/** Reads the members, the invites and the spaces again, after a change made on the organisation page. */
export const refreshOrganization = () => invalidateTeacher(['organization', 'spaces'], false);

const orgPath = (orgId) => `/api/organizations/${encodeURIComponent(orgId)}`;
const memberPath = (orgId, userId) => `${orgPath(orgId)}/members/${encodeURIComponent(userId)}`;

/** Creates an organisation with the teacher as its admin. */
export async function createOrganization(name) {
  const { data } = await api.post('/api/organizations', { name });
  return readOrganization(data?.organization ?? data);
}

/**
 * Deletes it for everyone (admins only, Phase 1.52): every member's access ends and every link stops, and its data is kept,
 * hidden. `confirmName` is the name typed to confirm; the server says NAME_MISMATCH if it isn't the name. Answers 204.
 */
export const deleteOrganization = (orgId, confirmName) =>
  api.delete(orgPath(orgId), { data: { confirm_name: confirmName } });

/** Renames it (admins only): the organisation as it is now. */
export async function renameOrganization(orgId, name) {
  const { data } = await api.patch(orgPath(orgId), { name });
  return readOrganization(data);
}

// ── Members (SOT-6) ──────────────────────────────────────────────────────────────────────────────

const readMember = (row) => ({
  id: row.user_id ?? row.id,
  name: String(row.name ?? ''),
  email: String(row.email ?? ''),
  role: readRole(row.role),
  joinedAt: row.joined_at ?? null,
  isYou: Boolean(row.is_you),
  waitingInvites: Number.isInteger(row.waiting_invites) ? row.waiting_invites : null, // null: the server doesn't say
});

/**
 * An admin gets every member ({ admin: true, members }), and any other member only the admins' names
 * ({ admin: false, admins }), with no emails (SOT-6, D4). The reply says which it is (`view`, or else its own shape),
 * so a role that's gone stale can't show the wrong view.
 */
export function readMembers(data) {
  const list = Array.isArray(data) ? data : (data?.members ?? data?.admins ?? []);
  const full = list.some((row) => row && typeof row === 'object' && ('email' in row || 'user_id' in row));
  if (data?.view === 'admin' || (data?.view !== 'member' && full))
    return { admin: true, members: list.map(readMember) };
  const names = list.map((row) => (typeof row === 'string' ? row : String(row?.name ?? '')));
  return { admin: false, admins: names.filter(Boolean) };
}

export async function getMembers(orgId, { signal } = {}) {
  const { data } = await api.get(`${orgPath(orgId)}/members`, { signal });
  return readMembers(data);
}

// ── Colleagues to share with (Phase 1.52, SOT-2) ────────────────────────────────────────────────

/** A colleague as the Share dialog lists them: { id, name, role }. The server never sends an email with it. */
const readPerson = (row) => ({ id: row?.user_id ?? row?.id, name: String(row?.name ?? ''), role: readRole(row?.role) });

/** Every other active teacher in the organisation, by name, for any member (GET …/people); the caller is left out. */
export async function getPeople(orgId, { signal } = {}) {
  const { data } = await api.get(`${orgPath(orgId)}/people`, { signal });
  return (Array.isArray(data) ? data : []).map(readPerson).filter((person) => person.id);
}

// ── The admin's teacher table and pop-up (Phase 1.52, SOT-6) ─────────────────────────────────────

const count = (value) => (Number.isFinite(value) ? value : 0);
const percent = (value) => (Number.isFinite(value) ? value : null);
// A teacher who is in it is 'active'; any other word is a former teacher, 'removed'.
const statusOf = (value) => (value === undefined || value === 'active' ? 'active' : 'removed');

/**
 * A teacher as the table holds one, with their counts in this organisation only: { id, name, email, role, status:
 * 'active' | 'removed', joinedAt, isYou, classes, pupils, quizzes, assessments, aiCalls }. A former teacher is
 * 'removed' whether they left or were removed: the server can't tell the two apart.
 */
export function readTeacher(row) {
  return {
    id: row?.user_id ?? row?.id,
    name: String(row?.name ?? ''),
    email: String(row?.email ?? ''),
    role: readRole(row?.role),
    status: statusOf(row?.status),
    joinedAt: row?.joined_at ?? null,
    isYou: Boolean(row?.is_you),
    classes: count(row?.classes),
    pupils: count(row?.pupils),
    quizzes: count(row?.quizzes),
    assessments: count(row?.assessments),
    aiCalls: count(row?.ai_calls_30d ?? row?.calls),
  };
}

/** GET …/teachers (admins only): every teacher, those still in first and then the former ones. */
export async function getTeachers(orgId, { signal } = {}) {
  const { data } = await api.get(`${orgPath(orgId)}/teachers`, { signal });
  return (Array.isArray(data) ? data : (data?.teachers ?? [])).map(readTeacher);
}

/**
 * One tab of a teacher's pop-up as the app holds it. overview: { teacher, classes: [{ id, name, pupils }] }; the others
 * { rows, truncated } with, for pupils, { id, name, classes, grade, results }; for quizzes { id, title, runs, average,
 * lastRun }; for assessments { id, title, className, marked, average, date }. A grade or average that is null stays null.
 */
export function readTeacherTab(tab, data) {
  const truncated = Boolean(data?.truncated);
  if (tab === 'overview') {
    const classes = (data?.classes ?? []).map((row) => ({
      id: row.id,
      name: String(row.name ?? ''),
      pupils: count(row.pupils),
    }));
    return { teacher: data?.teacher ? readTeacher(data.teacher) : null, classes, truncated };
  }
  if (tab === 'pupils') {
    const rows = (data?.pupils ?? []).map((row) => ({
      id: row.id,
      name: String(row.name ?? ''),
      classes: (Array.isArray(row.classes) ? row.classes : []).map(String),
      grade: percent(row.overall_grade),
      results: count(row.results),
    }));
    return { rows, truncated };
  }
  if (tab === 'quizzes') {
    const rows = (data?.quizzes ?? []).map((row) => ({
      id: row.id,
      title: String(row.title ?? ''),
      runs: count(row.runs),
      average: percent(row.average_percent),
      lastRun: row.last_run_at ?? null,
    }));
    return { rows, truncated };
  }
  const rows = (data?.assessments ?? []).map((row) => ({
    id: row.id,
    title: String(row.title ?? ''),
    className: String(row.class_name ?? ''),
    marked: count(row.marked),
    average: percent(row.average_percent),
    date: row.created_at ?? null,
  }));
  return { rows, truncated };
}

/** GET …/teachers/{userId}/{tab}: overview, pupils, quizzes or assessments, at most 500 rows (`truncated` says if more). */
export async function getTeacherTab(orgId, userId, tab, { signal } = {}) {
  const { data } = await api.get(`${orgPath(orgId)}/teachers/${encodeURIComponent(userId)}/${tab}`, { signal });
  return readTeacherTab(tab, data);
}

/** `role` is 'admin' or 'member'. A demotion cancels that admin's waiting invite links on the server (SOT-5). */
export const changeRole = (orgId, userId, role) => api.patch(memberPath(orgId, userId), { role });
/** Takes a teacher out at once (admins only); their work stays with the organisation. */
export const removeMember = (orgId, userId) => api.delete(memberPath(orgId, userId));
/** The teacher leaves; the last admin can't (LAST_ADMIN). */
export const leaveOrganization = (orgId) => api.post(`${orgPath(orgId)}/leave`);

// ── Invite links (SOT-5) and their emails (Phase 1.66, SOT-3) ────────────────────────────────────

// An invitation email's state: 'waiting' (sending…), 'sent' or 'failed' (not delivered). The server gives one only for a
// waiting invite with an email while account emails are on; any other answer is none.
const EMAIL_STATES = ['waiting', 'sent', 'failed'];

/**
 * An invite as the list shows it, with a state of waiting, used, expired or cancelled, and (Phase 1.66) the address it was
 * emailed to, when it was last emailed and how that email went; null for each when there's none. It never holds the token.
 */
export const readInvite = (row) => ({
  id: row.id,
  label: String(row.label ?? ''),
  state: row.state,
  createdAt: row.created_at ?? null,
  expiresAt: row.expires_at ?? null,
  usedAt: row.used_at ?? null,
  usedByName: row.used_by_name ?? null,
  usedByLeft: Boolean(row.used_by_left),
  email: row.email ? String(row.email) : null,
  emailedAt: row.emailed_at ?? null,
  emailState: EMAIL_STATES.includes(row.email_state) ? row.email_state : null,
});

// A link just made or sent again: the invite, the bare token (Copy link's) and whether an email was queued.
const readMade = (data) => ({ invite: readInvite(data), token: data.token, emailed: data.emailed === true });

/** The organisation's invites, waiting ones first and then the newest (admins only). */
export async function getInvites(orgId, { signal } = {}) {
  const { data } = await api.get(`${orgPath(orgId)}/invites`, { signal });
  return (Array.isArray(data) ? data : []).map(readInvite);
}

/**
 * Makes a link for one person, and emails it to `email` when that isn't blank (Phase 1.66; a blank one isn't sent). The
 * token comes back this once, and goes to the dialog only, never to a cache. `emailed` is false while emails are off.
 */
export async function createInvite(orgId, label, email = '') {
  const address = String(email ?? '').trim();
  const { data } = await api.post(`${orgPath(orgId)}/invites`, address ? { label, email: address } : { label });
  return readMade(data);
}

export const cancelInvite = (orgId, inviteId) =>
  api.post(`${orgPath(orgId)}/invites/${encodeURIComponent(inviteId)}/cancel`);

/**
 * Emails a waiting invite again (Phase 1.66, SOT-3): a new link for 7 days, and the earlier one stops working at once.
 * Answers as createInvite does, with the new token.
 */
export async function sendInviteAgain(orgId, inviteId) {
  const { data } = await api.post(`${orgPath(orgId)}/invites/${encodeURIComponent(inviteId)}/send-again`);
  return readMade(data);
}

// ── Joining through a link (SOT-5) ───────────────────────────────────────────────────────────────

/**
 * What the public preview says about a link: the organisation, its state, and the expiry while it's waiting. Since
 * Phase 1.66 (SOT-4.1) also who invited them, on every state ('' for no name), and whether the organisation's seats are
 * full; from the email's link with its proof, the address it was sent to ('' otherwise) and whether that address has an
 * account (null when not said).
 */
export const readPreview = (data) => ({
  organizationId: data?.organization_id ?? null,
  organizationName: String(data?.organization_name ?? ''),
  state: data?.state ?? '',
  expiresAt: data?.expires_at ?? null,
  invitedByName: typeof data?.invited_by_name === 'string' ? data.invited_by_name : '',
  invitedEmail: typeof data?.invited_email === 'string' ? data.invited_email : '',
  hasAccount: typeof data?.has_account === 'boolean' ? data.has_account : null,
  seatsFull: data?.seats_full === true,
});

/**
 * The link's preview, with no sign-in. A link that's unknown or broken is { notFound: true } (the same answer for
 * both), and one that couldn't be asked about is { notFound: true, unreachable: true }, which the page doesn't treat
 * as final. The token, and the email's inbox proof when there is one, go in the body only.
 */
export async function previewInvite(token, proof = '', { signal } = {}) {
  try {
    const body = proof ? { token, proof } : { token };
    const { data } = await api.post('/api/organization-invites/preview', body, { signal });
    return readPreview(data);
  } catch (error) {
    if (error?.response?.status === 404) return { notFound: true };
    if (error?.code === 'ERR_CANCELED') throw error;
    return { notFound: true, unreachable: true };
  }
}

/**
 * Joins with the link (any signed-in adult): the organisation, as { id, name, role }. A 402 here is no free seat, which
 * the invite page shows as its own card, so the plan dialog stays shut for it (`mstQuietLimit`, Phase 1.66).
 */
export async function acceptInvite(token) {
  const { data } = await api.post('/api/organization-invites/accept', { token }, { mstQuietLimit: true });
  return readOrganization(data?.organization);
}

/**
 * Sign-up from the invitation's email (Phase 1.66, SOT-5.3), with no sign-in and no code: `details` is register's body
 * ({ fullName, email, password, acceptedTermsVersion }), with the link's token and the email's proof. The account is made
 * for the invited address and joins at once; the answer is the organisation, as accept's. A 402 here is no free seat,
 * which the invite page shows as its card, so it's quiet too.
 */
export async function signUpFromInvite(details, token, proof) {
  const body = { ...details, token, proof };
  const { data } = await api.post('/api/organization-invites/sign-up', body, { mstQuietLimit: true });
  return readOrganization(data?.organization);
}
