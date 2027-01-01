// Realistic feedback, the marked paper and the report's personal comments: status, preparing for one student or all, making
// the paper again, the downloads (Phase 1.49), the class's papers (Phase 1.63) and how far all of it is (Phase 1.73).
// Area: assessments

import apiClient, { apiError } from '../../services/api';
import { queryClient, sessionGeneration } from '../../services/queryCache';
import reviewService from '../../services/reviewService';
import saveBlob from '../../utils/saveBlob';
import { readPapers } from './markedPapers';
import { readProgress } from './progress/feedbackRules';
import { readCounts, readStatus, REPORTS } from './realisticRules';

// A refusal's JSON body, read from inside the blob for a download; {} when there is none or it can't be read.
async function refusalBody(error) {
  const data = error?.response?.data;
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    try {
      return JSON.parse(await data.text()) ?? {};
    } catch {
      return {};
    }
  }
  return data && typeof data === 'object' ? data : {};
}

// The status a refusal carries (a 409 sends it, as JSON or, for a download, inside a blob), or null.
async function refusedStatus(error) {
  const data = await refusalBody(error);
  const body = data?.detail && typeof data.detail === 'object' ? data.detail : data;
  return body?.status ? readStatus(body) : null;
}

// The error to throw: the server's words or the fallback, with the HTTP status, any refused status, and `said`, the
// server's own words alone ('' when it gave none), for a message that adds them to its own.
async function failure(error, fallback) {
  const realistic = await refusedStatus(error);
  const detail = error?.response?.data?.detail;
  const said = typeof detail === 'string' ? detail : '';
  return Object.assign(apiError(error, fallback), { status: error?.response?.status, realistic, said });
}

// The React Query key of one student's status, which the Download menu reads each time it opens.
export const realisticKey = (jobId, entityId) => ['assessments', String(jobId), 'realistic', String(entityId)];

// The key of the one call for all students (progress/useFeedback.js), among the teacher's assessments, so a saved mark
// refreshes it (reviewService.js). It lives in this tab's memory, and another sign-in starts another session.
export const feedbackKey = (jobId) => ['teacher', sessionGeneration(), null, 'assessments', 'feedback', String(jobId)];

// After a press: a question already on its way would bring the old answer, so it's dropped and asked anew.
async function pressed(jobId) {
  const filter = { queryKey: feedbackKey(jobId) };
  await queryClient.cancelQueries(filter);
  await queryClient.invalidateQueries(filter);
}

const realisticService = {
  // How every student's feedback of the assessment stands, and about how long it still takes. An older server doesn't
  // know the question (404): then there's nothing to say.
  async progress(jobId, { signal } = {}) {
    try {
      return readProgress((await apiClient.get(`/api/assessments/${jobId}/realistic/progress`, { signal })).data);
    } catch (error) {
      if (error?.response?.status === 404) return readProgress(null);
      throw apiError(error, 'Could not check the feedback.');
    }
  },

  async realisticStatus(jobId, entityId) {
    try {
      return readStatus((await apiClient.get(`/api/assessments/${jobId}/students/${entityId}/realistic/status`)).data);
    } catch (error) {
      throw await failure(error, 'Could not check the feedback.');
    }
  },

  // Starts the student's preparation (202), or finds the one already running; 409 when the review isn't final.
  async prepareRealistic(jobId, entityId) {
    try {
      const { data } = await apiClient.post(`/api/assessments/${jobId}/students/${entityId}/realistic/prepare`);
      await pressed(jobId);
      return readStatus(data);
    } catch (error) {
      throw await failure(error, 'Could not prepare the feedback.');
    }
  },

  // Makes the commented paper's handwriting again (202), keeping the words and the plan, so the report doesn't
  // change; 409 with the status when it can't (not final, no kept pages, or not ready yet).
  async makeAgain(jobId, entityId) {
    try {
      const { data } = await apiClient.post(`/api/assessments/${jobId}/students/${entityId}/realistic/make-again`);
      await pressed(jobId);
      return readStatus(data);
    } catch (error) {
      throw await failure(error, 'Could not make the marked paper again.');
    }
  },

  // Queues every student of the assessment whose review is final, or only the waiting students in `ids` (Phase 1.61, D22), and
  // returns the counts. A credits refusal says it is this flow, so the dialog can offer to prepare fewer students.
  async prepareAll(jobId, ids = null) {
    try {
      const body = ids ? { students: ids } : undefined;
      const config = { mstPlanFlow: 'prepare_all' };
      const { data } = await apiClient.post(`/api/assessments/${jobId}/realistic/prepare-all`, body, config);
      await pressed(jobId);
      return readCounts(data);
    } catch (error) {
      throw apiError(error, 'Could not prepare feedback for all students.');
    }
  },

  // version: 'comments' or 'grade'. Both need the student's feedback ready (409 with the status until it is).
  async downloadRealistic(jobId, entityId, version) {
    try {
      const response = await apiClient.get(`/api/assessments/${jobId}/students/${entityId}/realistic.pdf`, {
        responseType: 'blob',
        params: { version },
      });
      saveBlob(response, `marked_paper_${entityId}_${version}.pdf`);
    } catch (error) {
      throw await failure(error, 'Could not download the marked paper.');
    }
  },

  // One Download menu item: the report ('pdf' or 'docx'), never refused, or the marked paper ('grade', or the
  // commented one, which "Make again" also ends with).
  download(jobId, entityId, item) {
    if (REPORTS.includes(item)) return reviewService.downloadReport(jobId, entityId, item);
    return realisticService.downloadRealistic(jobId, entityId, item === 'grade' ? 'grade' : 'comments');
  },

  // Every student's marked paper state, read fresh each time with no AI (SOT-7 GET); the dialog puts them in order.
  async paperStates(jobId) {
    try {
      return readPapers((await apiClient.get(`/api/assessments/${jobId}/realistic/papers`)).data);
    } catch (error) {
      throw await failure(error, "Couldn't check the papers.");
    }
  },

  // One file of the chosen students' marked papers, in the order sent (SOT-7 POST): a PDF or a ZIP, saved with the
  // server's name. It's made while the teacher waits (D20), so it may take up to 300 s; `signal` stops it. A refusal
  // carries the server's `code` (none_ready, busy, too_many_pages or too_large) and its words in `said`.
  async downloadPapers(jobId, body, { signal } = {}) {
    try {
      const response = await apiClient.post(`/api/assessments/${jobId}/realistic/papers`, body, {
        responseType: 'blob',
        timeout: 300000,
        signal,
      });
      saveBlob(response, `marked_papers_${jobId}_${body.version}.${body.format === 'zip' ? 'zip' : 'pdf'}`);
    } catch (error) {
      const data = await refusalBody(error);
      const said = typeof data.detail === 'string' ? data.detail : '';
      const code = typeof data.code === 'string' ? data.code.toLowerCase() : '';
      throw Object.assign(apiError(error, "Couldn't make the file."), { status: error?.response?.status, code, said });
    }
  },
};

export default realisticService;
