// A child's test (Phase 1.71's follow-up, C7): the calls to the server. Each gives the whole test back: its questions, the
// answers of the try that's under way, the newest marking and its marks (FamilyTest on the server).
// Area: family

import api from '../../../services/api';
import { parentKeys } from '../parentApi';

const at = (childId, testId) => `/api/family/children/${childId}/tests/${testId}`;
const data = (request) => request.then((response) => response.data);

export const testApi = {
  read: (childId, testId, config) => data(api.get(at(childId, testId), config)),
  /**
   * What changed, and only that: { q3: { pick | text, at, over } }, where `over` is the `at` of the answer it replaces.
   * `after` is the newest marking's id, or null: what was typed into a try that's handed in already isn't kept.
   */
  answer: (childId, testId, { answers = {}, after = null, index, way = 'screen' }) =>
    data(api.put(`${at(childId, testId)}/answers`, { answers, after, index, way })),
  /** Hands it in. The page makes the id, so the same press twice is one marking. `photos`: the ids of saved photos. */
  handIn: (childId, testId, markingId, { photos = [], thatsAll = false, anyway = false } = {}) =>
    data(api.put(`${at(childId, testId)}/markings/${markingId}`, { photos, thatsAll, anyway })),
  /** The parent's word on one question's marks: a number, 'out' when they can't tell either, null takes it back. */
  count: (childId, testId, markingId, question, marks) =>
    data(api.put(`${at(childId, testId)}/markings/${markingId}/marks/${question}`, { marks })),
};

/** The test's place in React Query, beside the activity's own. */
export const testKey = (userId, childId, testId) => [...parentKeys.child(userId, childId), 'test', testId];
