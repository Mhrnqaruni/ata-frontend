// The full-page assistant at /chat: past chats, streamed answers with charts, 'which one?' choices, report download.
// Area: chat

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box, CircularProgress, Typography, IconButton, Tooltip, Paper, Button } from '@mui/material';
import { v4 as uuidv4 } from 'uuid';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import HistoryIcon from '@mui/icons-material/History';
import DownloadIcon from '@mui/icons-material/Download';

import {
  keepOnScreen,
  markNotSent,
  markSending,
  notSentReason,
  userBubble,
  withBubble,
} from '../areas/chat/firstMessage';
import AssistantNote from '../areas/organizations/AssistantNote';
import MessageList from '../components/chatbot/MessageList';
import ChatInput from '../components/chatbot/ChatInput';
import ChatWelcome from '../components/chatbot/ChatWelcome';
import ChatExamples from '../components/chatbot/ChatExamples';
import ChatHistoryMenu from '../components/chatbot/ChatHistoryMenu';
import useStickToBottom from '../components/chatbot/useStickToBottom';
import '../components/chatbot/chatPage.css';
import useChatWebSocket from '../hooks/useChatWebSocket';
import chatService from '../services/chatService';
import { useSnackbar } from '../hooks/useSnackbar';

const Chatbot = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { showSnackbar } = useSnackbar();

  const [sessions, setSessions] = useState([]);
  const [messages, setMessages] = useState([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(true);
  const [isMessagesLoading, setIsMessagesLoading] = useState(false);
  const [isStarting, setIsStarting] = useState(false); // a first message is on its way to make its chat
  const [disambiguationOptions, setDisambiguationOptions] = useState(null);
  const [stageWords, setStageWords] = useState(null); // the server's words for what it is doing, while it works
  // The chat this page has just made: its first message is on screen but isn't saved yet, so its page doesn't load a
  // history that would come back without it (D21). Read once, by the load of that chat.
  const justCreated = useRef(null);

  // History menu state
  const [historyAnchor, setHistoryAnchor] = useState(null);

  // Download state
  const [isDownloading, setIsDownloading] = useState(false);

  // WebSocket hook with inline charts enabled
  const { isThinking, isResponding, connect, sendMessage } = useChatWebSocket(setMessages, { inlineCharts: true });
  useStickToBottom(messages, isThinking || isResponding); // the page follows an answer unless the reader scrolled up

  const fetchHistory = useCallback(async () => {
    setIsHistoryLoading(true);
    try {
      const data = await chatService.getChatSessions();
      setSessions(data);
    } catch (error) {
      showSnackbar(error.message, 'error');
    } finally {
      setIsHistoryLoading(false);
    }
  }, [showSnackbar]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  useEffect(() => {
    // This effect connects the WebSocket when a session ID is present.
    if (sessionId) {
      connect(sessionId);
    }
  }, [sessionId, connect]);

  useEffect(() => {
    // This effect loads the message history for the current session.
    const loadSession = async () => {
      if (keepOnScreen(sessionId, justCreated.current)) {
        justCreated.current = null; // only this one load is skipped; opening the chat again loads it as usual
        return;
      }
      if (sessionId) {
        setIsMessagesLoading(true);
        try {
          const sessionDetails = await chatService.getChatSessionDetails(sessionId);
          const formattedMessages = sessionDetails.history.map((msg) => ({
            id: msg.id || `msg_hist_${uuidv4()}`, // Prefer the real ID from the DB
            role: msg.role,
            content: msg.content,
            file_id: msg.file_id,
            charts: msg.metadata?.charts || [],
          }));
          setMessages(formattedMessages);
        } catch (error) {
          showSnackbar(error.message, 'error');
          navigate('/chat');
        } finally {
          setIsMessagesLoading(false);
        }
      } else {
        // This is the initial state for a new, unsaved chat - keep messages EMPTY to show ChatWelcome
        setMessages([]);
      }
    };
    loadSession();
  }, [sessionId, showSnackbar, navigate]);

  useEffect(() => {
    if (!sessionId || !window.currentChatWebSocket) return;

    const handleDisambiguation = (event) => {
      const { entity_type, matches, message: disambigMessage } = event.detail;
      setDisambiguationOptions({
        entityType: entity_type,
        matches: matches,
        message: disambigMessage,
      });
    };

    const handleStageUpdate = (event) => {
      setStageWords(event.detail.message);
    };

    window.currentChatWebSocket.addEventListener('disambiguation', handleDisambiguation);
    window.currentChatWebSocket.addEventListener('stage_update', handleStageUpdate);

    return () => {
      if (window.currentChatWebSocket) {
        window.currentChatWebSocket.removeEventListener('disambiguation', handleDisambiguation);
        window.currentChatWebSocket.removeEventListener('stage_update', handleStageUpdate);
      }
    };
  }, [sessionId]);

  // The server's words belong to the question being worked on: none are left over for the next one.
  useEffect(() => {
    if (!isResponding && !isThinking) {
      setStageWords(null);
    }
  }, [isResponding, isThinking]);

  // History menu handlers
  const handleOpenHistory = useCallback((event) => {
    setHistoryAnchor(event.currentTarget);
  }, []);

  const handleCloseHistory = useCallback(() => {
    setHistoryAnchor(null);
  }, []);

  const handleNewChat = useCallback(() => {
    handleCloseHistory();
    navigate('/chat');
  }, [navigate, handleCloseHistory]);

  const handleSessionSelect = useCallback(
    (selectedSessionId) => {
      handleCloseHistory();
      if (sessionId !== selectedSessionId) {
        navigate(`/chat/${selectedSessionId}`);
      }
    },
    [sessionId, navigate, handleCloseHistory]
  );

  // When the assistant asks which of several matches was meant, sends an overview request for the one picked.
  const handleDisambiguationSelect = (selectedEntity) => {
    const entityName = selectedEntity.name || selectedEntity.title || 'that';
    const entityType = selectedEntity.entity_type || disambiguationOptions.entityType;
    const context = {
      entity_type: entityType,
      entity_id: selectedEntity.id,
      entity_name: entityName,
    };
    sendMessage(`Show me an overview of ${entityName}`, null, context);
    setDisambiguationOptions(null);
  };

  const handleDeleteSession = async (sessionIdToDelete) => {
    try {
      await chatService.deleteChatSession(sessionIdToDelete);
      await fetchHistory();
      if (sessionId === sessionIdToDelete) {
        navigate('/chat', { replace: true });
      }
      showSnackbar('Chat deleted successfully', 'success');
    } catch (error) {
      showSnackbar(error.message, 'error');
    }
  };

  // Download report handler: the button shows only once a chat exists. The server names the file (SOT-4), and this
  // name is only the fallback for when its header can't be read.
  const handleDownloadReport = useCallback(async () => {
    setIsDownloading(true);
    try {
      await chatService.downloadChatReport(sessionId, 'Assistant chat.docx');
      showSnackbar('Report downloaded successfully', 'success');
    } catch (error) {
      showSnackbar(error.message, 'error');
    } finally {
      setIsDownloading(false);
    }
  }, [sessionId, showSnackbar]);

  // Makes the chat for a first message that is already on screen as `bubble` (Phase 1.64, R6). If the chat can't be
  // made, the bubble stays and says so, with Try again.
  const startChat = useCallback(
    async (bubble) => {
      setIsStarting(true);
      try {
        // The server makes the chat but saves nothing: the message is saved when the answer to it is asked for.
        const { sessionId: newSessionId } = await chatService.createNewChatSession(bubble.content, bubble.file_id);
        justCreated.current = newSessionId;
        setMessages([{ ...bubble, notSent: null }]); // this chat opens with its first message and nothing else
        // Connect to the new chat first. This closes the old chat's socket, so the question can't reach that chat,
        // and the question then waits in the new socket's queue and goes out when it opens.
        connect(newSessionId);
        navigate(`/chat/${newSessionId}`);
        sendMessage(bubble.content, bubble.file_id); // starts the working sign in the same render as isStarting ends
      } catch (error) {
        setMessages((prev) => markNotSent(prev, bubble.id, notSentReason(error)));
      } finally {
        setIsStarting(false);
      }
    },
    [connect, navigate, sendMessage]
  );

  const handleSendMessage = useCallback(
    (messageText, fileId = null) => {
      const bubble = userBubble(messageText, fileId);
      if (sessionId) {
        setMessages((prev) => [...prev, bubble]);
        sendMessage(messageText, fileId);
      } else {
        setMessages((prev) => withBubble(prev, bubble)); // the first message shows at once, before its chat exists
        startChat(bubble);
      }
    },
    [sessionId, sendMessage, startChat]
  );

  // Try again: the same bubble goes again, with no second copy.
  const handleRetry = useCallback(
    (bubble) => {
      setMessages((prev) => markSending(prev, bubble.id));
      startChat(bubble);
    },
    [startChat]
  );

  const handleFileUpload = (file) => {
    // TODO: Implement file upload functionality
  };

  const isInputDisabled = isThinking || isResponding || isMessagesLoading || isStarting;
  // Empty, the page is one block: greeting, box, examples. In a chat it fills the window (chatPage.css, design §3.6).
  const isEmpty = messages.length === 0 && !isMessagesLoading && !disambiguationOptions;

  return (
    <Box className="mst-chat-page" data-empty={isEmpty || undefined}>
      <header className="mst-chat-head">
        <span aria-hidden="true" className="mst-msg-avatar">
          <AutoAwesomeIcon />
        </span>
        <div className="mst-chat-head-text">
          <h1 className="mst-chat-title">Assistant</h1>
        </div>
        <Tooltip title="Chat history">
          <IconButton aria-label="Chat history" onClick={handleOpenHistory}>
            <HistoryIcon />
          </IconButton>
        </Tooltip>
        {sessionId ? (
          <Button
            variant="outlined"
            startIcon={isDownloading ? <CircularProgress size={16} /> : <DownloadIcon />}
            onClick={handleDownloadReport}
            disabled={isDownloading}
            sx={{ whiteSpace: 'nowrap' }}
          >
            {isDownloading ? 'Preparing…' : 'Download report'}
          </Button>
        ) : null}
      </header>

      {/* Messages Area */}
      <Box className="mst-chat-scroll">
        <div className="mst-chat-column">
          {isMessagesLoading ? (
            <Box sx={{ flexGrow: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CircularProgress />
            </Box>
          ) : (
            <>
              {/* Disambiguation UI */}
              {disambiguationOptions && (
                <Box
                  sx={{
                    m: 2,
                    p: 2,
                    bgcolor: 'background.paper',
                    borderRadius: 1,
                    border: '1px solid',
                    borderColor: 'divider',
                  }}
                >
                  <Typography variant="subtitle1" gutterBottom>
                    {disambiguationOptions.message}
                  </Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2 }}>
                    {disambiguationOptions.matches.map((match, index) => (
                      <Box
                        key={index}
                        onClick={() => handleDisambiguationSelect(match)}
                        sx={{
                          p: 2,
                          border: '1px solid',
                          borderColor: 'primary.main',
                          borderRadius: 1,
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                          '&:hover': {
                            bgcolor: 'action.selected',
                            transform: 'translateX(4px)',
                          },
                        }}
                      >
                        <Typography variant="body1" fontWeight={600}>
                          {match.name || match.title}
                        </Typography>
                        {match.studentId && (
                          <Typography variant="caption" color="text.secondary">
                            Student ID: {match.studentId}
                          </Typography>
                        )}
                      </Box>
                    ))}
                  </Box>
                </Box>
              )}

              {messages.length === 0 ? (
                <ChatWelcome greetingOnly />
              ) : (
                <>
                  <AssistantNote />
                  <MessageList
                    messages={messages}
                    isThinking={isThinking || isStarting}
                    words={stageWords}
                    onRetry={handleRetry}
                  />
                </>
              )}
            </>
          )}
        </div>
      </Box>

      <div className="mst-chat-column mst-chat-composer-wrap">
        <ChatInput
          onSendMessage={handleSendMessage}
          disabled={isInputDisabled}
          isResponding={isResponding}
          autoFocus={!sessionId && window.matchMedia('(min-width: 900px)').matches}
        />
      </div>
      {isEmpty ? <ChatExamples onSend={handleSendMessage} /> : null}

      {/* History Menu */}
      <ChatHistoryMenu
        anchorEl={historyAnchor}
        open={Boolean(historyAnchor)}
        onClose={handleCloseHistory}
        sessions={sessions}
        loading={isHistoryLoading}
        onSelect={handleSessionSelect}
        onNewChat={handleNewChat}
      />
    </Box>
  );
};

export default Chatbot;
