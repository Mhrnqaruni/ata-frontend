// Shows text with its maths formulas ($...$ and $$...$$) typeset by KaTeX, and the rest as plain text.
// Used wherever assessment, quiz or family-page text can contain maths.
// Area: platform

import React, { useMemo } from 'react';
import 'katex/dist/katex.min.css';
import { toDisplayFractions } from '../../utils/displayFractions';
import { parseTextWithMath } from '../../utils/mathRenderer';

/**
 * Component to display text with rendered math formulas
 * Parses $...$ and $$...$$ and renders them using KaTeX
 * `displayFractions` (off by default) shows a written \frac at the text's size, as the quiz editor's previews do.
 */
const MathTextDisplay = ({ text, component: Component = 'span', displayFractions = false, ...props }) => {
  const rendered = useMemo(
    () => parseTextWithMath(displayFractions ? toDisplayFractions(text || '') : text || ''),
    [text, displayFractions]
  );

  return (
    <Component {...props}>
      {rendered.map((part, idx) => {
        if (part.type === 'text') {
          return <span key={idx}>{part.content}</span>;
        } else if (part.type === 'math') {
          return (
            <span
              key={idx}
              dangerouslySetInnerHTML={{ __html: part.content }}
              style={{
                display: part.isDisplay ? 'block' : 'inline',
                maxWidth: '100%',
                overflowX: part.isDisplay ? 'auto' : undefined,
              }}
            />
          );
        } else if (part.type === 'error') {
          return (
            <span
              key={idx}
              style={{
                color: 'var(--mst-error)',
                background: 'var(--mst-error-surface)',
                padding: '2px 4px',
                borderRadius: '2px',
              }}
            >
              [Math Error: {part.content}]
            </span>
          );
        }
        return null;
      })}
    </Component>
  );
};

export default MathTextDisplay;
