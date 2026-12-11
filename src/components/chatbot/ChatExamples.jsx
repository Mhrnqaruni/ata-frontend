// The empty Assistant page's example questions, under the box (Phase 1.63; design §3.6, §5.4): labelled groups of
// ink text buttons, each sending its question as if typed. The page shows them only while the chat is empty.
// Area: chat

import { Button } from '@mui/material';
import InsightsIcon from '@mui/icons-material/Insights';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';

// Each example's words, what it sends (the overview sends today's fuller question; the others send themselves) and
// its UI log name. The data group has the overview alone (design §3.6, SOT v3 Q2-15).
const GROUPS = [
  {
    key: 'data',
    label: 'About your data',
    Icon: InsightsIcon,
    examples: [
      {
        text: 'Give me a comprehensive overview',
        ask: 'Give me a comprehensive overview of my teaching data.',
        mst: 'chat-example-overview',
      },
    ],
  },
  {
    key: 'app',
    label: 'Using MySmartTeach',
    Icon: HelpOutlineIcon,
    examples: [
      { text: 'How do I create an assessment?', mst: 'chat-example-create-assessment' },
      { text: "How do I download a whole class's marked papers?", mst: 'chat-example-marked-papers' },
    ],
  },
];

const ChatExamples = ({ onSend }) => (
  <div className="mst-chat-column mst-chat-examples">
    {GROUPS.map(({ key, label, Icon, examples }) => (
      <div aria-labelledby={`mst-chat-examples-${key}`} className="mst-chat-examples-group" key={key} role="group">
        <p className="mst-section-label" id={`mst-chat-examples-${key}`}>
          {label}
        </p>
        {examples.map(({ text, ask, mst }) => (
          <Button
            color="inherit"
            data-mst={mst}
            key={mst}
            onClick={() => onSend(ask || text)}
            startIcon={<Icon />}
            variant="text"
          >
            {text}
          </Button>
        ))}
      </div>
    ))}
  </div>
);

export default ChatExamples;
