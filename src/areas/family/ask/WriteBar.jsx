// The write field of a talk (Phase 1.71, design B4): camera, field with microphone, Send; above it the photo that goes
// with the next question, and what went wrong. It stays at the bottom, so nothing moves under a finger.
// Area: family

import { useLayoutEffect, useRef, useState } from 'react';
import ArrowUpwardRounded from '@mui/icons-material/ArrowUpwardRounded';
import MicRounded from '@mui/icons-material/MicRounded';
import PhotoCameraRounded from '@mui/icons-material/PhotoCameraRounded';
import { mergeDictation } from '../familyPresentation';
import useSupportContact from '../settings/useSupportContact';
import { Message, Quiet } from '../ui/parts';
import Dictate, { canDictate } from './Dictate';
import { wordFor } from './talkRules';
import useFiles from './useFiles';

// Where to write to us, as Settings shows it.
function AskUs() {
  const { href, words } = useSupportContact();
  return (
    <a className="pa-link" href={href}>
      {words}
    </a>
  );
}

// The photo or file that goes with the next question, and what happened to it.
function Attached({ childId, photo, onRemove, onRetry }) {
  const onlyThere = photo.state === 'ready' && !photo.files; // after a reload
  const saved = useFiles(childId, onlyThere ? photo.ids : []);
  const word = wordFor(photo.files ?? saved);
  const named = photo.pages > 1 ? `Your ${photo.pages} pages` : `Your ${word}`;
  return (
    <div className="pa-write-photo">
      {photo.preview ? <img src={photo.preview} alt="" /> : null}
      <span className="pa-small" role="status">
        {photo.state === 'sending' ? `Sending your ${word}…` : null}
        {photo.state === 'ready' ? [named, photo.problem].filter(Boolean).join('. ') : null}
        {photo.state === 'failed' ? photo.problem : null}
      </span>
      <span className="pa-write-does">
        {photo.fix === 'write' ? <AskUs /> : null}
        {photo.fix === 'again' ? <Quiet onClick={onRetry}>Send again</Quiet> : null}
        <Quiet plain onClick={onRemove}>
          Remove
        </Quiet>
      </span>
    </div>
  );
}

/** Its props are useField()'s: `onSend()` sends the text and the photo; `getTalkId` is for the microphone. */
export default function WriteBar({ childId, text, onText, onSend, problem, photo, getTalkId }) {
  const field = useRef(null);
  const camera = useRef(null);
  const insertion = useRef(null);
  const [listening, setListening] = useState(false);
  // The field grows with the words, up to its CSS height.
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`; // its frame, too
  }, [text]);
  function submit(event) {
    event?.preventDefault();
    if (!text.trim() && !photo.attached) return field.current?.focus();
    onSend();
  }
  function speak() {
    insertion.current = {
      text,
      start: field.current?.selectionStart ?? text.length,
      end: field.current?.selectionEnd ?? text.length,
    };
    setListening(true);
  }
  function heard(words) {
    const next = mergeDictation(text, words, insertion.current, false);
    if (next !== null) onText(next);
  }
  return (
    <form className="pa-write" onSubmit={submit}>
      {problem ? (
        <div className="pa-write-note">
          <Message>{problem}</Message>
        </div>
      ) : null}
      {photo.attached ? (
        <Attached childId={childId} photo={photo.attached} onRemove={photo.remove} onRetry={photo.retry} />
      ) : null}
      <button
        type="button"
        className="pa-round"
        title="Add a photo"
        aria-label="Add a photo"
        data-mst="ask-photo"
        onClick={() => camera.current?.click()}
      >
        <PhotoCameraRounded aria-hidden />
      </button>
      <input
        ref={camera}
        hidden
        type="file"
        multiple
        accept="image/jpeg,image/png,application/pdf"
        onChange={(event) => {
          const files = Array.from(event.target.files || []);
          event.target.value = '';
          if (files.length) photo.pick(files);
        }}
      />
      <span className="pa-write-field" data-mic={canDictate() ? '' : undefined}>
        <textarea
          ref={field}
          rows={1}
          dir="auto"
          maxLength={4000}
          placeholder="Write here"
          aria-label="Your question"
          value={text}
          onChange={(event) => onText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) submit(event);
          }}
        />
        {canDictate() ? (
          <button type="button" title="Say it" aria-label="Say it" data-mst="ask-mic" onClick={speak}>
            <MicRounded aria-hidden />
          </button>
        ) : null}
      </span>
      {/* The press keeps the keyboard open, so the button doesn't move away from the finger. */}
      <button
        type="submit"
        className="pa-round"
        data-send=""
        title="Send"
        aria-label="Send"
        data-mst="ask-send"
        onPointerDown={(event) => event.preventDefault()}
      >
        <ArrowUpwardRounded aria-hidden />
      </button>
      {listening ? (
        <Dictate childId={childId} getTalkId={getTalkId} onWords={heard} onClose={() => setListening(false)} />
      ) : null}
    </form>
  );
}
