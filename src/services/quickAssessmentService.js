// Wraps /api/quick-assessments: list, start, resume and delete a quick assessment and fetch its page images.
// Refreshes the cached assessment lists after a start, resume or delete.
// Area: assessments

import { invalidateAfter, cacheFamilies } from './queryCache';
import api from './api';
const base = '/api/quick-assessments';
const options = {
  timeout: 120000,
  headers: { 'Content-Type': 'multipart/form-data' },
  mstPlanFlow: 'quick', // a plan refusal says it was a Quick upload, whose count is an estimate
};
const append = (body, key, files) => files.forEach((file) => body.append(key, file));

// Start gives up only when no byte has moved for a minute; once the whole pile is sent, the server keeps its two minutes
// to answer (#718).
const STALL_MS = 60000;
const REPLY_MS = 120000;
async function send(body) {
  const stop = new AbortController();
  let timer;
  const wait = (ms) => {
    clearTimeout(timer);
    timer = setTimeout(() => stop.abort(), ms);
  };
  wait(STALL_MS);
  const onUploadProgress = ({ loaded, total }) => wait(total && loaded >= total ? REPLY_MS : STALL_MS);
  try {
    return (await api.post(base, body, { ...options, timeout: 0, signal: stop.signal, onUploadProgress })).data;
  } finally {
    clearTimeout(timer);
  }
}

const quickAssessmentService = {
  list: async () => (await api.get(base)).data.preparations,
  get: async (id) => (await api.get(`${base}/${id}`, { timeout: 15000 })).data,
  start: async (id, settings, files) => {
    const body = new FormData();
    body.append('request_id', id);
    body.append('settings', JSON.stringify(settings));
    append(body, 'student_file', files.students);
    append(body, 'question_file', files.questions);
    append(body, 'answer_key_file', files.keys);
    try {
      return await send(body);
    } catch (failure) {
      if (failure.response && failure.response.status < 500) throw failure; // refused: the server's words stand
      // No answer isn't no pile: if the server has this start's id, go on to it, so nothing is sent and paid twice.
      return quickAssessmentService.get(id).catch(() => {
        throw failure;
      });
    }
  },
  resume: async (id, revision, groups, config, files) => {
    const body = new FormData();
    body.append('revision', revision);
    if (groups) body.append('groups', JSON.stringify(groups));
    if (config) body.append('config', JSON.stringify(config));
    append(body, 'question_file', files.questions);
    append(body, 'answer_key_file', files.keys);
    return (await api.post(`${base}/${id}/resume`, body, options)).data;
  },
  remove: async (id) => (await api.delete(`${base}/${id}`)).data,
  page: async (id, source, page) =>
    (
      await api.get(`${base}/${id}/pages/${source}/${page}`, {
        responseType: 'blob',
      })
    ).data,
};

export default invalidateAfter(quickAssessmentService, ['start', 'resume', 'remove'], cacheFamilies.assessment);
