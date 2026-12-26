// What an AI explains (follow-up 3.3b): numbered steps as a list, one to a line, and everything else as a paragraph. The
// sums are drawn as everywhere (Words).
// Area: family

import { directionOf } from './inSentence';
import { findSteps } from './steps';
import Words from './Words';
import './steps.css';

const Paragraph = ({ text }) => (
  <p dir={directionOf(text)}>
    <Words text={text} />
  </p>
);

export default function Explained({ text }) {
  const found = findSteps(text);
  if (!found) return <Paragraph text={text} />;
  return (
    <>
      {found.before ? <Paragraph text={found.before} /> : null}
      <ol className="pa-numbered" dir={directionOf(text)}>
        {found.steps.map((step, n) => (
          <li key={n}>
            <Words text={step} />
          </li>
        ))}
      </ol>
      {found.after ? <Explained text={found.after} /> : null}
    </>
  );
}
