// Bigger writing for a child for whom small writing is hard (follow-up, design C11): a long word isn't divided, so the
// letters give way to it (bigger.css). Plain functions, tested in tests/familyBigger.test.mjs.
// Area: family

/** How many letters the longest word of these texts has; a formula isn't counted, it has a rule of its own. */
export function longestWord(...texts) {
  const words = texts
    .join(' ')
    .replace(/\$[^$]*\$/g, ' ')
    .split(/[ \t\r\n\-–]+/); // not at a fixed space: "3000 kg" is one word where it's drawn so
  return Math.max(1, ...words.map((word) => [...word].length));
}

/** What bigger.css reads on an element with these words. */
export const wordStyle = (...texts) => ({ '--word': longestWord(...texts) });
