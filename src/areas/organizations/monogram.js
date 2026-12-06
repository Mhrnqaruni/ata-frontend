// The initials on an organisation's tile (design §2): the first letter or digit of each of the first two words that
// start with one, counted by grapheme. A name with no such word has none, and the tile shows an icon instead.
// Area: organizations

const segmenter =
  typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const STARTS_WITH_LETTER_OR_DIGIT = /^[\p{L}\p{N}]/u;

// A word's first character as the eye counts it: an accent or a joined sign stays with its letter.
const firstOf = (word) => (segmenter ? segmenter.segment(word).containing(0).segment : (Array.from(word)[0] ?? ''));

/** "Oak Primary School" gives "OP", "🌳 Oak School" gives "OS" and "🌳🌳" gives "" (the tile shows an icon). */
export function initialsOf(name) {
  const initials = [];
  for (const word of String(name ?? '').split(/\s+/)) {
    const first = word ? firstOf(word) : '';
    if (!STARTS_WITH_LETTER_OR_DIGIT.test(first)) continue; // an emoji or a symbol: the word is skipped
    initials.push(first.toLocaleUpperCase());
    if (initials.length === 2) break;
  }
  return initials.join('');
}
