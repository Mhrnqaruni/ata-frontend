// The quiz list's calls about sharing (Phase 1.51 S5.2; Phase 1.52 S4.1; SOT-2, SOT-7): the colleagues' list, share with
// everyone or chosen teachers, stop sharing and a copy. All here, so a change in the server's answers is one edit.
// Area: quizzes

import api from '../../../services/api';
import { cacheFamilies, invalidateAfter } from '../../../services/queryCache';
import { readSharedWith } from '../../organizations/share/shareRules';
import { SHARE } from '../../organizations/share/shareWords';
import { call, getLibrary } from './api';
import { readShared, refusalWords } from './sharing';
import { SHARING } from './sharingWords';
import { LIBRARY } from './words';

const quizPath = (quizId) => `/api/quizzes/${encodeURIComponent(quizId)}`;

// A call whose refusals say what design §3.7 says: `kind` is 'share', 'unshare' or 'copy'.
const asking = (kind) => async (request, fallback) => {
  try {
    return await call(request, fallback);
  } catch (error) {
    error.message = refusalWords(error, kind);
    throw error;
  }
};

// GET /api/quiz-library/shared: { items } of the colleagues' shared quizzes in the organisation this tab works in,
// newest share first, slim (no classes, audience or questions: there's no preview this phase) and with no paging. It asks
// for what was shared with the teacher, an admin too (the server's view=all, every share there, has no screen: design §7).
export const getSharedQuizzes = async ({ signal } = {}) =>
  readShared(await call(() => api.get('/api/quiz-library/shared', { signal }), SHARING.loadFailed));

// Who has one of the teacher's own quizzes, for the editor's Share button: the library is the one read that says
// (`shared_with`), so this finds the quiz there by its saved title, as the editor finds its tags.
const EVERY_STATE = ['draft', 'ready', 'live', 'homework', 'finished', 'archived'];
export async function getQuizSharing(quizId, title) {
  const page = await getLibrary({ q: title, state: EVERY_STATE, limit: 100 });
  const item = page.items.find((each) => each.id === quizId);
  if (!item) throw new Error(SHARE.openFailed);
  return readSharedWith(item.shared_with);
}

const commands = {
  // POST /api/quizzes/{id}/share { scope: 'everyone' | 'people', user_ids } (no body is everyone) and /unshare (answers
  // { quiz_id, shared_at, shared_with }): the owner shares a quiz of the organisation that isn't archived or empty, and once
  // it's shared the owner or an admin changes who has it or stops it. Archiving and deleting a quiz stop it too.
  shareQuiz: (quizId, { scope, userIds = [] }) =>
    asking('share')(
      () => api.post(`${quizPath(quizId)}/share`, { scope, user_ids: scope === 'people' ? userIds : [] }),
      SHARE.failed
    ),
  unshareQuiz: (quizId) => asking('unshare')(() => api.post(`${quizPath(quizId)}/unshare`), SHARE.failed),
  // POST /api/quizzes/{id}/copy: a draft copy for the teacher, with no classes, audience or tags, named `name` (the server
  // would say "Copy of …"). The source is a colleague's shared quiz, or the teacher's own from Personal. `target` is
  // 'active' (the space this tab works in: Make a copy on Shared with me) or an organisation's id (Personal's Copy to
  // ⟨Org⟩). Answers the copy, { id, title, workspace_id }.
  copyToSpace: (quizId, { name, target = 'active' }) =>
    asking('copy')(() => api.post(`${quizPath(quizId)}/copy`, { new_title: name, target }), LIBRARY.actionFailed),
};

export const { shareQuiz, unshareQuiz, copyToSpace } = invalidateAfter(
  commands,
  Object.keys(commands),
  cacheFamilies.quiz
);

// The Share dialog's save: choice is { scope: 'none' | 'everyone' | 'people', userIds }; 'none' stops sharing.
export const setSharing = (quizId, { scope, userIds }) =>
  scope === 'none' ? unshareQuiz(quizId) : shareQuiz(quizId, { scope, userIds });
