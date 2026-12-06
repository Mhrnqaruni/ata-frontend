// The assistant socket's two decisions as plain functions: what a send does, and what a close tells the teacher.
// Area: chat

// WebSocket.readyState values, written out so these rules run in node, where there's no browser socket.
const CONNECTING = 0;
const OPEN = 1;

export const SIGNED_OUT_WORDS = 'Your sign-in has ended. Sign in again to keep chatting.';
export const CONNECTION_LOST_WORDS = 'The connection to the assistant was lost. Reload the page to keep chatting.';
export const CHAT_ENDED_WORDS = "This chat can't continue. Start a new chat.";

// The backend's close reasons (chatbot_router.py and socket_auth.py): the sign-in has ended.
const SIGN_IN_ENDED = ['Invalid or missing token', 'Please sign in again'];

/**
 * What sendMessage does with a message, from the socket's readyState (undefined when there's no socket yet):
 * "send" on an open socket, "queue" while it connects (the message goes out when it opens), otherwise "lost".
 */
export function sendRule(readyState) {
  if (readyState === OPEN) return 'send';
  if (readyState === CONNECTING) return 'queue';
  return 'lost';
}

const rule = (words, { checkSignIn = false, spaceEnded = false } = {}) => ({ words, checkSignIn, spaceEnded });

/**
 * What the close of the current socket tells the teacher: { words, checkSignIn, spaceEnded }, or null when it says
 * nothing (a later send then says the connection was lost).
 *   checkSignIn: the sign-in may have ended, so the app should check it, and sign out if it has.
 *   spaceEnded:  the organisation is gone for this person, so the app should return to Personal.
 */
export function closeRule(code, reason) {
  if (code === 4403 && reason === 'SPACE_ACCESS_ENDED') return rule(CHAT_ENDED_WORDS, { spaceEnded: true });
  if (code !== 1008) return null;
  if (SIGN_IN_ENDED.includes(reason)) return rule(SIGNED_OUT_WORDS, { checkSignIn: true });
  // The sign-in message didn't arrive in time, or was bad: the token itself may still be fine.
  if (reason === 'Authentication required') return rule(CONNECTION_LOST_WORDS);
  if (reason === 'SPACE_INVALID') return rule(CHAT_ENDED_WORDS, { spaceEnded: true });
  return rule(CHAT_ENDED_WORDS);
}
