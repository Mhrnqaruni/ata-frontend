// Wraps the /api/students endpoints: every student in the teacher's workspace, in a class or not (the Students tab),
// editing one student's name and ID, one student's transcript, and Delete for good with its check (Phase 1.63).
// Area: academics

import api, { apiError } from './api';
import { invalidateAfter, cacheFamilies } from './queryCache';

// C2's words for a duplicate ID (design §5), if the server's own are missing.
const DUPLICATE_ID = 'This student ID is already used by another student.';

/**
 * Service for student-related API operations.
 */
const studentService = {
  /**
   * Every active student in the teacher's workspace, sorted by name.
   *
   * @param {AbortSignal} [signal] - Stops the read when its page goes
   * @returns {Promise<Array<{id: string, name: string, studentId: string, classes: Array<{id: string, name: string}>}>>}
   */
  async list(signal) {
    const response = await api.get('/api/students', { signal });
    return response.data?.students || [];
  },

  /**
   * Saves a student's name and ID, whether or not they are in a class. A failure throws an Error whose message is
   * the edit window's words: the server's, or the duplicate-ID words for a 409. `shared`: a colleague teaches them,
   * too, and the teacher knows it (useSharedEdit).
   *
   * @param {string} id - The student's id in the app (not their school ID)
   * @param {{name: string, studentId: string, shared?: boolean}} changes
   * @returns {Promise<Object>} The saved student
   */
  async update(id, { name, studentId, shared }) {
    try {
      const response = await api.put(`/api/students/${encodeURIComponent(id)}`, { name, studentId, shared });
      return response.data;
    } catch (error) {
      throw apiError(error, error.response?.status === 409 ? DUPLICATE_ID : "Couldn't save the student. Try again.");
    }
  },

  /**
   * Fetches the complete transcript for a student.
   *
   * @param {string} studentId - The ID of the student
   * @returns {Promise<Object>} Student transcript data
   */
  async getStudentTranscript(studentId) {
    const response = await api.get(`/api/students/${studentId}/transcript`);
    return response.data;
  },

  /**
   * Who Delete for good would delete, and who stays and why: the delete run as a dry run, never saved (Phase 1.63,
   * SOT-7). From a class page, `classId` keeps a student who is also in another of the teacher's classes.
   *
   * @param {string[]} ids - 1–200 students' ids in the app
   * @param {string} [classId] - The class page's class
   * @returns {Promise<{total: number, removable: number, kept: Array<{id: string, name: string, reasons: string[]}>,
   *   named_in_past: number}>}
   */
  async checkRemoval(ids, classId) {
    try {
      return (await api.post('/api/students/remove/check', removalBody(ids, classId))).data;
    } catch (error) {
      throw apiError(error, "Couldn't check these students.");
    }
  },

  /**
   * Deletes for good the students who have nothing recorded, and keeps the rest (SOT-7). Its answer wins over the
   * check's. A failure keeps its status, so a 404 can say the list changed.
   *
   * @returns {Promise<{removed: number, kept: Array<{id: string, name: string, reasons: string[]}>}>}
   */
  async remove(ids, classId) {
    try {
      return (await api.post('/api/students/remove', removalBody(ids, classId))).data;
    } catch (error) {
      throw apiError(error, "Couldn't delete the students. Try again.");
    }
  },
};

// The removal routes' body: the ids, and the class page's class when there is one.
function removalBody(ids, classId) {
  return { student_ids: ids, ...(classId ? { class_id: classId } : {}) };
}

// An edit refreshes the Students list, the class pages and the other views that show students. A delete for good
// refreshes everything cached, so the names leave every page without a reload (SOT-3, Q2-3); the check, nothing.
export default invalidateAfter(
  invalidateAfter(studentService, ['update'], cacheFamilies.roster),
  ['remove'],
  cacheFamilies.all
);
