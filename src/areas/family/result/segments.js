// The questions of a homework, a test and a quiz in one shape, which Segments.jsx draws (follow-up 2, K7):
// { id, sheet, number, question, state, mark, note, fields, inside, ask, own }. Tested in tests/familyResult.test.mjs.
// Area: family
//
// `state` is right, not, some (of its marks), none (no answer) or unsure; '' in a piece of writing, which has no marks.
// `note` is a short sentence before the answers. `ask` is askAbout()'s, for "Ask about this one" (chat/useAskAbout.jsx), and
// `own` is for YourWord, where the parent can say something.

const LONG = 40; // letters: longer answers stand one under the other, not side by side

/** An answer with a small word over it, in the colour of a state; '' is grey. A list, so that without words there's none. */
export const field = (label, text, is = '') => (text ? [{ label, text, is }] : []);

/**
 * What we have beside the child's answer. Beside a right one it never stands, also when only the parent counted it as right:
 * after her word nothing here speaks against it.
 */
export const ourField = ({ answer }) => field('Right answer', answer, 'right');

export const isLong = (fields) => fields.some(({ text }) => text.length > LONG);

/** What a question is called in a sentence: "number 2", or "number 2 on photo 2". No line begins with its numbers. */
export const nameOf = ({ number, sheet = '' }) =>
  `number\u00A0${number}${sheet && ` on ${sheet.toLowerCase().replace(' ', '\u00A0')}`}`;

/** Something was lost here: both answers stand on the closed card, too. */
export const isLost = (state) => state === 'not' || state === 'some';

/** The one that stands open when the page opens, so that a parent sees once what's inside: the first that isn't right. */
export const firstOpen = (rows) => rows.find(({ state }) => !state || isLost(state))?.id;

const MANY = 8; // questions: fewer are soon looked through
/**
 * Which ones to look at: "All 12", "Look at these 6" (whatever isn't right) and "Right 6", each with the ids of its
 * questions. None with only a few questions, or while one of the two would be empty.
 */
export function choicesOf(rows) {
  const isRight = ({ state }) => state === 'right';
  const [right, rest] = [rows.filter(isRight), rows.filter((row) => !isRight(row))];
  if (rows.length < MANY || !right.length || !rest.length) return [];
  const choice = (name, words, some) => ({ name, words: `${words} ${some.length}`, ids: some.map(({ id }) => id) });
  return [choice('all', 'All', rows), choice('look', 'Look at these', rest), choice('right', 'Right', right)];
}

/** The questions by the photo they stand on, in their own order: [{ sheet, rows }]. */
export function bySheet(rows) {
  const sheets = [];
  for (const row of rows) {
    const { sheet = '' } = row;
    if (sheets.at(-1)?.sheet !== sheet) sheets.push({ sheet, rows: [] });
    sheets.at(-1).rows.push(row);
  }
  return sheets;
}
