// Shows an AI answer in the family space as Markdown with maths, with raw HTML, images and unsafe links off.
// Area: family

import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { namedDollars } from '../../utils/formulas';
import { LOOKS_BEHIND } from '../../utils/oldPhones';
import { safeMarkdownUrl } from './familyPresentation';
import { directionIn } from './ui/inSentence';
import './ui/steps.css';
import useFittingFormulas from './ui/useFittingFormulas';

const NONE = [];
// The part for tables looks behind; an old phone shows a table as its lines.
const PLUGINS = LOOKS_BEHIND ? [remarkGfm, remarkMath] : [remarkMath];

/**
 * Raw HTML and model images are disabled; source citations use separate validated controls. `rehype` adds plugins that
 * run before the maths font, and `components` draws some elements another way (the parents' yellow box).
 */
export default React.memo(function FamilyMarkdown({ text = '', rehype = NONE, components }) {
  return (
    <div ref={useFittingFormulas(text)} className="fam-markdown">
      <ReactMarkdown
        skipHtml
        remarkPlugins={PLUGINS}
        rehypePlugins={[
          ...rehype,
          [
            rehypeKatex,
            {
              trust: false,
              strict: 'ignore',
              throwOnError: false,
              maxExpand: 100,
              maxSize: 20,
            },
          ],
        ]}
        urlTransform={safeMarkdownUrl}
        components={{
          img: () => null,
          a: ({ href, children }) => {
            if (!href) return <span>{children}</span>;
            // A number to ring opens the phone, not a new tab.
            const away = href.startsWith('tel:') ? {} : { target: '_blank', rel: 'noopener noreferrer' };
            return (
              <a href={href} {...away}>
                {children}
              </a>
            );
          },
          ol: ({ node, start, children }) => (
            <ol className="pa-numbered" start={start} dir={directionIn(node)}>
              {children}
            </ol>
          ),
          table: ({ children }) => (
            <div className="fam-table-scroll" tabIndex={0} role="region" aria-label="Scrollable answer table">
              <table>{children}</table>
            </div>
          ),
          ...components,
        }}
      >
        {namedDollars(String(text).slice(0, 16000))}
      </ReactMarkdown>
    </div>
  );
});
