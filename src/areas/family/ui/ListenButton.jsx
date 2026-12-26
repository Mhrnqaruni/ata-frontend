// "Listen", the same button in every place (follow-up 2, K5): a loudspeaker; "One moment…" with a turning ring while the
// voice is on its way; "Stop" while it speaks; and words under it when no voice could read. player.js does the speaking.
// Area: family

import { useEffect, useRef, useState } from 'react';
import VolumeUpRounded from '@mui/icons-material/VolumeUpRounded';
import { familyApi } from '../familyApi';
import { boxWords } from './listen';
import { speak, wakeVoices } from './player';
import './listen.css';

const sound = (words, signal) => familyApi.speech(words, { signal });
const BUSY = ['waiting', 'coming', 'speaking'];

/**
 * `words(button)` gives what to read, asked at the press, each part a sentence of its own; without it, the yellow box the
 * button stands in. `onPart(n)` hears which part is being read, and -1 when none is. The rest goes on the button.
 */
export default function ListenButton({ words = boxWords, onPart, ...rest }) {
  const [state, setState] = useState('idle');
  const reading = useRef(null);
  const failed = useRef(null);
  useEffect(() => {
    wakeVoices();
    return () => reading.current?.stop(); // the page, the question or the help it stands with goes away
  }, []);
  useEffect(() => {
    // in a talk the words may come under the bar at the foot of the screen (96: listen.css's scroll margin)
    const words = failed.current;
    if (words?.getBoundingClientRect().bottom > window.innerHeight - 96) words.scrollIntoView({ block: 'end' });
  }, [state]);
  function tell(next, part) {
    setState(next);
    onPart?.(next === 'speaking' ? part : -1);
  }
  function press(event) {
    if (reading.current?.live) return reading.current.stop();
    reading.current = speak(words(event.currentTarget), { sound, tell });
  }
  return (
    <>
      <button
        type="button"
        className="pa-listen"
        aria-pressed={BUSY.includes(state)}
        data-coming={state === 'coming' ? '' : undefined}
        onClick={press}
        {...rest}
      >
        {state === 'coming' ? (
          <span className="pa-listen-ring" aria-hidden />
        ) : state === 'speaking' ? (
          <span className="pa-listen-stop" aria-hidden />
        ) : (
          <VolumeUpRounded aria-hidden />
        )}
        <span>{state === 'coming' ? 'One moment…' : state === 'speaking' ? 'Stop' : 'Listen'}</span>
      </button>
      {state === 'failed' ? (
        <p ref={failed} className="pa-small pa-listen-failed" role="status" data-unsaid="">
          We can’t read it out now. Try again in a minute.
        </p>
      ) : null}
    </>
  );
}
