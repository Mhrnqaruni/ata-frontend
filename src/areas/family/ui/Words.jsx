// One line of an AI's or a parent's text on the parent side: simple sums and fractions in our own letters (sums.js), the
// rest of the maths as before (MathText), and the direction its language runs in (Phase 1.71, design B16).
// Area: family

import { Fragment } from 'react';
import MathText from '../MathText';
import { amongWords, inPieces, inSum, inWords, isDisplayed, withBreaks, withSigns } from './longLines';
import { inOrder } from './inSentence';
import { sumParts, withoutStars } from './sums';
import useFittingFormulas from './useFittingFormulas';

/** A fraction as in the exercise book; read out as "3 over 8". */
export const Frac = ({ top, bottom }) => (
  <span className="pa-frac" role="img" aria-label={`${top} over ${bottom}`}>
    <span>{top}</span>
    <span>{bottom}</span>
  </span>
);

/** A sum in a box of its own, always from left to right. `parts` as simpleSum() gives them. */
export const Sum = ({ parts }) => (
  <span className="pa-sum">
    {inSum(parts).map((part, n) => (
      <span key={n} className={part.held && 'pa-hold'}>
        {part.held ? part.held.map((one, m) => (one.top ? <Frac key={m} {...one} /> : one)) : part}
      </span>
    ))}
  </span>
);

// "You eat 2, I eat 3.": the number that ends a sentence never starts a line, where it would look like "question 3".
const ending = (text) => text.replace(/ (\d+[.!?])(?=\s|$)/g, `${String.fromCharCode(160)}$1`);

// Drawn by the maths font; "$$…$$" on a line of its own.
function Formula({ formula }) {
  const text = inPieces(amongWords(formula));
  return (
    <span ref={useFittingFormulas(text)} className={isDisplayed(formula) ? 'pa-formula' : undefined}>
      <MathText text={text} />
    </span>
  );
}

/** The text itself, inside whatever element the page gives it. The AI's stars for bold words aren't shown. */
export default function Words({ text }) {
  return withBreaks(withSigns(sumParts(ending(inOrder(withoutStars(text)))))).map((part, n) => {
    if (part.formula) return <Formula key={n} formula={part.formula} />;
    if (part.sum && !part.own) return <Sum key={n} parts={part.sum} />;
    if (part.sum)
      return (
        <span key={n} className="pa-formula">
          <Sum parts={part.sum} />
        </span>
      );
    if (part.text) return <Fragment key={n}>{inWords(part.text)}</Fragment>;
    return part.gap ? <span key={n} className="pa-gap" /> : <br key={n} />;
  });
}
