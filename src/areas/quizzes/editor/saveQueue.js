// The quiz editor's save queue (Phase 1.52 S1.2, SOT-1): saves and picture uploads run one at a time, and a quiz that
// has no id yet is created exactly once. No React, so tests run it as it is.
// Area: quizzes

// read() gives the editor's newest { quiz, version }. It lags: React shows a save's reply only after it renders again,
// so a save that was waiting its turn can still read a quiz with no id. The queue therefore keeps the id a create
// gave back, and the newest version the server has, itself, and every save uses them (the Developer's finding, 23 Nov).
export function createSaveQueue(read) {
  let busy = null; // the job going on, which the next one waits for
  let createdId = null; // the id the first save was given, known before React shows it
  let savedVersion = 0; // the newest version the server has

  const know = (version) => {
    savedVersion = Math.max(savedVersion, version);
  };

  // Runs one job at a time, in the order asked, and the next one runs even if the one before it failed.
  async function exclusive(job) {
    while (busy) await busy.catch(() => undefined);
    const run = job();
    busy = run;
    try {
      return await run;
    } finally {
      busy = null;
    }
  }

  // One save, in its turn. It reads the quiz when its turn comes, so it holds every change made while it waited.
  // With an id and nothing newer than what the server has, there's nothing to save. Otherwise attempt(turn) makes
  // the call: turn is { quiz, version, id, saved }, where id is null for a create. attempt calls saved(id, version) the
  // moment the server replies, inside this turn, so the next save in the queue finds the id and replaces instead.
  function save(attempt) {
    return exclusive(() => {
      const { quiz, version } = read();
      const id = quiz.id ?? createdId;
      if (id && version <= savedVersion) return Promise.resolve({ ok: true, id, ids: {} });
      const saved = (newId, savedAt) => {
        createdId = newId;
        know(savedAt);
      };
      return attempt({ quiz, version, id, saved });
    });
  }

  return { exclusive, save, know, savedVersion: () => savedVersion };
}
