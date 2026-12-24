// The yellow box: what a parent can say to the child, and nothing else is yellow (Phase 1.71, design.md). "Listen" reads
// it out with the phone's own voice, where there is one and the words are English (listen.js).
// Area: family

import { useEffect, useRef, useState } from 'react';
import VolumeUpRounded from '@mui/icons-material/VolumeUpRounded';
import { directionOf } from './inSentence';
import { listen, offer, quiet } from './listen';
import './say.css';

/** `name` is the child's; the box's children are paragraphs and numbered steps (Explained), or `lines` are its plain
 *  sentences. */
export default function Say({ name, lines, children }) {
  const box = useRef(null);
  const [offered, setOffered] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => offer(box.current, setOffered), [lines, children]);
  // Only when the box goes away: the words above are new objects at every look of a page that waits.
  useEffect(() => quiet, []);
  return (
    <div className="pa-say" data-listen={offered ? '' : undefined} ref={box}>
      <h3 className="pa-say-name">{name ? `Say to ${name}` : 'Say this'}</h3>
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
      {children ??
        lines.map((line) => (
          <p key={line} dir={directionOf(line)}>
            {line}
          </p>
        ))}
    </div>
  );
}
