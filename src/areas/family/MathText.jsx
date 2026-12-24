// Parent mode's maths text: the shared MathTextDisplay, with the numbers kept as written (familyMath.js), so a story's
// "2.350 cm" stays "2.350 cm"; a formula that can't be drawn is said in plain words. Every family screen uses this.
// Area: family

import { useMemo } from 'react';
import MathTextDisplay from '../../components/common/MathTextDisplay';
import { FORMULA } from '../../utils/formulas';
import { parseTextWithMath } from '../../utils/mathRenderer';
import { keepDigits, plainSums, withStrokes } from './familyMath';
import { blanksForMaths } from './ui/sums';

export default function MathText({ text, ...props }) {
  const shown = useMemo(() => {
    const drawable = blanksForMaths(text);
    const kept = keepDigits(drawable);
    // a parent never reads "[Math Error …]"
    const broken = parseTextWithMath(kept || '').some((part) => part.type === 'error');
    return broken ? plainSums(drawable) : (kept || '').replace(FORMULA, withStrokes);
  }, [text]);
  return <MathTextDisplay text={shown} {...props} />;
}
