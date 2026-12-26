// The one field of "Practise" (Phase 1.71, design B7, and C6 of its follow-up): what to practise, typed or said. It grows
// with her words from one line to three; what's longer moves inside it.
// Area: family

import { useLayoutEffect, useRef, useState } from 'react';
import MicRounded from '@mui/icons-material/MicRounded';
import Dictate, { canDictate } from '../ask/Dictate';
import { familyApi } from '../familyApi';
import { FieldFrame } from '../ui/fields';

const LONGEST = 1500; // letters, as many as the server takes
const MOST_LINES = 3;

/**
 * `label` is its question and `hint` an example; `text` and `onText(text)` are the page's; `onEnter(event)`: what Enter
 * does, which is never a new line. What else is given (enterKeyHint…) goes to the field itself.
 */
export default function TopicField({ childId, label, hint, text, onText, wrong, inputRef, onEnter, ...rest }) {
  const [listening, setListening] = useState(false);
  const talk = useRef(''); // dictation belongs to a talk: the newest one, else a new one
  const field = useRef(null);
  useLayoutEffect(() => {
    const el = field.current;
    el.rows = 1;
    while (el.rows < MOST_LINES && el.scrollHeight > el.clientHeight + 4) el.rows += 1; // 4: parts of a px don't count
  }, [text]);
  async function getTalkId() {
    if (talk.current) return talk.current;
    const list = await familyApi.chats(childId);
    let id = list.items?.[0]?.id;
    if (!id) {
      id = crypto.randomUUID();
      await familyApi.newChat(childId, id);
    }
    talk.current = id;
    return id;
  }
  return (
    <>
      <FieldFrame label={label} hint={hint} wrong={wrong}>
        {(attributes) => (
          <span className="pa-with">
            <textarea
              ref={(node) => inputRef((field.current = node))}
              rows={1}
              dir="auto"
              autoComplete="off"
              placeholder={canDictate() ? 'Type it or say it' : 'Type it here'}
              maxLength={LONGEST}
              value={text}
              onChange={(event) => onText(event.target.value.replace(/\s*\n\s*/g, ' '))}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
                event.preventDefault();
                onEnter(event);
              }}
              {...attributes}
              {...rest}
            />
            {canDictate() ? (
              <button
                type="button"
                className="pa-show"
                aria-label="Say it"
                data-mst="say-topic"
                onClick={() => setListening(true)}
              >
                <MicRounded aria-hidden />
              </button>
            ) : null}
          </span>
        )}
      </FieldFrame>
      {listening ? (
        <Dictate
          childId={childId}
          getTalkId={getTalkId}
          onWords={(words) => onText(`${text} ${words}`.trim().slice(0, LONGEST))}
          onClose={() => setListening(false)}
        />
      ) : null}
    </>
  );
}
