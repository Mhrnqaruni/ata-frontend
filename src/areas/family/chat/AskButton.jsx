// A button of the page that opens the chat (follow-up 2, QA 27). While the chat is closed it says how far the answer is that
// she asked for there: the turning ring, then "Your answer is here" with a blue dot.
// Area: family

import ChatBubbleRounded from '@mui/icons-material/ChatBubbleRounded';
import { Press, Quiet } from '../ui/parts';
import './askButton.css';

const Ring = () => <span className="pa-wait" aria-hidden />;
const iconOf = (now) => (now?.is === 'waits' ? Ring : ChatBubbleRounded);
const Dot = ({ now }) => (now?.is === 'here' ? <span className="pa-dot" aria-hidden /> : null);

/**
 * `ask` is askAbout()'s (useAskAbout.jsx), `as` the button's shape, Quiet or Button, and `children` its words while nothing is
 * on its way.
 */
export default function AskButton({ as: Shape = Quiet, ask: { now, onClick }, children, ...rest }) {
  return (
    <Shape icon={iconOf(now)} onClick={onClick} data-chatnow={now?.is} {...rest}>
      {now ? now.words : children}
      <Dot now={now} />
    </Shape>
  );
}

/** Behind the words of a button about all of it: how many answers are in the chat. */
export const Count = ({ ask: { count } }) =>
  count ? (
    <span className="pa-count">
      <span className="pa-sr">Answers so far: </span>
      {count}
    </span>
  ) : null;

/** The same as only its picture: for the question with this `number`, or with other words for what it's about. */
export function AskPicture({ number, words = 'Ask about this one', ask: { now, onClick } }) {
  const Icon = iconOf(now);
  return (
    <Press
      className="pa-link rs-picture"
      onClick={onClick}
      title={now?.words ?? words}
      aria-label={now?.words ?? (number ? `Ask about number ${number}` : words)}
      data-chatnow={now?.is}
      data-mst="ask-one"
    >
      <Icon aria-hidden />
      <Dot now={now} />
    </Press>
  );
}
