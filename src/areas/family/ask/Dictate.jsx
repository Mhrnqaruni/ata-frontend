// Saying it instead of typing it (Phase 1.71, design B4, B12), in the parents' small window: today's recording and
// calls (FamilyDictation), the words go into the field, and nothing is sent without the press of Send.
// Area: family

import { useCallback, useEffect, useRef, useState } from 'react';
import { familyApi } from '../familyApi';
import { canDictate, recordAudio } from '../dictationAudio';
import { Window } from '../ui/Ask';
import { Button, Message, Quiet, QuietLinks } from '../ui/parts';

export { canDictate };

const WORDS = {
  recording: 'Listening. Speak now, then press Stop.',
  writing: 'Writing down your words…',
  nothing: 'We didn’t hear any words. Try again.',
  refused: 'Your phone doesn’t let us listen. You can type instead.',
  stopped: 'Recording stopped. Press Try again.',
  later: 'Your words aren’t ready yet. Check again in a moment.',
  failed: 'That didn’t work, and it’s not your fault. Try again.',
};

/** `getTalkId` gives the talk the recording belongs to; `onWords(words)` puts them into the field. */
export default function Dictate({ childId, getTalkId, onWords, onClose }) {
  const [state, setState] = useState('recording');
  const recorder = useRef(null);
  const abort = useRef(null);
  const request = useRef(null); // { talk, id } of the recording that was sent
  const epoch = useRef(0); // a newer start, stop or close makes older answers count for nothing
  const limit = useRef(null);

  const release = useCallback(() => {
    clearTimeout(limit.current);
    abort.current?.abort();
    recorder.current?.cancel();
    recorder.current = null;
  }, []);

  // Whatever is on its way counts for nothing from now.
  const drop = useCallback(() => {
    epoch.current += 1;
    release();
  }, [release]);

  const receive = useCallback(
    (data) => {
      if (data.state !== 'response') return setState(data.state === 'dispatching' ? 'later' : 'failed');
      const words = data.transcript?.trim();
      if (!words) return setState('nothing');
      onWords(words);
      onClose();
    },
    [onWords, onClose]
  );

  const stop = useCallback(async () => {
    const token = epoch.current;
    const capture = recorder.current;
    if (!capture) return;
    recorder.current = null;
    clearTimeout(limit.current);
    setState('writing');
    try {
      const [audio, talk] = await Promise.all([capture.stop(), getTalkId()]);
      if (token !== epoch.current) return;
      request.current = { talk, id: crypto.randomUUID() };
      const form = new FormData();
      form.append('audio', audio, 'dictation.wav');
      const data = await familyApi.sendDictation(childId, talk, request.current.id, form);
      if (token === epoch.current) receive(data);
    } catch {
      if (token === epoch.current) setState(request.current ? 'later' : 'failed');
    }
  }, [childId, getTalkId, receive]);

  const start = useCallback(async () => {
    drop();
    const token = epoch.current;
    request.current = null;
    setState('recording');
    abort.current = new AbortController();
    try {
      const capture = await recordAudio(abort.current.signal, () => void stop());
      if (token !== epoch.current) return capture.cancel();
      recorder.current = capture;
      limit.current = setTimeout(() => void stop(), 60000);
    } catch {
      if (token === epoch.current) setState('refused');
    }
  }, [drop, stop]);

  // It listens as soon as the window opens; closing it, or the page, throws the recording away.
  const begin = useRef(start);
  begin.current = start;
  useEffect(() => {
    void begin.current();
    const hide = () => {
      if (!document.hidden || !recorder.current) return;
      drop();
      setState('stopped');
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      drop();
    };
  }, [drop]);

  async function check() {
    const token = epoch.current;
    try {
      const data = await familyApi.dictation(childId, request.current.talk, request.current.id);
      if (token === epoch.current) receive(data);
    } catch {
      if (token === epoch.current) setState('later');
    }
  }
  const again = ['nothing', 'stopped', 'failed'].includes(state);
  return (
    <Window open title="Say it" onClose={onClose}>
      {state === 'refused' ? <Message kind="say">{WORDS.refused}</Message> : <p role="status">{WORDS[state]}</p>}
      {state === 'recording' ? (
        <>
          <p className="pa-small">Your voice goes to our AI to be written down. We don’t keep the recording.</p>
          <Button onClick={() => void stop()} data-mst="dictate-stop">
            Stop
          </Button>
        </>
      ) : null}
      {again ? <Button onClick={() => void start()}>Try again</Button> : null}
      {state === 'later' ? <Button onClick={() => void check()}>Check again</Button> : null}
      <QuietLinks>
        <Quiet plain onClick={onClose}>
          Close
        </Quiet>
      </QuietLinks>
    </Window>
  );
}
