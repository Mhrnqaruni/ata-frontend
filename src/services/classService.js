// Wraps the /api/classes endpoints: list, create, edit and delete classes, read, check and add class lists, export.
// Also adds, edits and removes a class's students (one or many), and refreshes cached roster data after each change.
// Area: academics

import { invalidateAfter, cacheFamilies } from './queryCache';

import apiClient from './api';
import { isPlanLimit } from '../areas/settings/planLimit';
import { filenameFrom } from '../utils/saveBlob';

// A class-list import's confirm echoes the space its check was made in, so a tab that switched spaces meanwhile is
// refused (OTHER_SPACE) rather than importing into the wrong one (Phase 1.51). Nothing is sent when it isn't known.
const spaceEcho = (workspaceId) => (workspaceId ? { workspace_id: workspaceId } : {});

// A refused create or rename in words (#396). A 422's detail is a list, so name the field it names (`loc`); a
// string detail shows as it is; anything else gets the fallback. Never "[object Object]".
const FIELD_WORDS = {
  name: 'Check the class name and try again.',
  description: 'Check the description and try again.',
};
const saveError = (error, fallback) => {
  const detail = error.response?.data?.detail;
  if (!Array.isArray(detail)) return typeof detail === 'string' && detail ? detail : fallback;
  const field = detail.map((item) => item?.loc?.[item.loc.length - 1]).find((key) => FIELD_WORDS[key]);
  return FIELD_WORDS[field] || 'Check the details and try again.';
};

