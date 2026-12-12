// Wraps the assessment analytics endpoints: the analytics data, and the downloadable report in a chosen format.
// Area: analytics

import api from './api';
import saveBlob from '../utils/saveBlob';
export const getAssessmentAnalytics = async (id) =>
  (await api.get(`/api/assessments/${encodeURIComponent(id)}/analytics`)).data;
export async function downloadAssessmentAnalytics(id, format) {
  const response = await api.get(`/api/assessments/${encodeURIComponent(id)}/analytics/report`, {
    params: { format },
    responseType: 'blob',
    timeout: 120000,
  });
  // The server names the file (Phase 1.63, SOT-4); this name is used only when it sends none.
  saveBlob(response, `Assessment analytics.${format}`);
}
