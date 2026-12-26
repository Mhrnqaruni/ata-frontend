// Whether MySmartTeach's API can be reached, for the "back shortly" dialog (Phase 1.69 SOT-5 item 2; design.md §3.4).
// A failed call, a live link down 8 s or the device going offline starts one health check; the dialog needs it to fail.
// Area: platform

import { useEffect, useSyncExternalStore } from 'react';
import { queryClient } from './queryCache.js';

export const WATCH = {
  fastMs: 5000, // the polls while the dialog shows: every 5 s for its first 2 minutes,
  fastForMs: 120000,
  slowMs: 15000, // then every 15 s,
  jitter: 0.3, // each ±30% at random, so many tabs never ask at once
  refreshSpreadMs: 10000, // when the API answers, each tab refreshes its visible page after a random 0–10 s (R2-Q39)
  longWaitMs: 180000, // the dialog's long-wait line, after 3 minutes
  offlineGraceMs: 5000, // the device offline this long before it's checked: a short Wi-Fi drop shows nothing
  linkDownMs: 8000, // a live room's socket down this long, as its own "Still trying" line (LiveRoom.jsx)
  timeoutMs: 5000, // each health check, and each check of the app's own address
};

// cause: null while hidden, 'down' (the API doesn't answer) or 'offline' (this device); since: when the dialog showed.
const HIDDEN = Object.freeze({ cause: null, since: null });
let state = HIDDEN;
let checking = false;
let polling = false;
let poller = null;
let offlineTimer = null;
let waiting = []; // nextTry()'s callers, until the API answers
const listeners = new Set();

function set(next) {
  state = next;
  listeners.forEach((listener) => listener());
}
export const getWatch = () => state;
export function subscribeWatch(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const jittered = (ms) => ms * (1 - WATCH.jitter + Math.random() * 2 * WATCH.jitter);
// The polls and the refresh never keep a Node test's process running (a browser's timers are numbers: nothing to do).
const inBackground = (timer) => (timer?.unref?.(), timer);
const appReply = (data) => data !== null && typeof data === 'object' && ('detail' in data || 'code' in data);

// Whether a failed API call could mean the API is down: no reply at all (not a cancel), or a 502, 503 or 504 that isn't
// the app's own JSON reply, such as nginx's page. The app's own 503s ("still processing", helper_down, the AI budget)
// never count, and neither does any other status.
export function looksDown(error) {
  if (!error?.isAxiosError || error.code === 'ERR_CANCELED') return false;
  const response = error.response;
  if (!response) return true;
  return [502, 503, 504].includes(response.status) && !appReply(response.data);
}

async function timed(url, init) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WATCH.timeoutMs);
  try {
    return await fetch(url, { ...init, cache: 'no-store', signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// The API's health check (no sign-in, SOT-5 item 1): 200 only when the API and its database answer.
async function apiAnswers() {
  try {
    return (await timed(`${import.meta.env.VITE_API_BASE_URL}/api/health`, { credentials: 'omit' })).ok;
  } catch {
    return false;
  }
}

// The app's own address is on Vercel, apart from the API's server: any reply from it means this device is online.
export async function appAnswers() {
  try {
    await timed(`${globalThis.location?.origin ?? ''}/`, { method: 'HEAD' });
    return true;
  } catch {
    return false;
  }
}

const causeNow = async () => (globalThis.navigator?.onLine === false || !(await appAnswers()) ? 'offline' : 'down');

// One check at a time, and none while the dialog shows: its polls ask instead.
async function check() {
  if (checking || state.cause) return;
  checking = true;
  try {
    if (await apiAnswers()) return;
    const cause = await causeNow();
    set({ cause, since: Date.now() });
    schedule();
  } finally {
    checking = false;
  }
}

function schedule() {
  clearTimeout(poller);
  const fast = Date.now() - state.since < WATCH.fastForMs;
  poller = inBackground(setTimeout(poll, jittered(fast ? WATCH.fastMs : WATCH.slowMs)));
}

async function poll() {
  poller = null;
  if (polling || !state.cause) return;
  polling = true;
  try {
    if (await apiAnswers()) return back();
    const cause = await causeNow();
    if (cause !== state.cause) set({ ...state, cause }); // the words change in place; the dialog stays open
    schedule();
  } finally {
    polling = false;
  }
}

// The API answers: the dialog closes now; the visible page's data, and nextTry()'s callers, after a random 0–10 s.
// Only the active queries that are stale ask again, so a draft kept in the cache (family quizzes) is never touched.
function back() {
  clearTimeout(poller);
  poller = null;
  set(HIDDEN);
  const ready = waiting;
  waiting = [];
  const refresh = () => {
    void queryClient.refetchQueries({ type: 'active', stale: true });
    ready.forEach((resolve) => resolve());
  };
  inBackground(setTimeout(refresh, Math.random() * WATCH.refreshSpreadMs));
}

// From the API clients' error handlers (services/api.js, areas/owner/ownerApi.js); never from the logging calls.
export function noteFailure(error) {
  if (looksDown(error)) void check();
}
// A live room's socket has been down for linkDownMs: an idle room makes no other call that would notice.
export function noteLinkDown() {
  void check();
}
// The browser's offline and online events (BackShortly listens). Offline words show at once over an open dialog.
export function noteOffline() {
  if (state.cause) {
    if (state.cause !== 'offline') set({ ...state, cause: 'offline' });
    return;
  }
  clearTimeout(offlineTimer);
  offlineTimer = setTimeout(() => {
    if (globalThis.navigator?.onLine === false) void check();
  }, WATCH.offlineGraceMs);
}
export function noteOnline() {
  clearTimeout(offlineTimer);
  if (state.cause && !polling) {
    clearTimeout(poller);
    void poll();
  }
}

// When a call that met an outage is worth sending again (restore()'s sign-in read): once the API answers, if the
// dialog shows by then; otherwise after about 5 s.
export function nextTry() {
  return new Promise((resolve) => {
    setTimeout(() => (state.cause ? waiting.push(resolve) : resolve()), jittered(WATCH.fastMs));
  });
}

// { cause, since }, kept up to date.
export const useServerWatch = () => useSyncExternalStore(subscribeWatch, getWatch, getWatch);

// A live room's socket that stays down asks the watch (connected: the socket is open, or needn't be).
export function useLinkWatch(connected) {
  useEffect(() => {
    if (connected) return undefined;
    const timer = setTimeout(noteLinkDown, WATCH.linkDownMs);
    return () => clearTimeout(timer);
  }, [connected]);
}
