// The teacher's message before its answer, in both chats (Phase 1.64, R6): it shows at once, stays on screen, and goes
// out again from the same bubble if it didn't go. Pure, so the race that lost it can't come back unseen.
// Area: chat

import { v4 as uuidv4 } from 'uuid';

// chatService's own words for a failed start (services/chatService.js): ours, not a reason the server gave.
const OUR_WORDS = 'Failed to start new chat.';

/** The teacher's message as a bubble, made before anything is sent so it shows at once. */
export const userBubble = (text, fileId = null) => ({
  id: `msg_user_${uuidv4()}`,
  role: 'user',
  content: text,
  file_id: fileId,
});

/**
 * `messages` with a new first message added. A first message that didn't go is dropped: the teacher has chosen to say
 * something else, and two bubbles with one "Not sent." between them would read as two messages.
 */
export const withBubble = (messages, bubble) => [...messages.filter((message) => !message.notSent), bubble];

/**
 * Whether the Assistant page keeps the messages it shows when `sessionId` opens: only for the chat it has just made,
 * whose first message is on screen but not yet saved on the server. A history read then can win the race and come
 * back empty, which wiped the bubble (D21). Reopening a chat, a reload and a second new chat all load as usual.
 */
export function keepOnScreen(sessionId, justCreatedId) {
  return Boolean(sessionId) && sessionId === justCreatedId;
}

/**
 * The server's own reason for refusing a first message (the response's `detail`), or null when it gave none: no reply
 * came, or the words are chatService's. `error` is what chatService throws (apiError): its message is the server's
 * detail when there was one, and it carries the response's status.
 */
export function notSentReason(error) {
  const answered = typeof error?.status === 'number' && !error.isAxiosError; // a raw axios error has no reason of ours
  return answered && error.message && error.message !== OUR_WORDS ? error.message : null;
}

/** `messages` with the bubble `id` marked as not sent: it keeps its place and words, and shows "Not sent.". */
export function markNotSent(messages, id, reason) {
  return messages.map((message) => (message.id === id ? { ...message, notSent: { reason } } : message));
}

/** The same bubble sending again (Try again): the mark goes, and no second copy is made. */
export function markSending(messages, id) {
  return messages.map((message) => (message.id === id ? { ...message, notSent: null } : message));
}
