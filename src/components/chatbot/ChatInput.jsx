// The message box of the assistant chat: Enter sends, Shift+Enter adds a line, and Stop shows while it answers if the
// screen can stop it.
// Area: chat

import React, { useState } from 'react';
import { Box, TextField, IconButton, InputAdornment, Stack, Button } from '@mui/material';

import SendOutlined from '@mui/icons-material/SendOutlined';
import StopCircleOutlined from '@mui/icons-material/StopCircleOutlined';

/**
 * A controlled component that provides a text input, file attachment,
 * and submit button for the chat.
 *
 * @param {object} props
 * @param {function} props.onSendMessage - Callback to send a message.
 * @param {boolean} props.disabled - Whether the input and button should be disabled.
 * @param {boolean} props.isResponding - Whether the bot is currently streaming a response.
 * @param {function} [props.onStopGeneration] - Callback to stop the bot's streaming response. Without one there is no
 *   Stop button: a button that does nothing is worse than none.
 * @param {function} props.onFileUpload - Callback to handle file selection.
 * @param {boolean} [props.autoFocus=false] - Takes focus when it mounts: only the Assistant page's empty chat, on wide
 *   screens, so a phone's keyboard doesn't jump up (Phase 1.63, SOT-5).
 */
const ChatInput = ({ onSendMessage, disabled, isResponding, onStopGeneration, autoFocus = false }) => {
  const [text, setText] = useState('');
  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmedText = text.trim();
    if (trimmedText && !disabled) {
      onSendMessage(trimmedText);
      setText('');
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSubmit(event);
    }
  };

  return (
    <Box className="mst-composer">
      <form onSubmit={handleSubmit} noValidate>
        <Stack spacing={1}>
          {/* Stop shows only while an answer streams and the screen can really stop it (D20) */}
          {isResponding && onStopGeneration && (
            <Button
              variant="outlined"
              size="small"
              startIcon={<StopCircleOutlined />}
              onClick={onStopGeneration}
              sx={{ alignSelf: 'center' }}
            >
              Stop
            </Button>
          )}
          {/* The same words while it works: the working sign says so, and a changing hint would too (D36) */}
          <TextField
            autoFocus={autoFocus}
            fullWidth
            multiline
            maxRows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder="Ask about your data or the app…"
            inputProps={{ 'aria-label': 'Message the assistant' }}
            InputProps={{
              endAdornment: (
                <InputAdornment position="end" sx={{ alignSelf: 'flex-end', mb: '2px' }}>
                  <IconButton
                    className="mst-send"
                    type="submit"
                    disabled={!text.trim() || disabled}
                    aria-label="Send message"
                  >
                    <SendOutlined />
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />
        </Stack>
      </form>
    </Box>
  );
};

export default ChatInput;
