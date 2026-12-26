// Every call about the shared library (Phase 1.52, SOT-3 and SOT-4): its files, their content, who has them and the
// questions the AI makes from a file. All in this file, so a change in the server's answers is one edit.
// Area: shared_library

import api from './api';
import { QUIZ_MAKING_MS } from './waits';

const FILES = '/api/shared-library/files';
const filePath = (fileId) => `${FILES}/${encodeURIComponent(fileId)}`;
const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } };

/** What the server allows (SOT-3, SOT-4): a file's size, the pages of one import and the questions of one quiz. */
export const LIMITS = Object.freeze({ fileBytes: 50 * 1024 * 1024, importPages: 20, quizQuestions: 100 });

// ── What a file is ───────────────────────────────────────────────────────────────────────────────

const KIND_NAMES = {
  pdf: 'pdf',
  word: 'word',
  docx: 'word',
  powerpoint: 'powerpoint',
  pptx: 'powerpoint',
  picture: 'picture',
  image: 'picture',
};
const KIND_TYPES = [
  [/^application\/pdf\b/i, 'pdf'],
  [/wordprocessingml/i, 'word'],
  [/presentationml/i, 'powerpoint'],
  [/^image\/(?:png|jpe?g)\b/i, 'picture'],
];
/** The extensions a library takes, and the kind each is (macro-enabled and old binary Office files aren't among them). */
export const EXTENSION_KINDS = Object.freeze({
  pdf: 'pdf',
  docx: 'word',
  pptx: 'powerpoint',
  jpg: 'picture',
  jpeg: 'picture',
  png: 'picture',
});

/** A file name's extension in lower case, without the dot ('' when it has none). */
export const extensionOf = (filename) => (/\.([a-z0-9]+)$/i.exec(String(filename ?? '')) || [])[1]?.toLowerCase() ?? '';

/** The kind of a file: 'pdf', 'word', 'powerpoint', 'picture', or 'other'. The server's own word wins, then the type, then the extension. */
export function kindFrom({ kind, contentType, filename } = {}) {
  const named = KIND_NAMES[String(kind ?? '').toLowerCase()];
  if (named) return named;
  const typed = KIND_TYPES.find(([pattern]) => pattern.test(String(contentType ?? '')));
  return typed ? typed[1] : (EXTENSION_KINDS[extensionOf(filename)] ?? 'other');
}

const readPeople = (list) =>
  (Array.isArray(list) ? list : [])
    .map((person) => ({ id: person.user_id ?? person.id, name: String(person.name ?? '') }))
    .filter((person) => person.id);

// Who has it: { kind: 'none' | 'people' | 'everyone', people }. Only you is a share with no one in it.
function readShare(row) {
  const kind = row.shared_with?.kind ?? row.share_scope ?? row.scope ?? null;
  if (kind === 'everyone') return { kind: 'everyone', people: [] };
  const people = readPeople(row.shared_with?.people ?? row.recipients);
  return kind === 'people' && people.length ? { kind: 'people', people } : { kind: 'none', people: [] };
}

/** A library file as the app holds it, from one row of the server's list (lane A's File: kind, content_type, page_count…). */
export function readFile(row) {
  const filename = String(row.original_filename ?? row.filename ?? '');
  return {
    id: row.id,
    name: String(row.name ?? filename),
    filename,
    contentType: String(row.content_type ?? ''),
    kind: kindFrom({ kind: row.kind, contentType: row.content_type, filename }),
    sizeBytes: Number.isFinite(row.size_bytes) ? row.size_bytes : null,
    pageCount: Number.isInteger(row.page_count) ? row.page_count : null, // PDFs only
    ownerId: row.owner_user_id ?? row.owner_id ?? null,
    ownerName: String(row.owner_name ?? ''),
    ownerLeft: Boolean(row.owner_left),
    mine: Boolean(row.mine),
    createdAt: row.created_at ?? null,
    share: readShare(row),
  };
}

/** The files of a reply: a bare list or { items }. */
export const readFiles = (data) => (Array.isArray(data) ? data : (data?.items ?? [])).map(readFile);

