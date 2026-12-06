// What the Library page and the import picker work out about files, with no UI (design §3.3, §5): which list to ask for,
// how a file reads in a row, what can be done with it, and what an upload or a refusal says. Pure, so tested.
// Area: shared_library

import { formatDay } from '../../utils/dates';
import { EXTENSION_KINDS, LIMITS, extensionOf } from '../../services/sharedLibraryService';
import { codeWords } from '../organizations/orgWords';
import { ADD, KIND_WORDS, LIBRARY } from './words';

export const TABS = { mine: 'mine', shared: 'shared' };
/** Rows shown before "Show more" (design §4). */
export const PAGE_SIZE = 50;

/** The tab the address (?tab=shared) asks for: My files unless it says Shared with me. */
export const fileTab = (search) => (search.get('tab') === TABS.shared ? TABS.shared : TABS.mine);

/** The list a tab asks the server for. An admin's Shared with me is the same list as everyone's (design.md §7: no view=all screen). */
export const viewFor = (tab) => (tab === TABS.mine ? 'mine' : 'shared');

// ── How a file reads ─────────────────────────────────────────────────────────────────────────────

/** "18.4 MB", "120 KB" or "900 B": the size with one decimal from a megabyte up (1,024 to the unit, as the 50 MB cap is). */
export function sizeText(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '';
  const kilobytes = Math.round(bytes / 1024);
  if (bytes < 1024) return `${bytes} B`;
  return kilobytes < 1024 ? `${kilobytes} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** The small line under a name: "PDF · 214 pages · 18.4 MB", "Word · 120 KB", "Picture · 2.3 MB". */
export function metaLine(file) {
  const parts = [KIND_WORDS[file.kind] ?? 'File'];
  if (file.kind === 'pdf' && file.pageCount) parts.push(LIBRARY.pages(file.pageCount));
  if (file.sizeBytes !== null) parts.push(sizeText(file.sizeBytes));
  return parts.join(' · ');
}

/** Who can see it, for every row: "All teachers", the one teacher's name, "3 teachers", or "Only you" (design.md §3.3). */
export function whoCanSeeText(file) {
  const { kind, people } = file.share;
  if (kind === 'everyone') return LIBRARY.allTeachers;
  if (kind !== 'people') return LIBRARY.onlyYou;
  return people.length === 1 ? people[0].name : LIBRARY.teachers(people.length);
}

/** The names a tooltip lists for "3 teachers", or '' when there is nothing to list. */
export const sharedWithNames = (file) =>
  file.share.kind === 'people' ? file.share.people.map((person) => person.name).join(', ') : '';

/** Who owns it, as a row says it: "You", "Jo Patel" or "Jo Patel (left)". */
export const ownerText = (file) =>
  file.mine ? LIBRARY.you : file.ownerLeft ? LIBRARY.left(file.ownerName) : file.ownerName;

/**
 * The second line of a row by the table's layout (wide, narrow or phone): the file's own facts where the columns carry
 * who and when, and who or what it is shared with and the date on a phone (design §3.3).
 */
export function secondLine(file, { layout, tab, now = new Date() }) {
  const day = formatDay(file.createdAt, { now });
  if (layout === 'wide') return metaLine(file);
  if (layout === 'narrow') return [metaLine(file), day].filter(Boolean).join(' · ');
  return [tab === TABS.mine ? whoCanSeeText(file) : ownerText(file), day].filter(Boolean).join(' · ');
}

// ── What can be done with it ─────────────────────────────────────────────────────────────────────

/** PDFs and pictures open in a browser tab; Word and PowerPoint download, because browsers can't show them. */
export const opensInTab = (file) => file.kind === 'pdf' || file.kind === 'picture';

/** Only PDFs and pictures can be imported into a quiz (SOT-4): Word and PowerPoint are stored and opened only. */
export const canImport = (file) => file.kind === 'pdf' || file.kind === 'picture';

/** The owner, or an admin, may share and delete a file. */
export const canManage = (file, isAdmin) => file.mine || Boolean(isAdmin);

/** A row's ⋯ menu: Share… and Delete for what the teacher manages, and no menu at all for the rest. */
export const menuItems = (file, isAdmin) => (canManage(file, isAdmin) ? ['share', 'delete'] : []);

const withoutControls = (text) => Array.from(text, (char) => (char.charCodeAt(0) < 32 ? '' : char)).join('');

/** The name a downloaded file gets: the library name cleaned, with the extension its kind has (as the server names it). */
export function downloadName(file) {
  const own = extensionOf(file.filename);
  const picture = file.contentType === 'image/png' ? 'png' : 'jpg';
  const fallback = { pdf: 'pdf', word: 'docx', powerpoint: 'pptx', picture }[file.kind] ?? 'bin';
  const extension = EXTENSION_KINDS[own] === file.kind ? own : fallback;
  const base =
    withoutControls(String(file.name ?? ''))
      .replace(/[\\/:*?"<>|]/g, '-')
      .replace(/\s+/g, ' ')
      .replace(/^[\s.]+|[\s.]+$/g, '')
      .slice(0, 120) || 'file';
  return base.toLowerCase().endsWith(`.${extension}`) ? base : `${base}.${extension}`;
}

// ── Lists ────────────────────────────────────────────────────────────────────────────────────────

/** Newest first, by the date added. */
export const newestFirst = (files) =>
  [...files].sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));

/** Shared with me holds only what others own: an admin's list can carry their own files too. */
export const othersOnly = (files) => files.filter((file) => !file.mine);

/** The files whose name or owner has every word of the search in it, in any case; no search keeps them all. */
export function filterFiles(files, text) {
  const words = String(text ?? '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return files;
  return files.filter((file) => {
    const haystack = `${file.name} ${file.ownerName}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

/**
 * The import picker's files: the teacher's own and what's shared with them, each once. The ones that can be imported come
 * first, then Word and PowerPoint (shown, but not pickable), each group newest first (design.md §3.4).
 */
export function pickerFiles(mine, shared) {
  const byId = new Map();
  for (const file of [...(mine ?? []), ...(shared ?? [])]) if (!byId.has(file.id)) byId.set(file.id, file);
  const newest = newestFirst([...byId.values()]);
  return [...newest.filter(canImport), ...newest.filter((file) => !canImport(file))];
}

/** A picker row's line: "214 pages · Jo Patel · 22 Nov", or "You · 20 Nov" (the page count shows when it's known). */
export function pickerLine(file, now = new Date()) {
  const pages = file.kind === 'pdf' && file.pageCount ? LIBRARY.pages(file.pageCount) : null;
  return [pages, ownerText(file), formatDay(file.createdAt, { now })].filter(Boolean).join(' · ');
}

// ── Adding a file ────────────────────────────────────────────────────────────────────────────────

/**
 * What's wrong with a file the teacher chose, before it's sent: 'type' (not PDF, Word, PowerPoint, JPG or PNG) or 'size'
 * (over 50 MB), else null. The server checks again, by the file's own bytes.
 */
export function checkUpload(file) {
  if (!EXTENSION_KINDS[extensionOf(file?.name)]) return 'type';
  return file.size > LIMITS.fileBytes ? 'size' : null;
}

/** A library name from a file name: without its extension, in at most 120 characters (the server's limit). */
export const libraryName = (filename) =>
  String(filename ?? '')
    .replace(/\.[a-z0-9]+$/i, '')
    .trim()
    .slice(0, 120) || 'File';

/** The teacher's words for an upload that was refused (service's refusalOf says why): 'type', 'size', 'full' or 'disk'. */
export function uploadWords(reason) {
  return { type: ADD.wrongType, size: ADD.tooBig, full: ADD.full, disk: ADD.diskLow }[reason] ?? ADD.failed;
}

/**
 * The words for any other refused call (sharing, deleting): the file gone ("This file is no longer shared."), only
 * admins, else `fallback`. A teacher who left is the Share dialog's own line (RECIPIENTS_INVALID).
 */
export function refusalWords(reason, fallback) {
  const words = { gone: LIBRARY.gone, admin: codeWords('ADMIN_ONLY') };
  return words[reason] ?? fallback;
}
