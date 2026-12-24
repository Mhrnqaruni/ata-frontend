// One answer (Phase 1.71, design B4): the AI's text with its sums in our letters and what to say to the child in the
// yellow box, with "Listen"; "Show the answer"; and a serious answer with the numbers to ring as big buttons.
// Area: family

import { useEffect, useMemo, useRef, useState } from 'react';
import VolumeUpRounded from '@mui/icons-material/VolumeUpRounded';
import FamilyMarkdown from '../FamilyMarkdown';
import { directionIn, inOrder } from '../ui/inSentence';
import { listen, offer, quiet } from '../ui/listen';
import Words from '../ui/Words';
import rehypeOurSums from './ourSums';
import './ask.css';

const PLUGINS = [rehypeOurSums];
const WITH_ANSWER = [[rehypeOurSums, { answer: true }]]; // with a place for "Show the answer"

// The yellow box, as ui/Say.jsx draws it, around the quote the AI wrote.
function SayQuote({ node, children }) {
  const box = useRef(null);
  const [offered, setOffered] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => offer(box.current, setOffered), [children]);
  useEffect(() => quiet, []);
  return (
    <div className="pa-say" data-said={node.properties.dataSaid} ref={box} dir={directionIn(node)}>
      {offered ? (
        <button
          type="button"
          className="pa-listen"
          aria-pressed={speaking}
          data-mst="listen"
          onClick={(event) => listen(event.currentTarget, setSpeaking)}
        >
          <VolumeUpRounded aria-hidden />
          <span>{speaking ? 'Stop' : 'Listen'}</span>
        </button>
      ) : null}
      {children}
    </div>
  );
}

// Each paragraph and line runs the way of its own language.
const Paragraph = ({ node, children }) => (
  <p className={node.properties.className?.join(' ')} dir={directionIn(node)}>
    {children}
  </p>
);
const Line = ({ node, children }) => <li dir={directionIn(node)}>{children}</li>;
const PlainQuote = ({ children }) => <blockquote>{children}</blockquote>;

function ShowAnswer({ answer }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="pa-show-answer" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="pa-link" data-mst="show-answer">
        {open ? 'Hide the answer' : 'Show the answer'}
      </summary>
      <p dir="auto">
        The right answer is <Words text={answer} />
      </p>
    </details>
  );
}

/** `serious`: nothing yellow. `reveal`: the answer to what's explained, for the parent's eyes; "" when there's none. */
export default function Answer({ text, serious = false, reveal = '' }) {
  const components = useMemo(
    () => ({
      blockquote: serious ? PlainQuote : SayQuote,
      p: Paragraph,
      li: Line,
      footer: () => <ShowAnswer answer={reveal} />,
    }),
    [serious, reveal]
  );
  return (
    <div className="pa-answer" data-serious={serious ? '' : undefined}>
      <FamilyMarkdown
        text={text.split('\n').map(inOrder).join('\n')}
        rehype={reveal ? WITH_ANSWER : PLUGINS}
        components={components}
      />
    </div>
  );
}
