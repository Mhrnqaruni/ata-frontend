// Loads and autosaves a child's progress in one activity (quiz answers, card ratings) through the family API. Without
// internet the page goes on and saves later; with `further`, two phones never clash (Phase 1.71, SOT-B B4.1).
// Area: family

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { familyApi } from './familyApi';
import { sessionGeneration } from '../../services/queryCache';
import { saveQueue } from './saveQueue';

const CLASH = 'This was changed on another screen.';
const LATER = 'We can’t save this just now. You can go on.';
const filled = (initial, data) => (Object.keys(data).length ? { ...initial, ...data } : initial);

/**
 * Saves keep their order; a clash never overwrites another phone's work. `further(mine, theirs)`, when a page gives
 * it, says which of two places to go on from after a clash; without it the page says so.
 */
export default function useActivityProgress(activity, initial, { further } = {}) {
  const [value, setValue] = useState(initial),
    [ready, setReady] = useState(false),
    [error, setError] = useState(''),
    [saving, setSaving] = useState(false),
    [conflict, setConflict] = useState(false);
  const current = useRef(initial),
    alive = useRef(true),
    timer = useRef(null),
    stuck = useRef(''), // 'later': a save failed, and the next press tries again; 'clash': the page asks
    fresh = useRef(initial),
    pick = useRef(further);
  const generation = sessionGeneration();
  const { childId, id } = activity;
  const queue = useMemo(
    () =>
      saveQueue({
        send: (body) => familyApi.saveProgress(childId, id, body),
        read: async () => {
          const latest = await familyApi.progress(childId, id);
          return { revision: latest.revision, data: filled(fresh.current, latest.data) };
        },
        further: pick.current,
        take: (theirs) => {
          current.current = theirs;
          if (alive.current) setValue(theirs);
        },
        live: () => generation === sessionGeneration(),
      }),
    [childId, id, generation]
  );
  const flush = useCallback(async () => {
    if (stuck.current === 'clash' || !queue.waiting || queue.busy) return;
    if (alive.current) setSaving(true);
    const failure = await queue.flush();
    if (failure === undefined) return;
    const clash = failure?.response?.status === 409;
    if (failure) stuck.current = clash ? 'clash' : 'later';
    if (!alive.current) return;
    setSaving(false);
    setConflict(Boolean(failure) && clash);
    setError(failure ? (clash ? CLASH : LATER) : '');
  }, [queue]);
  useEffect(() => {
    alive.current = true;
    const controller = new AbortController();
    familyApi
      .progress(childId, id, { signal: controller.signal })
      .then((data) => {
        if (!alive.current) return;
        queue.seen(data.revision);
        const saved = filled(initial, data.data);
        current.current = saved;
        setValue(saved);
        setReady(true);
      })
      .catch((e) => {
        if (alive.current && e.code !== 'ERR_CANCELED') setError('Couldn’t load your place. Close and reopen this.');
      });
    return () => {
      alive.current = false;
      controller.abort();
      clearTimeout(timer.current);
      void flush();
    };
  }, [childId, id]);
  useEffect(() => {
    const warn = (event) => {
      if (queue.waiting || queue.busy) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [queue]);
  const update = (patch) => {
    if (!ready || stuck.current === 'clash') return;
    stuck.current = '';
    const next = { ...current.current, ...patch };
    current.current = next;
    setValue(next);
    setSaving(true);
    queue.put(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 250);
  };
  /** Send what waits once more: after "Try again", or when the internet is back. */
  const retry = () => {
    stuck.current = '';
    if (alive.current) {
      setError('');
      setConflict(false);
    }
    if (!queue.waiting) queue.put(current.current);
    void flush();
  };
  const back = useRef(retry);
  back.current = retry;
  useEffect(() => {
    const online = () => {
      if (stuck.current === 'later') back.current();
    };
    window.addEventListener('online', online);
    return () => window.removeEventListener('online', online);
  }, []);
  /** After a clash: load the version saved elsewhere and carry on from there. */
  const reload = async () => {
    try {
      const data = await familyApi.progress(childId, id);
      queue.seen(data.revision);
      stuck.current = '';
      const saved = filled(initial, data.data);
      current.current = saved;
      if (alive.current) {
        setValue(saved);
        setError('');
        setConflict(false);
      }
    } catch {
      if (alive.current) setError('Can’t load the latest right now. Check your internet.');
    }
  };
  return { value, update, ready, error, saving, conflict, retry, reload };
}
