// Sends what a phone keeps of a try (tryRules.js), one request after the other, and hands it in once that was asked for.
// Without React, so that tests/familyTestTry.test.mjs can play the server.
// Area: family

import { received, toSend, tryNow } from './tryRules.js';

/** Whether it goes again by itself: nothing came back, or the server is busy. A clear "no" waits for a press. */
export function goesAgain(error) {
  const status = error?.response?.status;
  return !status || status >= 500 || status === 408 || status === 429;
}

/**
 * `read()` gives the kept try and `write(kept)` keeps it; `api` has `answer(body)` and `handIn({ id, … })`, which both give
 * the whole test back, and `take(state)` shows it. `live()`: still the same person at this phone.
 */
export function trySender({ read, write, api, take, live = () => true }) {
  let running = null;

  async function run() {
    while (live()) {
      const kept = read();
      const body = kept && toSend(kept);
      if (!body && !kept?.handIn) return null;
      let state;
      try {
        state = body ? await api.answer(body) : await api.handIn(kept.handIn);
      } catch (error) {
        return error;
      }
      if (!live()) return null;
      const now = read(); // the child may have gone on meanwhile
      const next = body ? received(now, body, state) : { ...now, handIn: null };
      take(state);
      write(tryNow(next, state));
    }
    return null;
  }

  /** Sends all that waits: null when the server has it, otherwise the error. While it's at it, it's the same call. */
  return () => (running ??= run().finally(() => (running = null)));
}
