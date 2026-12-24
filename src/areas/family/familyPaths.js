// Every parent-mode address, built in one place (C-1): a child's page, a section, a result, a talk, and the address an
// old one has now.
// Area: family

import { JOIN_PATH } from '../organizations/paths.js';

const CHILD_PATH = /^\/family\/children\/([^/?#]+)/;

function decoded(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return '';
  }
}

/** A family address. `section` is a section's address segment ('notebook', 'quizzes'…); none is the child's page. */
export function familyPath(childId, section = '', activityId = '', { chat } = {}) {
  if (!childId) return '/family';
  const parts = ['/family/children', encodeURIComponent(childId)];
  if (section) parts.push(section);
  if (activityId) parts.push(encodeURIComponent(activityId));
  return parts.join('/') + (chat ? `?chat=${encodeURIComponent(chat)}` : '');
}

/** A child's own page in Settings, and the pages under it ('hard', 'subjects'). */
export function childSettingsPath(childId, page = '') {
  const path = `/family/settings/children/${encodeURIComponent(childId)}`;
  return page ? `${path}/${page}` : path;
}

const SEGMENTS = {
  homework: 'homework',
  quiz: 'quizzes',
  test: 'tests',
  flashcards: 'flashcards',
  story: 'stories',
  mindmap: 'mind-maps',
  explanation: 'notebook/explanations',
};

/** The address of one row of Home or of the child's work, by the kind the server names; a question is its talk. */
export function itemPath(childId, kind, id) {
  if (kind === 'question') return familyPath(childId, 'ask', id);
  return familyPath(childId, SEGMENTS[kind] ?? 'work', SEGMENTS[kind] ? id : '');
}

/** The child id in a family address, or '' outside one. */
export function childOf(pathname) {
  const match = CHILD_PATH.exec(pathname || '');
  return match ? decoded(match[1]) : '';
}

/** A family address's section segment ('notebook', 'quizzes'…): the first one after the child's id; '' for the child. */
export function segmentOf(pathname) {
  return (pathname || '').replace(/^\/family\/children\/[^/?#]+\/?/, '').split(/[/?#]/)[0];
}

/** Where the child switcher goes (C-1): the same section for the other child, without a result id or a chat. */
export function switchPath(pathname, childId) {
  return familyPath(childId, segmentOf(pathname));
}

/** The new address of an old-style link (/family?child=…&chat=…): that talk, or the child's Home. */
export function oldLinkPath(search) {
  const params = new URLSearchParams(search);
  const child = params.get('child');
  if (!child) return '';
  const chat = params.get('chat');
  return chat ? familyPath(child, 'ask', chat) : familyPath(child);
}

/**
 * A link that's safe to open after sign-in (C-16): a same-site /family path, kept with its query, or exactly the
 * invite page, with nothing after it (Phase 1.51, SOT-5); '' otherwise.
 */
export function safeFamilyReturn(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '';
  let url;
  try {
    url = new URL(value, 'https://mst.invalid');
  } catch {
    return '';
  }
  if (url.origin !== 'https://mst.invalid') return '';
  if (url.pathname === JOIN_PATH) return JOIN_PATH;
  // Read after the URL's own clean-up, so '/family/../classes' can't pass as a family path.
  const family = url.pathname === '/family' || url.pathname.startsWith('/family/');
  return family ? url.pathname + url.search : '';
}

const OLD_LISTS = ['homework', 'activities', 'quizzes', 'flashcards', 'mind-maps', 'stories', 'profile'];

/**
 * The address an old one has now (design B15), or null when it's a page of today: the old lists and the profile are the
 * child's work, the Notebook is Ask, and an old window's address opens the page that does its job.
 */
export function oldAddress(pathname, search = '') {
  const childId = childOf(pathname);
  if (!childId) return null;
  const rest = pathname.replace(CHILD_PATH, '').replace(/^\/|\/$/g, '');
  const params = new URLSearchParams(search);
  const dialog = params.get('dialog') ?? '';
  if (dialog.startsWith('make-')) return familyPath(childId, 'practise');
  if (['check', 'upload', 'add-pages'].includes(dialog) && !rest.includes('/')) return familyPath(childId);
  if (['edit-child', 'remove-child'].includes(dialog)) return childSettingsPath(childId);
  if (rest === 'notebook') return familyPath(childId, 'ask', params.get('chat') ?? '');
  if (OLD_LISTS.includes(rest)) return familyPath(childId, 'work');
  return dialog && !rest ? familyPath(childId) : null;
}
