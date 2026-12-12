// The assistant's one working sign (Phase 1.64, R6; design §3.7): its star, animated dots and one line of words, the
// server's own stage words when it has sent them and "Thinking…" until then. It shows only while something is working.
// Area: chat

import AutoAwesome from '@mui/icons-material/AutoAwesome';

const ThinkingIndicator = ({ words }) => (
  <div className="mst-msg" data-role="bot" role="status">
    <span aria-hidden="true" className="mst-msg-avatar">
      <AutoAwesome />
    </span>
    <div className="mst-thinking">
      <span aria-hidden="true" className="mst-thinking-dots">
        <span />
        <span />
        <span />
      </span>
      <span>{words || 'Thinking…'}</span>
    </div>
  </div>
);

export default ThinkingIndicator;
