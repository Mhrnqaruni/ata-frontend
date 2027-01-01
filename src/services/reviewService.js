// Wraps the review endpoints of /api/assessments: results overview, a student's marks, saving a teacher's edit.
// Also fetches the submitted script and downloads a student's report as PDF or Word.
// Area: assessments

import { invalidateAfter, cacheFamilies } from './queryCache';
import apiClient, { apiError } from './api';
import saveBlob from '../utils/saveBlob';

const reviewService = {
  async source(jobId, studentId, questionId, execution) {
    return (
      await apiClient.get(`/api/assessments/${jobId}/students/${studentId}/questions/${questionId}/source`, {
        params: { execution },
      })
    ).data;
  },
  async sourceContent(jobId, studentId, questionId, source, original = -1) {
    return (
      await apiClient.get(`/api/assessments/${jobId}/students/${studentId}/questions/${questionId}/source/content`, {
        params: { execution: source.executionId, sha256: source.sha256, original },
        responseType: 'blob',
      })
    ).data;
  },
  async getResultsOverview(jobId) {
    try {
      const { data } = await apiClient.get(`/api/assessments/${jobId}/overview`);
      // Corrected to use camelCase keys from the API response
      return {
        jobId: data.jobId,
        assessmentName: data.assessmentName,
        status: data.status,
        assessmentOnly: data.assessmentOnly ?? false,
        studentsAiGraded: data.studentsAiGraded ?? [],
        studentsPending: data.studentsPending ?? [],
        students: data.students ?? [],
        heldFiles: data.heldFiles ?? [], // #67: files held back from grading, with their lines
        heldQuestions: data.heldQuestions ?? [], // questions held for every student, with their reason
        answerKey: data.answerKey ?? null, // {writtenByAI, total} for a Quick assessment
      };
    } catch (error) {
      console.error(`Error fetching results overview for job ${jobId}:`, error);
      throw apiError(error, 'Failed to load results overview.');
    }
  },

  async getStudentReview(jobId, studentId) {
    try {
      const { data } = await apiClient.get(`/api/assessments/${jobId}/students/${studentId}/review`);
      // Corrected to use camelCase keys from the API response
      return {
        jobId: data.jobId,
        studentId: data.studentId,
        studentName: data.studentName,
        assessmentName: data.assessmentName,
        config: data.config ?? {},
        perQuestion: data.perQuestion ?? [],
        // #67: an unmatched sheet's alert reads these two.
        isOutsider: data.isOutsider ?? false,
        matchNote: data.matchNote ?? null,
        // Phase 1.73: whether it can be given to a student, its number, and what a paper that was given says.
        canMatch: data.canMatch ?? false,
        paperNumber: data.paperNumber ?? null,
        matchedFrom: data.matchedFrom ?? null,
      };
    } catch (error) {
      console.error(`Error fetching review data for student ${studentId} in job ${jobId}:`, error);
      throw apiError(error, 'Failed to load student review data.');
    }
  },

  async saveQuestion(jobId, studentId, questionId, payload) {
    try {
      const { data } = await apiClient.patch(
        `/api/assessments/${jobId}/students/${studentId}/questions/${questionId}`,
        payload
      );
      return data;
    } catch (error) {
      console.error(`Error saving question review for student ${studentId} in job ${jobId}:`, error);
      throw apiError(error, 'Could not save changes.');
    }
  },

  async downloadReport(jobId, studentId, format = 'docx') {
    try {
      const response = await apiClient.get(
        `/api/assessments/${jobId}/students/${studentId}/report.docx`,
        { responseType: 'blob', params: { format } } // Keep the existing DOCX URL compatible.
      );
      saveBlob(response, `report_${studentId}.${format}`);
    } catch (error) {
      console.error(`Error downloading report for student ${studentId} in job ${jobId}:`, error);
      throw apiError(error, 'Could not download the report.');
    }
  },
};

export default invalidateAfter(reviewService, ['saveQuestion'], cacheFamilies.assessment);
