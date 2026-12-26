// The head of every result (Phase 1.71's follow-up, C7): the big circle, beside it what came out, and under it what it
// was and when. A test, a quiz and homework have the same one; its words are made in headRules.js.
// Area: family

import { useEffect, useRef } from 'react';
import { KIND_ICONS } from '../ui/kindIcons';
import { Kind, Score } from '../ui/Score';
import { Title } from '../ui/parts';
import { useFamily } from '../useFamily';
import { whatItWas } from './headRules';
import './head.css';

/**
 * `percent` is percentOf()'s: while it's null, because something is open, the kind's picture stands in the circle's place.
 * `about` is what it was: { kind, title, ownName, at }. `lines` stand small between the two, as the number after a hard
 * one, and `children` under them.
 */
export default function Head({ percent, title, tab, lines = [], about, children }) {
  const { announce } = useFamily();
  const told = useRef(title);
  useEffect(() => {
    if (told.current !== title) announce(title); // after the parent's own word on a question
    told.current = title;
  }, [title, announce]);
  return (
    <div className="pa-result">
      {percent === null ? <Kind big icon={KIND_ICONS[about.kind]} /> : <Score big percent={percent} />}
      <div>
        <Title tab={tab}>{title}</Title>
        {[...lines, whatItWas(about)].filter(Boolean).map((line) => (
          <p key={line} className="pa-lead">
            {line}
          </p>
        ))}
        {children}
      </div>
    </div>
  );
}