/**
 * The share a choice makes, as the server takes it. The choice is the Share dialog's { scope: 'none' | 'people' |
 * 'everyone', userIds }; for a file, Only you ('none') is "people" with no one in it (lane A's S3.1).
 */
export const shareBody = ({ scope, userIds = [] }) =>
  scope === 'everyone'
    ? { scope: 'everyone', user_ids: [] }
    : { scope: 'people', user_ids: scope === 'people' ? [...new Set(userIds)] : [] };

// ── Refusals ─────────────────────────────────────────────────────────────────────────────────────

// What each code the server sends means to the page (SOT-3, lane A's contract: `{ detail, code }`).
const REASONS = {
  FILE_TYPE: 'type', // 415: not a PDF, Word, PowerPoint, JPG or PNG file, or not really one
  FILE_TOO_BIG: 'size', // 413: over 50 MB
  LIBRARY_FULL: 'full', // 409: over 2 GB for the organisation
  DISK_LOW: 'disk', // 503
  FILE_NOT_SHARED: 'gone', // 404: deleted, unshared or never visible to this teacher
  RECIPIENTS_INVALID: 'recipients', // 422: a chosen teacher isn't a member any more
  ADMIN_ONLY: 'admin', // 403: shared or deleted by someone who is neither its owner nor an admin
};
// A reply with no code of its own: nginx's 413 and 415, or a file's bytes, whose error body is a blob the code can't be read from.
const STATUS_REASONS = { 404: 'gone', 413: 'size', 415: 'type' };

/** Why a call was refused: 'type', 'size', 'full', 'disk', 'gone', 'recipients', 'admin', or 'failed' for anything else. */
export const refusalOf = (error) =>
  REASONS[error?.response?.data?.code] ?? STATUS_REASONS[error?.response?.status] ?? 'failed';

// ── Calls ────────────────────────────────────────────────────────────────────────────────────────

/** GET /files?view=… : 'mine' (the teacher's own), 'shared' (what colleagues share with them) or 'all' (an admin's). */
export async function getFiles(view, { signal } = {}) {
  const { data } = await api.get(FILES, { params: { view }, signal });
  return readFiles(data);
}

/**
 * Adds a file (POST /files, multipart): `file` is the browser's File, `name` its library name, `share` a choice
 * ({ scope, userIds }). onProgress(0..1) follows the upload. Answers the new file.
 */
export async function uploadFile({ file, name, share }, { onProgress, signal } = {}) {
  const form = new FormData();
  form.append('file', file);
  form.append('name', name);
  const { scope, user_ids: userIds } = shareBody(share);
  form.append('scope', scope);
  userIds.forEach((userId) => form.append('user_ids', userId));
  const { data } = await api.post(FILES, form, {
    ...MULTIPART,
    signal,
    timeout: 600000, // a 50 MB file on a slow line
    onUploadProgress: (event) => event.total && onProgress?.(event.loaded / event.total),
  });
  return readFile(data);
}

/** Changes who has a file (PATCH /files/{id}/share): the owner or an admin. */
export const shareFile = (fileId, share) => api.patch(`${filePath(fileId)}/share`, shareBody(share));

/** Deletes a file for everyone it is shared with (the owner or an admin). */
export const deleteFile = (fileId) => api.delete(filePath(fileId));

/**
 * A file's bytes as the axios response (`data` is a Blob), only after the server's visibility check. `inline` asks for
 * the file to be shown, which the server allows for PDFs and pictures only.
 */
export const getFileContent = (fileId, { inline = false, signal } = {}) =>
  api.get(`${filePath(fileId)}/content`, {
    params: inline ? { inline: 1 } : undefined,
    responseType: 'blob',
    timeout: 120000,
    signal,
  });

/**
 * Makes quiz questions from a PDF or picture (POST /files/{id}/quiz-questions, SOT-4): `body` is { pages, document_type,
 * question_count, instructions, … }. Answers the worksheet import's { questions }.
 */
export async function makeQuestions(fileId, body, { signal } = {}) {
  const { data } = await api.post(`${filePath(fileId)}/quiz-questions`, body, { signal, timeout: QUIZ_MAKING_MS });
  return data;
}
