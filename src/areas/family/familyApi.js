// The one way parent mode reaches the server: every family and children call, and the cache keys they use.
// Pages and hooks call these, never the API client (Phase 1.37, S2.2; SOT B0).
// Area: family

import api from '../../services/api';

const CHILDREN = '/api/parent/settings/manual-learners';
const child = (childId) => `/api/family/children/${childId}`;
const data = (request) => request.then((response) => response.data);
// Uploads are multipart bodies, which the browser labels itself, and may take minutes.
const multipart = (timeout) => ({ timeout, headers: { 'Content-Type': undefined } });

/** React Query keys, as parent mode has always used them: scoped by session, adult and child. */
export const familyKeys = {
  children: (generation, userId) => ['family', generation, userId, 'children'],
  topics: (generation, userId) => ['family', generation, userId, 'topics'],
  help: () => ['family', 'help'], // the numbers to ring, the same for everybody
  child: (generation, userId, childId) => ['family', generation, userId, childId],
  material: (generation, userId, childId, id) => ['family', generation, userId, childId, 'material', id],
  activity: (generation, userId, childId, id) => ['family', generation, userId, childId, 'activity', id],
  activities: (generation, userId, childId, filter) => ['family', generation, userId, childId, 'activities', filter],
  library: (generation, userId, childId) => ['family', generation, userId, childId, 'library'], // and then the year
  chats: (generation, userId, childId) => ['family', generation, userId, childId, 'chats'],
  conversation: (generation, userId, childId, id) => ['family', generation, userId, childId, 'conversation', id],
  thingTalk: (generation, userId, childId, id) => ['family', generation, userId, childId, 'talk', id],
};

/** Each call returns the response's data. A config is passed on to the API client (a signal, params). */
export const familyApi = {
  // The parent's children, which the parent module keeps.
  children: (config) => data(api.get(CHILDREN, config)),
  saveChild: (childId, body, { edit }) =>
    data(edit ? api.patch(`${CHILDREN}/${childId}`, body) : api.put(`${CHILDREN}/${childId}`, body)),
  removeChild: (childId) => data(api.delete(`${CHILDREN}/${childId}`)),

  // Who can help: { text }, the numbers that stand under something serious, too.
  help: (config) => data(api.get('/api/family/help', config)),

  // "Listen": the words as one MP3 in the warm voice (ui/player.js).
  speech: (text, config) => data(api.post('/api/family/speech', { text }, { ...config, responseType: 'blob' })),

  // A child's starter topics and materials.
  topics: (config) => data(api.get('/api/family/topics', config)),
  addTopic: (childId, id, topicId) => data(api.put(`${child(childId)}/topics/${id}`, { topicId })),
  // A school year's books and topics ("Books", "Topics"), without an AI.
  library: (childId, year, config) => data(api.get(`${child(childId)}/library`, { ...config, params: { year } })),
  material: (childId, id, config) => data(api.get(`${child(childId)}/materials/${id}`, config)),
  // `small`: a picture of at most 400 px, for a small place on a page.
  materialFile: (childId, id, index, { small = false } = {}) =>
    data(
      api.get(`${child(childId)}/materials/${id}/files/${index}`, {
        responseType: 'blob',
        params: small ? { small: 1 } : undefined,
      })
    ),
  uploadMaterial: (childId, id, form, onUploadProgress, config) =>
    data(api.put(`${child(childId)}/materials/${id}`, form, { ...multipart(120000), onUploadProgress, ...config })),
  /** Some pages of a long file as a file of its own: { materialId, index, first, last }. */
  choosePages: (childId, id, pages) => data(api.put(`${child(childId)}/materials/${id}/pages`, pages)),

  // Activities, their attempts and their saved progress.
  activity: (childId, id, config) => data(api.get(`${child(childId)}/activities/${id}`, config)),
  listActivities: (childId, filter, config) =>
    data(api.get(`${child(childId)}/activities`, listConfig(filter, config))),
  startActivity: (childId, id, body) => data(api.put(`${child(childId)}/activities/${id}`, body)),
  /** The parent's word on a homework's answer, by its place in the checks: it's right, or as it was marked. */
  countAnswer: (childId, activityId, place, right) =>
    data(api.put(`${child(childId)}/activities/${activityId}/answers/${place}`, { right })),
  saveAttempt: (childId, activityId, id, answers) =>
    data(api.put(`${child(childId)}/activities/${activityId}/attempts/${id}`, { answers })),
  progress: (childId, activityId, config) =>
    data(api.get(`${child(childId)}/activities/${activityId}/progress`, config)),
  saveProgress: (childId, activityId, body) =>
    data(api.put(`${child(childId)}/activities/${activityId}/progress`, body)),

  // Chats: the latest, one by id, the list, and their messages, materials and dictations.
  latestChat: (childId, config) => data(api.get(`${child(childId)}/conversation`, config)),
  chat: (childId, id, config) => data(api.get(`${child(childId)}/conversations/${id}`, config)),
  chats: (childId, config) => data(api.get(`${child(childId)}/conversations`, config)),
  /** The one talk about a homework, a quiz or a test, `thing`; its `id` is null until somebody asks. */
  thingTalk: (childId, thing, config) => data(api.get(`${child(childId)}/activities/${thing}/talk`, config)),
  /** `about` is a thing's id. Its talk may be there already: go on with the `id` that comes back. */
  newChat: (childId, id, about) => data(api.put(`${child(childId)}/conversation/${id}`, about ? { about } : undefined)),
  updateChat: (childId, id, body) => data(api.patch(`${child(childId)}/conversations/${id}`, body)),
  setChatPreference: (childId, id, preference) =>
    data(api.patch(`${child(childId)}/conversation/${id}`, { preference })),
  sendMessage: (childId, id, payload) => data(api.put(`${child(childId)}/conversation/messages/${id}`, payload)),
  /** Takes a question out of its talk, with its answer. Refused while an answer is being made there. */
  takeOutMessage: (childId, id) => data(api.delete(`${child(childId)}/conversation/messages/${id}`)),
  dictation: (childId, chatId, id) => data(api.get(`${child(childId)}/conversations/${chatId}/dictations/${id}`)),
  sendDictation: (childId, chatId, id, form) =>
    data(api.put(`${child(childId)}/conversations/${chatId}/dictations/${id}`, form, multipart(110000))),
};

// The list's query: `kind` may repeat (?kind=quiz&kind=check), which the API client's own params wouldn't write.
function listConfig({ kind, before, limit } = {}, config = {}) {
  const params = new URLSearchParams();
  [].concat(kind ?? []).forEach((value) => params.append('kind', value));
  if (before) params.set('before', before);
  if (limit) params.set('limit', String(limit));
  return { ...config, params };
}
