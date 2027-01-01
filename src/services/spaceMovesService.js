// The calls that bring a teacher's work into their organisation (Phase 1.58; SOT D1): where the work is, what would move, and
// the move itself, with the way to learn whether it worked when its answer was lost.
// Area: space_moves

import api from './api';
import { cacheFamilies, invalidateTeacher } from './queryCache';
import { looksDown, nextTry } from './serverWatch';

/** Where the teacher's work is, what can go back, and their newest move: { places, last_move, news }. */
export const getMoves = (signal) => api.get('/api/space-moves', { signal }).then(({ data }) => data);

/** One organisation as getMoves gives it now, or undefined when nothing of theirs is there or no answer comes in 3 seconds. */
export const findPlace = (id) =>
  getMoves(AbortSignal.timeout(3000)).then(
    ({ places }) => places.find((place) => place.id === id),
    () => undefined
  );

/** Until when each member of the organisation can take back the work they brought, by their id; for its admins. */
export const getLastDays = (organizationId, { signal } = {}) =>
  api
    .get('/api/space-moves/last-days', { params: { organization_id: organizationId }, signal })
    .then(({ data }) => Object.fromEntries(data.map((each) => [each.user_id, each.take_back_until])));

/** Everything the window shows before the press. It changes nothing. */
export const checkMove = (choice) => api.post('/api/space-moves/check', choice).then(({ data }) => data);

/** The work stands somewhere else now, so every stored list is old, here and in the other tabs. */
export const forgetWork = () => {
  void invalidateTeacher(cacheFamilies.all);
  void invalidateTeacher(['drafts'], false); // the other tabs take only what is in `all`; they read these again when looked at
};

// The server gave no answer of its own: no connection, or a page of the web server's in its place.
const unanswered = (error) => !error.response || looksDown(error);

// Whether the press with this id worked: its receipt, or null. Each look waits about 5 s first (while the "back shortly" dialog
// shows, until the server is back), so a move that was still being made has ended by then.
async function receiptOf(requestId) {
  for (;;) {
    await nextTry();
    try {
      const { last_move: last } = await getMoves();
      return last?.request_id === requestId ? last : null;
    } catch (error) {
      if (!unanswered(error)) return null;
    }
  }
}

/**
 * The press on the button: the receipt, or the server's refusal as an error. When no answer comes, `onLost` is told and the
 * server is asked whether it worked; if it didn't, the error is marked `lost`, and the same `request_id` can be sent again.
 */
export async function moveWork(request, onLost) {
  let receipt;
  try {
    receipt = (await api.post('/api/space-moves', request)).data;
  } catch (error) {
    if (!unanswered(error)) throw error;
    onLost();
    receipt = await receiptOf(request.request_id);
    if (!receipt) throw Object.assign(error, { lost: true });
  }
  forgetWork();
  return receipt;
}
