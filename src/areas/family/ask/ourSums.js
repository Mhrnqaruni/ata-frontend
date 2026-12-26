// The parent side's sums inside an AI's Markdown (Phase 1.71, design B16): a simple formula is drawn with our own letters,
// as ui/Words.jsx does, and the rest stays with the maths font; a quote that begins "Say to" is marked for the yellow box.
// Area: family

import { withStrokes } from '../familyMath.js';
import { inPieces, inSum, inWords, withSigns } from '../ui/longLines.js';
import { mathPart, simpleSum, sumParts } from '../ui/sums.js';

const words = (node) => (node.type === 'text' ? node.value : (node.children || []).map(words).join(''));
const classes = (node) => [].concat(node.properties?.className || []);
const element = (tagName, properties, children) => ({ type: 'element', tagName, properties, children });
const text = (value) => ({ type: 'text', value });

const fraction = ({ top, bottom }) =>
  element('span', { className: ['pa-frac'], role: 'img', ariaLabel: `${top} over ${bottom}` }, [
    element('span', {}, [text(top)]),
    element('span', {}, [text(bottom)]),
  ]);
const sum = (parts) =>
  element(
    'span',
    { className: ['pa-sum'] },
    inSum(parts).map((part) =>
      part.held
        ? element(
            'span',
            { className: ['pa-hold'] },
            part.held.map((one) => (one.top ? fraction(one) : text(one)))
          )
        : text(part)
    )
  );

// For the maths font: a long equation may go on in the next line, also one on a line of its own (ui/longLines.js).
const inline = (formula) =>
  element('code', { className: ['language-math', 'math-inline'] }, [text(withStrokes(inPieces(formula)))]);

// remark-math's formulas arrive as <code class="math-inline">, or <pre><code class="math-display">.
function formulaOf(node) {
  const code = node.tagName === 'pre' ? node.children.find((child) => child.tagName === 'code') : node;
  return code?.tagName === 'code' && classes(code).includes('language-math') ? words(code) : null;
}

function onItsOwn(formula) {
  const parts = simpleSum(formula);
  if (parts) return element('p', {}, [sum(parts)]);
  return element('p', { className: ['pa-formula'] }, [inline(`\\displaystyle ${formula}`)]);
}

// "> **Say to Kai:** …" becomes the quote's marker: data-said on the quote, and the marker's look on its first words,
// without the colon, as on every other page.
function markSaid(quote) {
  const first = quote.children.find((child) => child.tagName === 'p');
  const lead = first?.children[0];
  if (lead?.tagName !== 'strong' || !/^say to /i.test(words(lead))) return;
  quote.properties = { ...quote.properties, dataSaid: '' };
  lead.properties = { ...lead.properties, className: ['pa-say-name'] };
  const end = lead.children.at(-1);
  if (end?.type === 'text') end.value = end.value.replace(/\s*:\s*$/, '');
}

// A child as parts of the text around it (ui/sums.js), or as the { node } it is.
function partsOf(child) {
  if (child.type === 'text') return sumParts(child.value).map((part) => (part.formula ? { text: part.formula } : part)); // "3/8"
  if (child.type !== 'element') return [{ node: child }];
  const formula = formulaOf(child);
  if (formula !== null) return [child.tagName === 'pre' ? { node: onItsOwn(formula) } : mathPart(`$${formula}$`)];
  if (child.tagName === 'blockquote') markSaid(child);
  if (!['code', 'pre', 'a'].includes(child.tagName)) walk(child);
  return [{ node: child }];
}

function drawn({ node, sum: parts, formula, text: value }) {
  if (parts) return sum(parts);
  return node ?? (formula ? inline(formula.slice(1, -1)) : text(inWords(value)));
}

function walk(node) {
  node.children = withSigns(node.children.flatMap(partsOf)).map(drawn);
}

// Right after the first yellow box: the right answer to what was explained there. Further down may stand "Now Kai tries
// number 3 alone", and under that it would pass for the answer to number 3.
const afterFirstQuote = (node, place) =>
  node.children.some((child, at) => {
    if (child.tagName !== 'blockquote') return Boolean(child.children) && afterFirstQuote(child, place);
    node.children.splice(at + 1, 0, place);
    return true;
  });

/**
 * A rehype plugin that runs before KaTeX. `heading` stands over the first list of steps. With `answer` it also leaves a place
 * for the right answer, an empty <footer>: after the first yellow box, or at the end when there's none.
 */
export default function rehypeOurSums({ answer = false, heading = '' } = {}) {
  return (tree) => {
    walk(tree);
    const steps = tree.children.findIndex((child) => child.tagName === 'ol');
    if (heading && steps >= 0)
      tree.children.splice(steps, 0, element('h3', { className: ['pa-part'] }, [text(heading)]));
    const place = element('footer', {}, []);
    if (answer && !afterFirstQuote(tree, place)) tree.children.push(place);
  };
}
