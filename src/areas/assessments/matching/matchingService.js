// The three calls for a paper that matched nobody (Phase 1.73, W4): the students it can go to, giving it to one of them,
// and taking it back. After both, everything that shows a student's papers or marks is read again.
// Area: assessments

import apiClient, { apiError } from '../../../services/api';
import { cacheFamilies, invalidateTeacher } from '../../../services/queryCache';
import { sayMoved } from './paperMoved';
import { WORDS } from './words';

// A refusal (4xx) says why in the server's own words; when the server broke or couldn't be reached, ours say what's safe.
function failure(error, fallback) {
  const failed = apiError(error, fallback);
  if (!(failed.status < 500)) failed.message = fallback;
  return failed;
}

// The class's page, Home, the lists, the results and how the feedback stands follow, here and in other tabs: they're read
// again. The paper's page that is open hears where the paper is now.
function follow(jobId, from, to) {
  void invalidateTeacher(cacheFamilies.assessment);
  sayMoved(jobId, from, to);
  return to;
}

const matchingService = {
  // Who can be chosen, the likeliest first: [{ id, name, number, hasPaper, similar }].
  async students(jobId, paperId) {
    try {
      const { data } = await apiClient.get(`/api/assessments/${jobId}/students/${paperId}/match`);
      return data?.students ?? [];
    } catch (error) {
      throw failure(error, WORDS.loadFailed);
    }
  },

  // Gives the paper to the student (the same press twice gets the same answer) and answers the student's id.
  async give(jobId, paperId, studentId) {
    try {
      const { data } = await apiClient.post(`/api/assessments/${jobId}/students/${paperId}/match`, { studentId });
      return follow(jobId, paperId, data.entityId);
    } catch (error) {
      throw failure(error, WORDS.matchFailed);
    }
  },

  // Takes the student's paper back, and answers the id it stands under again.
  async takeBack(jobId, studentId) {
    try {
      const { data } = await apiClient.delete(`/api/assessments/${jobId}/students/${studentId}/match`);
      return follow(jobId, studentId, data.entityId);
    } catch (error) {
      throw failure(error, WORDS.takeBackFailed);
    }
  },

  // After a refusal: another tab or a colleague was quicker, so what the page behind the window shows may be old.
  readAgain: (jobId, paperId) => follow(jobId, paperId, paperId),
};

export default matchingService;