const classService = {
  // --- CLASS CRUD METHODS ---
  getAllClasses: async () => {
    try {
      const response = await apiClient.get('/api/classes');
      // Ensure we always return an array, even if the API response is faulty.
      return response.data || [];
    } catch (error) {
      console.error('Error fetching classes:', error);
      const errorMessage = error.response?.data?.detail || 'Could not load classes.';
      throw new Error(errorMessage);
    }
  },
  getClassById: async (classId) => {
    try {
      const response = await apiClient.get(`/api/classes/${classId}`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching class details for ID ${classId}:`, error);
      const errorMessage = error.response?.data?.detail || 'Could not load class details.';
      throw new Error(errorMessage);
    }
  },
  createClass: async (classData) => {
    try {
      const response = await apiClient.post('/api/classes', classData);
      return response.data;
    } catch (error) {
      console.error('Error creating class:', error);
      throw new Error(saveError(error, 'Failed to create the class.'));
    }
  },
  updateClass: async (classId, classData) => {
    try {
      const response = await apiClient.put(`/api/classes/${classId}`, classData);
      return response.data;
    } catch (error) {
      console.error(`Error updating class ${classId}:`, error);
      throw new Error(saveError(error, 'Failed to update the class.'));
    }
  },
  // Removes the class only: its students and every result stay (Phase 1.48, C3).
  deleteClass: async (classId) => {
    try {
      await apiClient.delete(`/api/classes/${classId}`);
    } catch (error) {
      console.error(`Error removing class ${classId}:`, error);
      // The server's own words, or design §3.1's when it has none.
      const detail = error.response?.data?.detail;
      throw new Error(typeof detail === 'string' && detail ? detail : "Couldn't remove the class. Try again.");
    }
  },
  exportClassRoster: async (classId) => {
    try {
      const response = await apiClient.get(`/api/classes/${classId}/export`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      // The server's name, whole (filename*) when it has letters outside ASCII; else today's fallback.
      const fileName = filenameFrom(response.headers) || `roster_${classId}.csv`;
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error(`Error exporting roster for class ${classId}:`, error);
      throw new Error('Failed to export the roster. Please try again.');
    }
  },
  // --- CLASS-LIST IMPORT (Phase 1.42): read each file, check the joined list, then add it in one call ---
  // Reads one class-list file with the AI; nothing is saved. A refused or failed read throws an Error with
  // `reason` (design §3.4): the server's code, too_large for a body the proxy refused, else ai_failed.
  readRosterFile: async (file, classId, signal) => {
    const body = new FormData();
    body.append('file', file);
    if (classId) body.append('class_id', classId);
    try {
      const response = await apiClient.post('/api/classes/imports/read', body, {
        headers: { 'Content-Type': 'multipart/form-data' },
        signal,
      });
      return response.data;
    } catch (error) {
      if (isPlanLimit(error)) throw error; // the plan refusal keeps its marker: its dialog is open
      const detail = error.response?.data?.detail;
      const reason = detail?.reason || (error.response?.status === 413 ? 'too_large' : 'ai_failed');
      throw Object.assign(new Error(detail?.message || 'The file could not be read.'), { reason });
    }
  },
  // Each row's state before anything is saved: in this class, or with no class for a new one.
  checkRoster: async (rows, classId) => {
    const url = classId ? `/api/classes/${classId}/imports/check` : '/api/classes/imports/check';
    return (await apiClient.post(url, { rows })).data;
  },
  // Adds the checked rows to a class; the same requestId again returns the saved outcome.
  commitRoster: async (classId, requestId, rows, workspaceId) =>
    (await apiClient.put(`/api/classes/${classId}/imports/${requestId}`, { rows, ...spaceEcho(workspaceId) })).data,
  // Makes a class and its students together or not at all: {class, outcome}.
  createClassWithRows: async (requestId, name, rows, workspaceId) =>
    (await apiClient.put(`/api/classes/imports/${requestId}`, { name, rows, ...spaceEcho(workspaceId) })).data,
  // --- STUDENT CRUD METHODS ---
  addStudentToClass: async (classId, studentData) => {
    try {
      const response = await apiClient.post(`/api/classes/${classId}/students`, studentData);
      return response.data;
    } catch (error) {
      console.error(`Error adding student to class ${classId}:`, error);
      const errorMessage = error.response?.data?.detail || 'Failed to add the student.';
      throw new Error(errorMessage);
    }
  },
  updateStudent: async (classId, studentId, studentData) => {
    try {
      const response = await apiClient.put(`/api/classes/${classId}/students/${studentId}`, studentData);
      return response.data;
    } catch (error) {
      console.error(`Error updating student ${studentId}:`, error);
      const errorMessage = error.response?.data?.detail || 'Failed to update student details.';
      throw new Error(errorMessage, { cause: error });
    }
  },
  // One student leaves the class and stays in the account. The error keeps its status, so a 404 can say the list
  // changed (Phase 1.63, design §3.5a).
  removeStudent: async (classId, studentId) => {
    try {
      await apiClient.delete(`/api/classes/${classId}/students/${studentId}`);
    } catch (error) {
      console.error(`Error removing student ${studentId} from class ${classId}:`, error);
      const errorMessage = error.response?.data?.detail || 'Failed to remove the student.';
      throw Object.assign(new Error(errorMessage, { cause: error }), { status: error.response?.status });
    }
  },
  // Many students leave the class at once, all or nothing (Phase 1.63, SOT-7): {removed}. They stay in the account
  // with everything they did. A failure keeps its status (404: one of them or the class isn't yours any more).
  removeStudents: async (classId, studentIds) => {
    try {
      return (await apiClient.post(`/api/classes/${classId}/students/remove`, { student_ids: studentIds })).data;
    } catch (error) {
      console.error(`Error removing ${studentIds.length} students from class ${classId}:`, error);
      const words = "Couldn't remove the students. Try again.";
      throw Object.assign(new Error(words, { cause: error }), { status: error.response?.status });
    }
  },
};
export default invalidateAfter(
  classService,
  [
    'createClass',
    'createClassWithRows',
    'commitRoster',
    'updateClass',
    'deleteClass',
    'addStudentToClass',
    'updateStudent',
    'removeStudent',
    'removeStudents',
  ],
  cacheFamilies.roster
);
