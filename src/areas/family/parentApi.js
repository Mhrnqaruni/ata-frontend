// The calls of the new parent pages (Phase 1.71, part B): Home in one call, the list over everything, the photos, and
// "Try again". familyApi.js has the calls that are older. Pages and hooks call these, never the API client.
// Area: family

import api from '../../services/api';
import { sessionGeneration } from '../../services/queryCache';

const child = (childId) => `/api/family/children/${childId}`;
const data = (request) => request.then((response) => response.data);

/** The phone's last midnight, so that "today" and "yesterday" on the server are the parent's own. */
export function lastMidnight(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
}

export const parentApi = {
  /** { child, step, last, topic, others }: everything Home shows, without an AI. */
  home: (childId, config) =>
    data(api.get(`${child(childId)}/home`, { ...config, params: { midnight: lastMidnight() } })),
  /**
   * { items, next, found, unfinished }: homework, quizzes, questions and the rest together, newest first. `word`: only
   * what has these words, at most 100 letters; `filters`: { kind, finished }. The first page says how many it `found`, or
   * without a word and a filter what waits: { items, count }.
   */
  work: (childId, { word, before, limit = 20, ...filters } = {}, config) =>
    data(api.get(`${child(childId)}/work`, { ...config, params: { ...filters, q: word, before, limit } })),
  /** { name, labels, all }: her own name and labels of a thing or a talk; `all` are her labels on everything. */
  words: (childId, id, config) => data(api.get(`${child(childId)}/work/${id}/words`, config)),
  /** The whole of it, { name, labels }: what isn't in it is gone. Gives back what words() gives. */
  saveWords: (childId, id, words) => data(api.put(`${child(childId)}/work/${id}/words`, words)),
  /** { items, next }: every photo and file that was ever added. */
  photos: (childId, { before, limit = 30 } = {}, config) =>
    data(api.get(`${child(childId)}/photos`, { ...config, params: { before, limit } })),
  /** The same photo or the same wish once more, after it failed; pressed twice, the same new one. */
  again: (childId, activityId) => data(api.post(`${child(childId)}/activities/${activityId}/again`)),
};

/** React Query keys, scoped like familyKeys by session, parent and child. */
export const parentKeys = {
  child: (userId, childId) => ['family', sessionGeneration(), userId, childId],
  home: (userId, childId) => [...parentKeys.child(userId, childId), 'home', 'parent'],
  work: (userId, childId, asked) => [...parentKeys.child(userId, childId), 'work', asked],
  words: (userId, childId, id) => [...parentKeys.child(userId, childId), 'words', id],
  photos: (userId, childId) => [...parentKeys.child(userId, childId), 'photos'],
};
