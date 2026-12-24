// Gets a question into its talk, with its files, and never twice (Phase 1.71, design B4, B12). No React in here, so the
// tests can send with a server of their own.
// Area: family

import { stillReading, talkChanged, talkPhotos } from './talkRules.js';

const MOST = 10; // files that the server takes with one question: the newest ones

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/** `api` is familyApi. `pending`: the question from before that may not be through, as ask() has kept it. */
export function talkSender({ api, childId, pending = null, wait = pause }) {
  let open = pending;
  let draftTalk = pending?.talkId ?? ''; // the id a new talk is made under, kept for a second try

  /** Makes the new talk already, for the microphone; its first question goes into it. */
  async function begin() {
    draftTalk ||= crypto.randomUUID();
    await api.newChat(childId, draftTalk);
    return draftTalk;
  }

  async function talkFor(chatId, files) {
    const id = chatId || (await begin());
    const talk = await api.chat(childId, id);
    let { revision, materialIds: held } = talk;
    for (const file of files) {
      if (!held.includes(file)) ({ revision, materialIds: held } = await api.attachMaterial(childId, id, file));
    }
    // The talk's files go along, and those are its questions': one that didn't get through may have left more in there.
    const asked = talkPhotos(talk.turns).filter((file) => !files.includes(file));
    return { id, revision, materialIds: [...asked, ...files].slice(-MOST) };
  }

  // A photo is read for a second or two before it can be asked about; the same send then works.
  async function deliver(request) {
    let waited = 0;
    let reread = false;
    for (;;) {
      try {
        return await api.sendMessage(childId, request.id, request.payload);
      } catch (error) {
        if (stillReading(error) && waited < 8) {
          waited += 1;
          await wait(2000);
        } else if (talkChanged(error) && !reread) {
          reread = true;
          const { revision } = await api.chat(childId, request.talkId);
          request.payload = { ...request.payload, revision };
        } else throw error;
      }
    }
  }

  async function send(request, { chatId, text, materialIds, detail, targetMessageId }, keep) {
    try {
      if (!request.payload) {
        const talk = await talkFor(chatId, materialIds);
        request.talkId = talk.id;
        request.payload = {
          conversationId: talk.id,
          revision: talk.revision,
          text,
          materialIds: talk.materialIds,
          detail,
          targetMessageId,
        };
        open = request;
        keep(request);
      }
      await deliver(request);
    } catch (error) {
      if (error.response && error.response.status < 500) open = null; // a "no" isn't sent again as it was
      throw error;
    }
    open = null;
    draftTalk = '';
    return request.talkId;
  }

  return {
    begin,
    /** The question that may not be through, or null. */
    pending: () => open,
    /** The talk has it after all. */
    arrived() {
      open = null;
    },
    /**
     * Sends a question: { chatId ('' for a new talk), text, materialIds, detail, targetMessageId }. Gives its `id`, and
     * `sent`, which ends with the talk's id. The same question again is the same one, with the same id, in the same talk:
     * never asked twice. `keep(pending)` is called right before it goes out.
     */
    ask(question, keep = () => {}) {
      const { chatId, text, materialIds, detail, targetMessageId } = question;
      const signature = JSON.stringify([chatId, text, materialIds.join(), detail, targetMessageId]);
      const request =
        open?.signature === signature ? open : { id: crypto.randomUUID(), signature, materialIds, talkId: '' };
      return { id: request.id, sent: send(request, question, keep) };
    },
  };
}
