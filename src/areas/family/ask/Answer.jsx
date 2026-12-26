// One answer (Phase 1.71, design B4; follow-up 2, K10, K11): everything outside the yellow box is for the parent and says
// everything, the right answer too; the box is what to say to the child.
// Area: family
//
// A serious one has the numbers to ring as big buttons, and one from before 26 December 2026 has its yellow box in its text.

import { useEffect, useMemo, useRef, useState } from 'react';
import FamilyMarkdown from '../FamilyMarkdown';
import { withoutMarks } from '../result/sayRules';
import { directionIn, directionOf, inOrder, isolated } from '../ui/inSentence';
import ListenButton from '../ui/ListenButton';
import { offer } from '../ui/listen';
import Say from '../ui/Say';
import Words from '../ui/Words';
import rehypeOurSums from './ourSums';
import '../ui/say.css';
import './ask.css';

const PLAIN = [rehypeOurSums];
const WITH_HEADING = [[rehypeOurSums, { heading: 'How to work it out' }]]; // over the steps
const WITH_ANSWER = [[rehypeOurSums, { answer: true }]]; // a place for the right answer, in one from before

// The yellow box of an answer from before, as ui/Say.jsx draws it, around the quote the AI wrote.
function SayQuote({ node, children }) {
  const box = useRef(null);
  const [offered, setOffered] = useState(false);
  useEffect(() => {
    offer(box.current, setOffered);
  }, [children]);
  return (
    <div
      className="pa-say"
      data-said={node.properties.dataSaid}
      data-listen={offered ? '' : undefined}
      ref={box}
      dir={directionIn(node)}
    >
      {offered ? <ListenButton data-mst="listen" /> : null}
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

// Steps with their numbers in small circles (ask.css), which count on where the AI's list doesn't begin with 1.
const Steps = ({ node, start = 1, children }) => (
  <ol className="pa-numbered" start={start} style={{ counterReset: `step ${start - 1}` }} dir={directionIn(node)}>
    {children}
  </ol>
);
const Step = ({ node, children }) => (
  <li dir={directionIn(node)}>
    <div>{children}</div>
  </li>
);

/** `parts` are answerParts()'s, and `name` is the child's. `hasSteps`: a list in it is the way to work something out. */
export default function Answer({ name, parts: { text, say, stuck, serious, answer }, hasSteps = true }) {
  const components = useMemo(
    () =>
      serious
        ? { blockquote: PlainQuote, p: Paragraph, li: Line }
        : {
            blockquote: SayQuote,
            p: Paragraph,
            ol: Steps,
            li: Step,
            footer: () => (
              <p dir="auto">
                The right answer is <Words text={answer} />
                {/[.!?]$/.test(answer) ? '' : '.'}
              </p>
            ),
          },
    [serious, answer]
  );
  return (
    <div className="pa-answer" data-serious={serious ? '' : undefined}>
      {text ? (
        <FamilyMarkdown
          text={text.split('\n').map(inOrder).join('\n')}
          rehype={say && hasSteps ? WITH_HEADING : answer ? WITH_ANSWER : PLAIN}
          components={components}
        />
      ) : null}
      {say ? (
        <Say name={name}>
          {say
            .split('\n')
            .filter((line) => line.trim())
            .map((line) => (
              <p key={line} dir={directionOf(line)}>
                <Words text={withoutMarks(line.trim())} />
              </p>
            ))}
        </Say>
      ) : null}
      {stuck ? (
        <p dir={directionOf(stuck)}>
          <b>If {isolated(name)} is stuck:</b> <Words text={stuck} />
        </p>
      ) : null}
    </div>
  );
}
