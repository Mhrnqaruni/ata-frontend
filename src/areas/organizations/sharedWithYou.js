// What a member's organisation page shows of what colleagues share (Phase 1.52 S4.2; design §3.5): quizzes and files mixed,
// the newest six, each with its kind, its line ("Quiz · Jo Patel · Today") and where a click leads. Pure, so tested.
// Area: organizations

import { formatDay } from '../../utils/dates';
import { SHARED } from './orgWords';

export const SHOWN = 6;
export const QUIZZES_PATH = '/quizzes?tab=shared'; // Quizzes, on Shared with me
export const FILES_PATH = '/library?tab=shared'; // the Library, on Shared with me

const by = (name, left) => (left ? SHARED.left(name) : name);
const when = (value) => {
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : 0;
};

/**
 * The newest `limit` items of `quizzes` (the shared list's rows, from the quiz area's readShared) and `files`
 * (the library service's readFile), each { key, kind, title, line, to } for a quiz, which opens Shared with me, or { …, file } for a file,
 * which opens itself. `kind` is 'quiz', 'pdf', 'word', 'powerpoint', 'picture' or 'other'.
 */
export function sharedItems(quizzes, files, { now = new Date(), limit = SHOWN } = {}) {
  const items = [
    ...(quizzes ?? []).map((quiz) => ({
      key: `quiz:${quiz.id}`,
      kind: 'quiz',
      title: quiz.title,
      by: by(quiz.sharedBy, quiz.sharedByLeft),
      at: quiz.sharedAt,
      to: QUIZZES_PATH,
    })),
    ...(files ?? []).map((file) => ({
      key: `file:${file.id}`,
      kind: file.kind,
      title: file.name,
      by: by(file.ownerName, file.ownerLeft),
      at: file.createdAt,
      file,
    })),
  ];
  return items
    .sort((a, b) => when(b.at) - when(a.at))
    .slice(0, limit)
    .map(({ at, by: who, ...item }) => ({
      ...item,
      line: [SHARED.kinds[item.kind], who, formatDay(at, { now })].filter(Boolean).join(' · '),
    }));
}
