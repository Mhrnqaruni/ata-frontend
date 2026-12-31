// "Good to know" in the parents' Settings (Phase 1.71, design A9): four questions with honest answers. The Assistant sends
// parents here, so the questions keep their words. The address is the one that the school side's Settings use.
// Area: family

import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import { Rows } from '../ui/parts';
import useSupportContact from './useSupportContact';

function WriteToUs({ children }) {
  const { href, words } = useSupportContact();
  return (
    <span>
      Write to us{children}{' '}
      <a
        className="pa-link"
        href={href}
        rel="noopener noreferrer"
        target={href.startsWith('http') ? '_blank' : undefined}
      >
        {words}
      </a>
    </span>
  );
}

const ANSWERS = [
  { ask: 'Is it free?', answer: 'Yes. The parent side is free, and you don’t need a bank card.' },
  {
    ask: 'Who can see what I write?',
    answer:
      'Anyone who uses this phone or computer while you’re signed in, your child too. The school can’t see it. The people who run MySmartTeach can open it, for example to fix a problem. A computer (AI) from Google or Anthropic reads it, too.',
  },
  { ask: 'How do I delete something?', answer: <WriteToUs>, and we delete it for you:</WriteToUs> },
  { ask: 'How do I close my account?', answer: <WriteToUs>:</WriteToUs> },
];

export default function GoodToKnow() {
  return (
    <Rows>
      {ANSWERS.map(({ ask, answer }) => (
        <li key={ask}>
          <details className="pa-more">
            <summary className="pa-row pa-fact">
              <b>{ask}</b>
              <ExpandMoreRounded aria-hidden />
            </summary>
            <p className="pa-more-in">{answer}</p>
          </details>
        </li>
      ))}
    </Rows>
  );
}
