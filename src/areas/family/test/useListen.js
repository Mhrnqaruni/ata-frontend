// "Listen" on a page that reads out several things one after the other, a question and then its answers (Phase 1.71, design
// B20): whether this phone has a voice for them, which one it's saying, and quiet when the page goes on.
// Area: family

import { useEffect, useState } from 'react';
import { offerVoice, quiet, readOut, wordsOf } from '../ui/listen';

/** `fits`: the words are English. `page` changes with every question. `press(boxes)` starts or stops. */
export default function useListen(fits, page) {
  const [voice, setVoice] = useState(false);
  const [saying, setSaying] = useState(-1);
  useEffect(() => offerVoice(setVoice, () => fits), [fits]);
  function hush() {
    quiet();
    setSaying(-1);
  }
  useEffect(() => hush, [page]);
  return {
    voice,
    saying,
    press: (boxes) => (saying >= 0 ? hush() : readOut([...boxes].map(wordsOf), setSaying)),
  };
}
