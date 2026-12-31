// Wraps /api/assessment-analyses: names a draft (Phase 1.73), starts the AI reading of the question paper and answer
// key, fetches the result, the saved files and a draft marking scheme, and deletes a draft; useTeacherData lists them.
// Area: assessments

import api, { apiError } from './api';
import { invalidateAfter } from './queryCache';

// A draft's save that is still running, also after its page was left: who opens the draft next waits for it.
const saves = new Map();

const analysisService = {
  // A draft from its name on. `requestId` becomes its id: sent twice, it's one draft. An older server says 405.
  name: async (draft) => (await api.post('/api/assessment-analyses/draft', draft, { timeout: 8000 })).data,
  start: async (id, draft, questions, keys, signal) => {
    const body = new FormData();
    body.append('request_id', id);
    body.append('draft', JSON.stringify(draft));
    questions.forEach((file) => body.append('question_file', file));
    keys.forEach((file) => body.append('answer_key_file', file));
    return (
      await api.post('/api/assessment-analyses', body, {
        signal,
        timeout: 120000,
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    ).data;
  },
  // Draft with AI; replacesAnalysisId names the open draft the new reading takes the place of (SOT-4).
  reference: async (requestId, config, { retryJobId, replacesAnalysisId } = {}) =>
    (
      await api.post(
        '/api/assessment-analyses/reference',
        { requestId, config, retryJobId, replacesAnalysisId },
        { timeout: 15000 }
      )
    ).data,
  source: async (id, item) => {
    const response = await api.get(`/api/assessment-analyses/${id}/sources/${item.index}`, { responseType: 'blob' });
    return new File([response.data], item.name);
  },
  get: async (id) => {
    while (saves.has(id)) await saves.get(id);
    return (await api.get(`/api/assessment-analyses/${id}`, { timeout: 10000 })).data;
  },
  // The teacher's edits (SOT-8). A 409's `reason` stays on the error, for the closed draft's words, and so does the
  // `successor` of a replaced one. `outlives`: the tab is closing, so the browser finishes the request without the page.
  saveDraft: async (id, body, outlives = false) => {
    const save = api.put(
      `/api/assessment-analyses/${encodeURIComponent(id)}/draft`,
      body,
      outlives ? { adapter: 'fetch', fetchOptions: { keepalive: true } } : undefined
    );
    const ended = save.catch(() => {}).then(() => saves.get(id) === ended && saves.delete(id));
    saves.set(id, ended);
    try {
      return (await save).data;
    } catch (error) {
      const { reason, successor } = error.response?.data || {};
      throw Object.assign(apiError(error, 'Failed to save draft.'), { reason, successor });
    }
  },
  // Delete on a draft's card: the server closes it as removed and keeps its files (SOT-8).
  removeDraft: async (id) => {
    try {
      return (await api.delete(`/api/assessment-analyses/${encodeURIComponent(id)}`)).data;
    } catch (error) {
      throw apiError(error, 'Failed to delete draft.');
    }
  },
};

// `start` brings the list up to date itself, before its card stops saying that the paper is on its way (usePaper.js).
export default invalidateAfter(analysisService, ['name', 'reference', 'saveDraft', 'removeDraft'], ['drafts']);
