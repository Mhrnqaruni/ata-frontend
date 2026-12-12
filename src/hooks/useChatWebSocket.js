// Gives chat screens the assistant WebSocket: connect to a session, send messages, stream replies and charts in, and
// close it when the screen goes. Stage updates and disambiguation reach the page on window.currentChatWebSocket.
// Area: chat

import { useState, useRef, useCallback, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config';
import authService from '../services/authService';
import { endSpace, spaceHeader } from '../services/spaces';
import { limitFromMessage, openLimit } from '../areas/settings/planLimit';
import { CONNECTION_LOST_WORDS, closeRule, sendRule } from './chatSocketRules';

// An assistant message about the connection, in the thread like any other reply.
const botNote = (content) => ({ id: `msg_bot_${uuidv4()}`, role: 'bot', content });

/**
 * Closes the hook's own socket when its screen goes (Phase 1.63, SOT-4 Q2-8), never the shared event bus: an answer
 * still streaming then stops, unsaved and uncharged, instead of finishing unseen behind the next chat. Exported for
 * its test.
 */
export function closeOwnSocket(socketRef, queueRef, chartsRef) {
  const ws = socketRef.current;
  socketRef.current = null; // so the old socket's onclose returns at once: there's no screen left to tell
  queueRef.current = [];
  chartsRef.current = [];
  ws?.close();
}

/**
 * A custom React hook to manage a real-time WebSocket connection for the chatbot.
 *
 * This hook is now fully "user-aware." It is responsible for securely authenticating
 * the WebSocket connection by retrieving the user's JWT from localStorage and
 * sending it as the socket's first message, {type: 'auth', token}, never in the
 * URL, fulfilling the backend's security contract.
 *
 * @param {function} setMessages - The state setter function from the parent component's
 *                                 `useState` for managing the list of chat messages.
 * @returns {object} An object containing the connection state and functions to interact
 *                   with the WebSocket.
 */
const useChatWebSocket = (setMessages, options = {}) => {
  const { inlineCharts = false } = options;
  // --- State Management (Unchanged) ---
  // These states track the UI/UX of the chat interaction.
  const [isThinking, setIsThinking] = useState(false); // True from user send until first token arrives.
  const [isResponding, setIsResponding] = useState(false); // True while the AI is streaming tokens.
  const [isConnected, setIsConnected] = useState(false);

  // --- Refs for Stable References (Unchanged) ---
  const socketRef = useRef(null); // Holds the current WebSocket object.
  const messageQueueRef = useRef([]); // Queues messages if `sendMessage` is called before connection.
  const currentSessionId = useRef(null); // Tracks the current session to prevent redundant connections.
  // NEW: Chart queue for inline charts mode
  const pendingChartsRef = useRef([]);

  // A remount (a new chat subject) or leaving the page closes this socket.
  useEffect(() => () => closeOwnSocket(socketRef, messageQueueRef, pendingChartsRef), []);

  /**
   * The core function to establish a WebSocket connection.
   * This function is now responsible for authentication.
   */
  const connect = useCallback(
    (sessionId) => {
      // Prevent re-connecting to the same session or connecting without an ID.
      if (
        !sessionId ||
        (socketRef.current && currentSessionId.current === sessionId && socketRef.current.readyState < 2)
      ) {
        return;
      }

      currentSessionId.current = sessionId;

      // If there's an old connection, close it first.
      if (socketRef.current) {
        socketRef.current.close();
      }

      // --- [CRITICAL SECURITY MODIFICATION 1/3: RETRIEVE THE TOKEN] ---
      // Get the user's authentication token from the same place the api.js interceptor does.
      const token = localStorage.getItem('authToken');

      // --- [CRITICAL SECURITY MODIFICATION 2/3: HANDLE MISSING TOKEN] ---
      // If no token exists, the user is not logged in. We cannot proceed.
      // This is a crucial client-side check to prevent an unnecessary and
      // guaranteed-to-fail connection attempt.
      if (!token) {
        console.error('useChatWebSocket: No auth token found. Cannot connect.');
        // In a real app, you might want to show a snackbar error here as well.
        return;
      }

      // --- [CRITICAL SECURITY MODIFICATION 3/3: AUTHENTICATE IN THE FIRST MESSAGE] ---
      // The token goes in the first message, never in the URL, which servers log.
      // onopen sends it before anything queued (the backend's chatbot_router waits for it).
      const wsUrl = `${config.wsBaseUrl}/api/chatbot/ws/${sessionId}`;

      const ws = new WebSocket(wsUrl);
      socketRef.current = ws;

      // Store WebSocket reference globally for event dispatching
      window.currentChatWebSocket = new EventTarget();

      // --- WebSocket Event Handlers (Logic is unchanged, but now operate on a secure connection) ---
      ws.onopen = () => {
        // The tab's space goes with every connect and reconnect (Phase 1.51): the Assistant answers from that space's
        // work. Personal sends none.
        const space = spaceHeader();
        ws.send(JSON.stringify({ type: 'auth', token, ...(space ? { space } : {}) }));
        setIsConnected(true);
        messageQueueRef.current.forEach((msg) => ws.send(JSON.stringify(msg)));
        messageQueueRef.current = [];
      };

      ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        // A reply marked PLAN_LIMIT (Phase 1.53): the limit dialog opens, and the reply still shows in the chat.
        const refusal = limitFromMessage(message);
        if (refusal) openLimit(refusal);

        // Handle stage updates
        if (message.type === 'stage_update') {
          // Stage updates are handled by parent component
          // Just pass through the event
          if (window.currentChatWebSocket) {
            window.currentChatWebSocket.dispatchEvent(new CustomEvent('stage_update', { detail: message }));
          }
          return;
        }

        // Handle chart data
        if (message.type === 'chart_data') {
          // CRITICAL FIX: Buffer charts when using inlineCharts mode
          // Charts arrive BEFORE stream_start, so we must queue them
          if (inlineCharts) {
            pendingChartsRef.current.push(message.data);
            return;
          }
          // Default: Chart data handled by parent component via global event
          if (window.currentChatWebSocket) {
            window.currentChatWebSocket.dispatchEvent(new CustomEvent('chart_data', { detail: message }));
          }
          return;
        }

        // Handle disambiguation
        if (message.type === 'disambiguation') {
          if (window.currentChatWebSocket) {
            window.currentChatWebSocket.dispatchEvent(new CustomEvent('disambiguation', { detail: message }));
          }
          return;
        }

        switch (message.type) {
          case 'stream_start':
            setIsThinking(false);
            setIsResponding(true);
            {
              // CRITICAL FIX: Attach buffered charts to new bot message
              // This prevents charts from being lost or attached to wrong message
              const charts = pendingChartsRef.current;
              pendingChartsRef.current = []; // Clear buffer
              setMessages((prev) => [
                ...prev,
                { id: `msg_bot_${uuidv4()}`, role: 'bot', content: '', isStreaming: true, charts },
              ]);
            }
            break;
          case 'stream_token':
            setMessages((prev) =>
              prev.map((m, i) => (i === prev.length - 1 ? { ...m, content: m.content + message.payload.token } : m))
            );
            break;
          case 'stream_end':
            setIsResponding(false);
            setMessages((prev) =>
              prev.map((m, i) => {
                if (i === prev.length - 1) {
                  const { isStreaming, ...finalMsg } = m;
                  return finalMsg;
                }
                return m;
              })
            );
            break;
          case 'error':
            setIsThinking(false);
            setIsResponding(false);
            // CRITICAL FIX: Clear pending charts on error to prevent leakage
            pendingChartsRef.current = [];
            setMessages((prev) => [
              ...prev,
              { id: `msg_bot_${uuidv4()}`, role: 'bot', content: message.payload.message },
            ]);
            break;
          default:
            console.warn('Received unknown WebSocket message type:', message.type);
        }
      };

      ws.onclose = (event) => {
        // A socket that connect() has replaced closes later: that says nothing about the chat that's open now.
        if (socketRef.current !== ws) return;
        // CRITICAL FIX: Clear pending charts on close to prevent leakage
        pendingChartsRef.current = [];
        messageQueueRef.current = []; // nothing waiting will ever be sent
        setIsConnected(false);
        setIsThinking(false);
        setIsResponding(false);
        // Say why the chat stopped, in the thread, and act on what the close means (chatSocketRules.js).
        const closed = closeRule(event.code, event.reason);
        if (!closed) return;
        setMessages((prev) => [...prev, botNote(closed.words)]);
        if (closed.checkSignIn) authService.getMe().catch(() => {}); // a 401 signs the teacher out (api.js)
        if (closed.spaceEnded) endSpace({ code: event.reason }); // the tab returns to Personal, and the shell is told
      };

      ws.onerror = (error) => {
        if (socketRef.current !== ws) return; // an old socket's error says nothing about this chat
        console.error('WebSocket error:', error);
        pendingChartsRef.current = [];
        setIsConnected(false);
        setIsThinking(false);
        setIsResponding(false);
      };
    },
    [setMessages]
  ); // The dependency array is correct.

  // Sends on an open socket, queues for one that's still connecting, and says so when the connection is gone.
  const sendMessage = useCallback(
    (messageText, fileId = null, context = null) => {
      const payload = {
        type: 'user_message',
        payload: {
          text: messageText,
          file_id: fileId,
        },
      };
      if (context) {
        payload.payload.context = context;
      }

      const action = sendRule(socketRef.current?.readyState);
      if (action === 'lost') {
        // Nothing would ever answer, so don't wait for a reply.
        setMessages((prev) => [...prev, botNote(CONNECTION_LOST_WORDS)]);
        return;
      }
      if (action === 'send') {
        socketRef.current.send(JSON.stringify(payload));
      } else {
        messageQueueRef.current.push(payload);
      }
      setIsThinking(true);
    },
    [setMessages]
  );

  return { isThinking, isResponding, isConnected, connect, sendMessage };
};

export default useChatWebSocket;
