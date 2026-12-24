// Where a child answers one question of a test (Phase 1.71's follow-up, C7): four answers to press, one line, or several.
// The phone's spelling help is off, and in maths and science the signs that its keyboard hides stand under the field.
// Area: family

import { useLayoutEffect, useRef } from 'react';
import { biggerWriting } from '../helps';
import { oneColumn } from '../quiz/quizRules';
import { wordStyle } from '../ui/bigger';
import { FieldFrame } from '../ui/fields';
import { directionOf } from '../ui/inSentence';
import Words from '../ui/Words';
import { useFamily } from '../useFamily';
import { withSign } from './signs';
import { hintFor } from './testWords';

const MOST = 2000; // letters, as the server takes them
const NO_HELP = { autoComplete: 'off', autoCorrect: 'off', autoCapitalize: 'off', spellCheck: false };

/** `saying`: which of the answers is being read out. `onEnter`: Enter goes on where one line is asked for. */
export default function AnswerField({ question, answer, signs, saying, onAnswer, onEnter }) {
  const bigger = biggerWriting(useFamily().child);
  if (question.kind === 'pick')
    return (
      <div
        className="pa-options ts-options"
        data-one={oneColumn(question.options, bigger) ? '' : undefined}
        style={wordStyle(...question.options)}
      >
        {question.options.map((option, n) => (
          <button
            key={n}
            type="button"
            className="pa-option"
            aria-pressed={answer?.pick === n}
            data-saying={saying === n ? '' : undefined}
            data-mst="test-option"
            onClick={() => onAnswer({ pick: n })}
          >
            <span dir={directionOf(option)}>
              <Words text={option} />
            </span>
          </button>
        ))}
      </div>
    );
  return <Written {...{ question, signs, onEnter }} text={answer?.text ?? ''} onText={(text) => onAnswer({ text })} />;
}

function Written({ question, text, signs, onText, onEnter }) {
  const field = useRef(null);
  const cursor = useRef(null); // where it goes after a sign was put in
  useLayoutEffect(() => {
    if (cursor.current === null) return;
    field.current.setSelectionRange(cursor.current, cursor.current);
    cursor.current = null;
  }, [text]);
  function put(sign) {
    const { selectionStart, selectionEnd } = field.current;
    const next = withSign(text, sign, selectionStart, selectionEnd);
    field.current.focus();
    if (next.text.length > MOST) return;
    cursor.current = next.at;
    onText(next.text);
  }
  const shared = {
    ref: field,
    dir: 'auto',
    value: text,
    maxLength: MOST,
    onChange: (event) => onText(event.target.value),
    ...NO_HELP,
  };
  const enter = (event) => {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) onEnter();
  };
  return (
    <>
      <FieldFrame label="Your answer" hint={hintFor(question, Boolean(signs))}>
        {(attributes) =>
          question.kind === 'long' ? (
            <textarea className="ts-long" rows={6} {...attributes} {...shared} />
          ) : (
            <input type="text" enterKeyHint="next" onKeyDown={enter} {...attributes} {...shared} />
          )
        }
      </FieldFrame>
      {signs ? (
        <div className="ts-signs" role="group" aria-label="Signs">
          {signs.map(([sign, name]) => (
            <button
              key={sign}
              type="button"
              aria-label={name}
              data-mst="test-sign"
              onMouseDown={(event) => event.preventDefault()} // the keyboard stays open
              onClick={() => put(sign)}
            >
              {sign}
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}
