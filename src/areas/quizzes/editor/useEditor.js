// The quiz editor's state and saving (Phase 1.46, SOT-1.3, SOT-11): load, change, autosave a draft after 2 s of quiet,
// save on request after the full checks, add pictures. Every save runs through saveQueue.js (Phase 1.52 S1.2).
// Area: quizzes

import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { isKept } from '../untitled';
import { getQuiz, saveQuiz, uploadPicture } from './api';
import { quizProblems } from './draft';
import { audienceFrom, idsByKey, initialState, newQuiz, payloadOf, quizFrom, reduce } from './editorState';
import { createSaveQueue } from './saveQueue';

export const AUTOSAVE_MS = 2000;
export const PICTURE_MAX_BYTES = 5 * 1024 * 1024; // the server's limit

// The new quiz's own address, without telling the router: it would play the page's entrance again while the teacher
// types. A reload or Back then opens the quiz from its address.
const showAddress = (quizId) => window.history.replaceState(window.history.state, '', `/quizzes/${quizId}/edit`);

export default function useEditor(quizId) {
  const [state, dispatch] = useReducer(reduce, quizId, (id) => initialState(id ? null : newQuiz()));
  const [loadError, setLoadError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [save, setSave] = useState({ phase: 'idle', at: null, error: null });
  const latest = useRef(state);
  // The queue runs one save or upload at a time, and knows at once what the server has (the state follows on the next
  // render): the new quiz's id and the version saved. savedIds is each question's saved id by its key, for a picture.
  const [queue] = useState(() => createSaveQueue(() => latest.current));
  const savedIds = useRef({});
  const savedTitle = useRef(''); // the title the server has: the library finds the quiz by it, for Share
  const open = useRef(false); // whether the page is still there when a save's reply comes

  useLayoutEffect(() => {
    latest.current = state;
    queue.know(state.savedVersion);
  });

  useEffect(() => {
    if (!quizId) return undefined;
    const controller = new AbortController();
    getQuiz(quizId, { signal: controller.signal })
      .then((data) => {
        const loaded = quizFrom(data);
        savedTitle.current = data.title;
        savedIds.current = Object.fromEntries(loaded.questions.map((question) => [question.key, question.id]));
        dispatch({ type: 'load', quiz: loaded });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setLoadError(error);
      });
    return () => controller.abort();
  }, [quizId, attempt]);

  const reload = useCallback(() => {
    setLoadError(null);
    setAttempt((count) => count + 1);
  }, []);

  // Saves the quiz now, after the checks its status needs: a draft is held only while it's empty (and by a post quiz's
  // link); any other quiz needs a title and every question finished (SOT-1.3). Resolves to { ok, id, ids } or
  // { ok: false, problems | error }.
  // A quiz with no id is created by the first save only: the queue gives every later save that id (S1.2).
  const saveNow = useCallback(
    () =>
      queue.save(async ({ quiz, version, id, saved }) => {
        const problems = quizProblems(quiz, { draft: quiz.status === 'draft' });
        if (problems.length) return { ok: false, problems };
        const keys = quiz.questions.map((question) => question.key);
        setSave((now) => ({ ...now, phase: 'saving', error: null }));
        try {
          const data = await saveQuiz(id, payloadOf(quiz));
          // At once, so a save waiting behind this one replaces the quiz and never creates it again.
          saved(data.id, version);
          savedTitle.current = data.title ?? quiz.title;
          const ids = idsByKey(keys, data.questions);
          savedIds.current = ids;
          dispatch({ type: 'saved', id: data.id, ids, version, audience: audienceFrom(data) });
          if (!id && open.current) showAddress(data.id); // left meanwhile: the address is another page's
          setSave({ phase: 'saved', at: Date.now(), error: null });
          return { ok: true, id: data.id, ids, data };
        } catch (error) {
          setSave({ phase: 'failed', at: null, error });
          return { ok: false, error };
        }
      }),
    [queue]
  );

  const { quiz, version } = state;
  const changed = version > state.savedVersion;
  const autosave = Boolean(quiz && quiz.status === 'draft' && isKept(quiz) && changed);
  useEffect(() => {
    if (!autosave) return undefined;
    const timer = setTimeout(() => void saveNow(), AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [autosave, version, saveNow]);

  // Leaving the page another way, such as the sidebar, still saves a draft's last changes.
  const saveOnLeaving = useCallback(() => {
    const { quiz: last, version: now } = latest.current;
    if (last?.status === 'draft' && isKept(last) && now > queue.savedVersion()) void saveNow();
  }, [queue, saveNow]);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
      saveOnLeaving();
    };
  }, [saveOnLeaving]);

  // Leaving with unsaved work asks first.
  const unsaved = Boolean(quiz && (changed || save.phase === 'saving'));
  useEffect(() => {
    if (!unsaved) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  // A question's picture, stored against its saved id: the quiz is saved first if it has changes, then the picture
  // goes to the question's id as that save left it.
  const addPicture = useCallback(
    async (key, file) => {
      if (file.size > PICTURE_MAX_BYTES) return { ok: false, error: new Error('Pictures can be up to 5 MB.') };
      const result = await saveNow();
      if (!result.ok) return result;
      return queue.exclusive(async () => {
        const questionId = savedIds.current[key];
        if (!questionId) return { ok: false, error: new Error("Couldn't save the question. Try again.") };
        try {
          const data = await uploadPicture(questionId, file);
          dispatch({ type: 'question', key, patch: { media_url: data.media_url }, alreadySaved: true });
          return { ok: true };
        } catch (error) {
          return { ok: false, error };
        }
      });
    },
    [queue, saveNow]
  );

  return {
    quiz,
    loadError,
    reload,
    dispatch,
    save,
    saveNow,
    changed,
    addPicture,
    savedTitle: () => savedTitle.current,
  };
}
