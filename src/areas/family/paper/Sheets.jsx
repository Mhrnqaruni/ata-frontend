// A paper laid out on A4 pages, off screen (Phase 1.71's follow-up, C9): its blocks are measured on one long page, shared
// out so that none is cut in two, and laid out page by page. Its look: papers.css.
// Area: family

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import logo from '../../../assets/mst_logo_dark_no_bg.png';
import { biggestSize, sharedOut } from './paperRules';
import './papers.css';

const SPACE = 950; // px between a page's top and its foot
const TALLEST = SPACE - 60; // a longer block, as an answer of 2,000 letters, gets smaller; a heading still fits above it.
// So does one with a formula that can't break and is too wide even in its smallest letters (useFittingFormulas.js).
const LEAST = 15 / 26; // big letters give way as far as the ordinary ones

/**
 * The size in which a block stands on its page: 1 as it is, or the biggest in which it fits. What doesn't fit at `least`
 * either gets smaller as a whole, so that nothing is ever cut off.
 */
function sizeOf(block, least) {
  const inside = block.firstChild; // this one changes: browsers don't agree on the height of the zoomed box itself
  const share = (size) => {
    inside.style.zoom = size;
    return Math.min(1, TALLEST / block.getBoundingClientRect().height, inside.clientWidth / inside.scrollWidth);
  };
  const size = biggestSize((tried) => share(tried) === 1, least);
  const last = size * share(size);
  inside.style.zoom = last;
  return last;
}

/**
 * `paper`: its `blocks` ({ el, keep, question }), the words in the `corner` and at the `foot` of each page (what it is, which may
 * be cut off, and whose), and `big` for big letters. `onReady(pages)` gets the pages' elements once their letters and pictures are there.
 */
export default function Sheets({ paper, onReady }) {
  const { blocks, corner, foot, big } = paper;
  const [laid, setLaid] = useState(null); // { pages, sizes }
  const host = useRef(null);

  useEffect(() => {
    let here = true;
    const inside = host.current;
    inside.getBoundingClientRect(); // from now on the letters it needs are on their way
    const pictures = Array.from(inside.querySelectorAll('img'), (img) => img.decode().catch(() => {}));
    Promise.all([document.fonts.ready, ...pictures]).then(() => {
      if (!here) return;
      if (laid) {
        onReady([...inside.children]);
        return;
      }
      const measured = [...inside.querySelectorAll('.pp-block')];
      const sizes = measured.map((block) => sizeOf(block, big ? LEAST : 1));
      const setAir = (air) => inside.style.setProperty('--air', air); // papers.css; the pages come into the same element
      const heightsAt = (air) => {
        setAir(air);
        return measured.map((block) => block.getBoundingClientRect().height);
      };
      const shared = sharedOut(blocks, heightsAt, SPACE);
      setAir(shared.air); // the last one tried may have been another
      setLaid({ pages: shared.pages, sizes });
    });
    return () => {
      here = false;
    };
  }, [laid, blocks, big, onReady]);

  const pages = laid?.pages ?? [blocks.map((_, at) => at)]; // to be measured they all stand on one page
  return createPortal(
    <div ref={host} className="pp-host" aria-hidden>
      {pages.map((places, n) => (
        <section key={n} className="pp" data-big={big ? '' : undefined}>
          <div className="pp-top">
            <img src={logo} alt="" height="40" />
            <span>{corner}</span>
          </div>
          {places.map((at) => (
            <div key={at} className="pp-block">
              <div style={laid ? { zoom: laid.sizes[at] } : undefined}>{blocks[at].el}</div>
            </div>
          ))}
          <div className="pp-foot">
            <span>
              <span>{foot[0]}</span>
              <span>&nbsp;· {foot[1]}</span>
            </span>
            <span>
              Page {n + 1} of {pages.length}
            </span>
          </div>
        </section>
      ))}
    </div>,
    document.body
  );
}
