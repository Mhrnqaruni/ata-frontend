// The space of the item a page shows (Phase 1.51, S4.5; design §3.1): a teacher can open an item from their other space
// by a direct link. The API client notes each single-item reply that names its space, and one notice in the shell reads it.
// Area: organizations

import { NOTES, SPACES } from './words';

// The single-item replies that make a page: GET /api/<collection>/<id> (a student's has "/transcript" after it, an
// assessment's "/overview"), and what the item is called to the teacher.
const COLLECTIONS = {
  classes: 'class',
  students: 'student',
  quizzes: 'quiz',
  'quiz-sessions': 'quiz',
  'quiz-sp-sessions': 'quiz',
  assessments: 'assessment',
};
const ITEM_URL = /^\/api\/([a-z-]+)\/([^/?#]+)(?:\/(?:transcript|overview))?\/?$/;

/**
 * The item a reply is for, as { kind, workspaceId, pathname }, or null: a GET of one item that says which space it is
 * in, whose id is in the address the teacher is on (so a side read for another page doesn't count).
 */
export function itemFromReply(method, url, data, pathname) {
  if (String(method || 'get').toLowerCase() !== 'get' || typeof data?.workspace_id !== 'string') return null;
  const match = ITEM_URL.exec(String(url || '').split('?')[0]);
  const kind = match && COLLECTIONS[match[1]];
  if (!kind) return null;
  let id = match[2];
  try {
    id = decodeURIComponent(id);
  } catch {
    /* an id that isn't encoded stays as it is */
  }
  return String(pathname).split('/').includes(id) ? { kind, workspaceId: data.workspace_id, pathname } : null;
}

/**
 * What the notice says, or null when there's none: the item is in the other of the teacher's two spaces. `here` is the
 * tab's workspace id (the organisation's, or Personal's). `switchTo` is the space id to pass to switchSpace (null is
 * Personal).
 */
export function noticeFor(item, { here, organization, personalId }) {
  if (!item || !here || item.workspaceId === here) return null;
  const inOrganization = Boolean(organization) && item.workspaceId === organization.id;
  if (!inOrganization && item.workspaceId !== personalId) return null; // not one of this teacher's spaces
  const space = inOrganization ? organization.name : SPACES.personal;
  return {
    text: NOTES.itemIn(item.kind, space),
    button: NOTES.switchTo(space),
    switchTo: inOrganization ? organization.id : null,
  };
}

// ── The page's item, in memory ───────────────────────────────────────────────────────────────────

let current = null;
const listeners = new Set();

export const currentItem = () => current;
export const subscribeItem = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The API client calls this with each successful reply. */
export function noteReply(method, url, data, pathname) {
  const item = itemFromReply(method, url, data, pathname);
  if (!item || (current && current.workspaceId === item.workspaceId && current.pathname === item.pathname)) return;
  current = item;
  listeners.forEach((listener) => listener());
}
