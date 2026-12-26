// The yellow box: what a parent can say to the child, and nothing else is yellow (Phase 1.71, design.md). "Listen" reads
// it out where the words are English (ListenButton.jsx).
// Area: family

import { useEffect, useRef, useState } from 'react';
import { directionOf } from './inSentence';
import ListenButton from './ListenButton';
import { offer } from './listen';
import './say.css';

/** `name` is the child's; the box's children are paragraphs and numbered steps (Explained), or `lines` are its plain
 *  sentences. */
export default function Say({ name, lines, children }) {
  const box = useRef(null);
  const [offered, setOffered] = useState(false);
  useEffect(() => {
    offer(box.current, setOffered);
  }, [lines, children]);
  return (
    <div className="pa-say" data-listen={offered ? '' : undefined} ref={box}>
      <h3 className="pa-say-name">{name ? `Say to ${name}` : 'Say this'}</h3>
      {offered ? <ListenButton data-mst="listen" /> : null}
      {children ??
        lines.map((line) => (
          <p key={line} dir={directionOf(line)}>
            {line}
          </p>
        ))}
    </div>
  );
}
