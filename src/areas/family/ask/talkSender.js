// Gets one question into its talk, and never twice (Phase 1.71, design B4, B12): one whose photo is still being read waits for
// it, and a talk that changed on another phone is read again. No React in here, so the tests can send with a server of their own.
// Area: family

import { ANOTHER_WAY, stillReading, talkChanged } from './talkRules.js';

const READING = 8; // times that a photo may still be read, two seconds each

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/**
 * `question` is one of line.js, and keeps its id, so that the server never takes it twice. `talk` is the talk as the page has
 * it, { id, revision }, without an id before the first question. `open()` makes it, or finds the one that's there, and gives its
 * id; `read(id)` gives the talk, `send(id, payload)` asks. Gives the talk's id.
 */
export async function deliver(question, talk, { open, read, send, wait = pause }) {
  const { id, text, materialIds, asked } = question;
  const here = talk?.id ? talk : await read(await open());
  const detail = text === ANOTHER_WAY ? 'expanded' : 'brief';
  const payload = { conversationId: here.id, revision: here.revision, text, materialIds, detail };
  if (asked) payload.asked = asked.place;
  let waited = 0;
  let isRead = false;
  for (;;) {
    try {
      await send(id, payload);
      return here.id;
    } catch (error) {
      if (stillReading(error) && waited < READING) {
        waited += 1;
        await wait(2000);
      } else if (talkChanged(error) && !isRead) {
        isRead = true;
        payload.revision = (await read(here.id)).revision;
      } else throw error;
    }
  }
}
