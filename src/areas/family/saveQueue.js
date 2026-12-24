// The saves of one place, one at a time and in their order (Phase 1.71). A save that got no answer may have arrived, so
// the very same request goes again before anything newer: the server takes it once, and the newest place wins.
// Area: family

/**
 * `send({ revision, requestId, data })` saves; `read()` gets the saved { revision, data }. With `further(mine, theirs)`
 * a clash with another phone is settled without a word, and `take(theirs)` gets the place when theirs is further.
 */
export function saveQueue({ send, read, further, take, live = () => true, newId = () => crypto.randomUUID() }) {
  let revision = 0;
  let next = null; // the newest place, not sent yet
  let sent = null; // a request that got no answer
  let busy = false;

  async function run() {
    let clashes = 0; // in a row; after three it's said
    while ((sent || next) && live()) {
      const body = sent ?? { revision, requestId: newId(), data: next };
      if (!sent) next = null;
      sent = null;
      try {
        revision = (await send(body)).revision;
        clashes = 0;
      } catch (error) {
        const status = error?.response?.status;
        if (!status || status >= 500) {
          sent = body;
          return error;
        }
        next ??= body.data;
        if (status !== 409 || !further || ++clashes > 3) return error;
        try {
          const latest = await read();
          revision = latest.revision;
          if (further(next, latest.data) !== next) {
            next = null;
            take(latest.data);
          }
        } catch (unread) {
          return unread;
        }
      }
    }
    return null;
  }

  return {
    get busy() {
      return busy;
    },
    get waiting() {
      return Boolean(sent || next);
    },
    put(data) {
      next = data;
    },
    /** A place read from the server replaces whatever waited. */
    seen(at) {
      revision = at;
      next = null;
      sent = null;
    },
    /** Sends what waits: null when all is saved, else the error; undefined when it is at it already. */
    async flush() {
      if (busy) return undefined;
      busy = true;
      try {
        return await run();
      } finally {
        busy = false;
      }
    },
  };
}
