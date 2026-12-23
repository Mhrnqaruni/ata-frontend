// The welcome for an empty assistant chat. The floating chat's names its class or student and has a button that
// asks for an overview; the Assistant page's is the greeting alone, with its examples under the box (ChatExamples).
// Area: chat

import React from 'react';
import { Button } from '@mui/material';
import InsightsIcon from '@mui/icons-material/Insights';
import AutoAwesome from '@mui/icons-material/AutoAwesome';

const Star = () => (
  <span aria-hidden="true" className="mst-chat-star">
    <AutoAwesome />
  </span>
);

// Each greeting says that an AI answers. The rules of the AI's maker ask for it at the start of a chat.
const ChatWelcome = ({ onSend, entityName, greetingOnly = false }) => {
  if (greetingOnly) {
    return (
      <div className="mst-chat-welcome">
        <Star />
        <h2 className="mst-chat-welcome-title">How can I help?</h2>
        <p className="mst-chat-welcome-text">Answers by AI</p>
      </div>
    );
  }
  const handleClick = () => {
    const prompt = entityName
      ? `Give me a comprehensive overview of ${entityName}.`
      : 'Give me a comprehensive overview of my teaching data.';
    onSend(prompt);
  };
  return (
    <div className="mst-chat-welcome">
      <Star />
      <h2 className="mst-chat-welcome-title">
        {entityName ? `Ask about ${entityName}` : 'Ask about your classes, students and quizzes'}
      </h2>
      <p className="mst-chat-welcome-text">
        {entityName
          ? 'Answers by AI, from your own data. Or start with a full overview.'
          : 'Answers by AI, from your own data in MySmartTeach.'}
      </p>
      <Button className="mst-ai" onClick={handleClick} startIcon={<InsightsIcon />} variant="contained">
        Give me a comprehensive overview
      </Button>
    </div>
  );
};

export default ChatWelcome;
