// The chat where nothing has been asked yet (follow-up 2, K14): what it knows, and up to three questions to press.
// Area: family

import { Quiet } from '../ui/parts';
import { seesWords } from './thingWords';

/** `kind` is the page's word for the thing, and `questions` are startsOf()'s; `onPress(text)` asks one. */
export default function Opening({ kind, name, questions, onPress }) {
  return (
    <div className="pa-opening">
      <p>
        <b>What would you like to know?</b> {seesWords(kind, name)}
      </p>
      {questions.map((question) => (
        <Quiet key={question} onClick={() => onPress(question)} data-mst="chat-start">
          {question}
        </Quiet>
      ))}
      <p className="pa-small">I’m a computer (AI), not a teacher. I can make mistakes.</p>
    </div>
  );
}
