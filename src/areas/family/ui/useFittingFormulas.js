// A formula without a place to break, such as an integral, gets smaller until it fits its line. 13 px at least: the
// smallest writing on our papers.
// Area: family

import { useLayoutEffect, useRef } from 'react';

const SMALLEST = 13;
const sizeOf = (element) => parseFloat(getComputedStyle(element).fontSize);

// The box whose line the formula stands in.
function blockOf(element) {
  let block = element;
  while (block?.parentElement && /^(inline|contents)/.test(getComputedStyle(block).display))
    block = block.parentElement;
  return block;
}

function fit(formula) {
  formula.style.fontSize = '';
  const block = blockOf(formula.parentElement);
  const { paddingLeft, paddingRight } = getComputedStyle(block);
  const room = block.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
  const pieces = Array.from(
    formula.querySelectorAll('.katex-html > .base'),
    (base) => base.getBoundingClientRect().width
  );
  const widest = Math.max(0, ...pieces);
  if (!(room > 0) || widest <= room) return; // it fits, or it isn't in sight yet
  const size = sizeOf(formula);
  const smaller = Math.max(SMALLEST / size, room / widest) * (size / sizeOf(formula.parentElement));
  formula.style.fontSize = `${Math.floor(smaller * 100) / 100}em`; // in em, so it holds with the phone's bigger letters
}

/** For the element around some formulas: they fit after each new `text`, and when its width changes. Gives its ref. */
export default function useFittingFormulas(text) {
  const around = useRef(null);
  useLayoutEffect(() => {
    const fitAll = () => around.current?.querySelectorAll('.katex').forEach(fit);
    fitAll();
    document.fonts?.ready.then(fitAll); // the letters may still be on their way
    if (!window.ResizeObserver) return undefined;
    const watch = new ResizeObserver(() => requestAnimationFrame(fitAll));
    watch.observe(blockOf(around.current));
    return () => watch.disconnect();
  }, [text]);
  return around;
}
