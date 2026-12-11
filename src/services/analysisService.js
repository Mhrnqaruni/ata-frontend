// Wraps /api/assessment-analyses: starts the AI reading of the question paper and answer key, fetches the result,
// the saved files and a draft marking scheme, and deletes a draft (Phase 1.64); useTeacherData lists the drafts.
// Area: assessments

import api, { apiError } from './api';
import { invalidateAfter } from './queryCache';

const analysisService = {
  start: async (id, draft, questions, keys) => {
    const body = new FormData();
    body.append('request_id', id);
    body.append('draft', JSON.stringify(draft));
    questions.forEach((file) => body.append('question_file', file));
    keys.forEach((file) => body.append('answer_key_file', file));
    return (
      await api.post('/api/assessment-analyses', body, {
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
  get: async (id) => (await api.get(`/api/assessment-analyses/${id}`, { timeout: 10000 })).data,
  // The teacher's edits after a reading (SOT-8). A 409's `reason` stays on the error, for the closed draft's words.
  saveDraft: async (id, body) => {
    try {
      return (await api.put(`/api/assessment-analyses/${encodeURIComponent(id)}/draft`, body)).data;
    } catch (error) {
      throw Object.assign(apiError(error, 'Failed to save draft.'), { reason: error.response?.data?.reason });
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

export default invalidateAfter(analysisService, ['saveDraft', 'removeDraft'], ['drafts']);
