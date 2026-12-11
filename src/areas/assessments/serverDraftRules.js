// The server draft's rules (Phase 1.64, SOT-3, T-C2): what an opened draft shows, a closed draft's words, a save's
// answer, and the saver that sends the edits. No service import, so the tests run them with a stand-in save.
// Area: assessments

// design.md §5: one set of words for a closed draft opened, and for a save or Start the server refused (Q2-3).
const CLOSED = {
  started: 'This draft has already been started.',
  removed: 'This draft was deleted.',
  replaced: 'This draft was read again elsewhere.',
  changed: 'This draft was changed on another device.',
};

/** The words for a closed draft, from the status view's `closed_reason` or a 409's `reason`; '' for any other. */
export const closedWords = (reason) => CLOSED[reason] || '';

/**
 * What opening a draft by its id shows (SOT-3): `closed`, a closed draft's words, checked first (Q1-13); `otherSpace`,
 * true for an open draft in the other space (Q2-16); and `config`, the saved edits if there are any, or else what was
 * read (null while it's being read).
 */
export function opening(data) {
  return {
    closed: closedWords(data.closed_reason),
    otherSpace: !data.closed_reason && Boolean(data.other_space),
    config: data.draft?.savedConfig || data.result || null,
  };
}

/**
 * Where a failed reading goes back to (SOT-4, Q2-19): the open draft a Read again or Draft with AI was to replace,
 * which the status view keeps (`replaces_analysis_id`), so it holds after a reload too; else nowhere (null).
 */
export const backTo = (data) => (['failed', 'interrupted'].includes(data?.status) && data.replaces_analysis_id) || null;

/**
 * Whether the edits can be saved now (`ready`), and whether saving is paused while they could still change (`paused`:
 * the subtitle then says Changes not saved, never Draft saved; QD gap 3, D44). The open draft's own reading counts as
 * complete even while `analysis` is cleared, as Draft with AI does for its request, which a refusal leaves cleared.
 */
export function savingState({ retry, closed, otherSpace, analysisId, draftId, analysis, status, config }) {
  const shut = Boolean(retry || closed || otherSpace);
  const complete = (Boolean(draftId) && analysisId === draftId) || analysis?.status === 'completed';
  const idle = !['parsing', 'submitting'].includes(status);
  const ready = !shut && complete && idle && Boolean(config);
  return { ready, paused: Boolean(draftId) && !shut && idle && !ready };
}

/**
 * What a save's answer means: 'saved'; 'ignored', a 409 after the wizard's own Start (Q1-11); 'stopped', any other 409
 * (started, deleted or read again elsewhere, or changed on another device: Q1-12), so saving stops and its words show;
 * or 'failed', so the subtitle says Changes not saved until a save works.
 */
export function saveOutcome(error, { started = false } = {}) {
  if (!error) return 'saved';
  if (error.status !== 409) return 'failed';
  return started ? 'ignored' : 'stopped';
}

/** A refused save's or Start's words: by the 409's `reason` (analysisService keeps it on the error), else its own. */
export const refusalWords = (error) => closedWords(error.reason) || error.message;

export const WAIT_MS = 1000; // after the last change (debounced, about 1 s)
export const RETRY_MS = 10000; // after a failed save

// The browser's clock; the tests pass their own.
const timers = { later: (run, ms) => setTimeout(run, ms), cancel: (timer) => clearTimeout(timer) };

/**
 * The saver behind useServerDraft. `save(id, body)` sends a save; `report` gets `{ failed }` or `{ refused }`.
 * `see(id, body, savedAt)`: the wizard's draft now (`body` null while nothing may save); it returns 'opened' when a
 * draft opens, or a new reading replaces it. `stop()`: Start cancels a waiting save, and a save refused after it is
 * ignored (Q1-11). `resume()`: Start failed, so saving goes on, unless a save was refused. `end()`: the page closed.
 */
export function createSaver(save, report, clock = timers) {
  let opened = null; // the reading whose draft this is
  let base = null; // the savedAt it opened with, or last got back (baseSavedAt)
  let sent = null; // what the server holds, as opened or last saved
  let latest = { id: null, body: null };
  let busy = false;
  let stopped = false;
  let started = false;
  let refused = false; // a save was refused: nothing saves again
  let timer = null;
  const later = (ms) => {
    clock.cancel(timer);
    timer = clock.later(run, ms);
  };
  async function run() {
    const { id, body } = latest;
    if (busy || stopped || !body || id !== opened || body === sent) return;
    busy = true;
    let wait = WAIT_MS;
    try {
      const { savedAt } = await save(id, { ...JSON.parse(body), baseSavedAt: base });
      base = savedAt;
      sent = body;
      report({ failed: false });
    } catch (error) {
      const outcome = saveOutcome(error, { started });
      if (outcome === 'stopped') {
        stopped = refused = true;
        report({ refused: refusalWords(error) });
      } else if (outcome === 'failed') {
        report({ failed: true });
        wait = RETRY_MS;
      }
    } finally {
      busy = false;
      // A change made while this save ran is saved next: one save at a time.
      if (!stopped && latest.id === opened && latest.body && latest.body !== sent) later(wait);
    }
  }
  return {
    see(id, body, savedAt) {
      latest = { id, body };
      if (!body) return null;
      if (id !== opened) {
        opened = id;
        base = savedAt ?? null;
        sent = body;
        return 'opened';
      }
      if (!stopped && body !== sent) later(WAIT_MS);
      return null;
    },
    stop() {
      clock.cancel(timer);
      stopped = true;
      started = true;
    },
    resume() {
      started = false;
      if (refused) return;
      stopped = false;
      if (latest.id === opened && latest.body && latest.body !== sent) later(WAIT_MS);
    },
    end: () => clock.cancel(timer),
  };
}

/**
 * Start grading from a draft (Step 15, Q1-11, design §3.6). `run()` sends it, after the saver stops. A started draft
 * leaves the drafts list (`refresh`). A 409 (the draft was started, deleted or read again) gives its words to `refuse`,
 * and nothing saves again; any other failure lets saving go on. The error goes on to the wizard either way, `shown`
 * after a 409, so the wizard doesn't say it twice.
 */
export async function startDraft(saver, run, { refuse, refresh }) {
  saver.stop();
  try {
    const result = await run();
    refresh();
    return result;
  } catch (error) {
    const words = error?.status === 409 ? refusalWords(error) : '';
    if (words) refuse(words);
    else saver.resume();
    throw Object.assign(error, { shown: Boolean(words) });
  }
}
