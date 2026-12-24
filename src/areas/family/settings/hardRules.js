// "What's hard for Kai?" (follow-up, design C11): the five ticks with what each changes, the line on the child's page, and
// what "Save" sends. No React; tested in tests/familyHard.test.mjs.
// Area: family

export const HARD = [
  {
    value: 'reading',
    words: 'Reads slowly, or is new to English',
    small: 'Short sentences and easy words. Hard words are explained.',
  },
  { value: 'writing', words: 'Small writing is hard to read', small: 'Bigger writing on the screen and on paper.' },
  {
    value: 'nervous',
    words: 'Gets nervous in tests',
    small: 'The first two questions are easy. We don’t say how long it takes.',
  },
  { value: 'tired', words: 'Gets tired quickly', small: 'Shorter: 3 questions in a quiz, 5 in a test.' },
  { value: 'steps', words: 'Needs small steps', small: 'We explain one small thing at a time.' },
];

/** The letters of the note that the AI gets. An older, longer note stays as it is. */
export const NOTE_ROOM = 500;

/** The ticks we know, in the page's order: one of a newer version is left out. */
const ticks = (helps) => HARD.map(({ value }) => value).filter((value) => helps?.includes(value));

/** On the child's page: how many are ticked and whether something is written, never which. */
export function hardLine(child) {
  const count = ticks(child.helps).length;
  const note = Boolean(child.notes?.trim());
  if (!count) return note ? 'You wrote a note' : 'Nothing ticked yet';
  const things = `You ticked ${count} ${count === 1 ? 'thing' : 'things'}`;
  return note ? `${things} and wrote a note` : things;
}

/** Settings asks "Is something hard for Kai?" as long as nothing is ticked and nothing written. */
export const asksWhatsHard = (child) => !ticks(child.helps).length && !child.notes?.trim();

/** Whether the page differs from how it was opened: `page` is { helps, note }. */
export const hardChanged = (opened, now) =>
  ticks(opened.helps).join() !== ticks(now.helps).join() || opened.note.trim() !== now.note.trim();

/** What "Save" sends: the ticks, and the note only when it was changed. Emptied, it goes as null. */
export function hardPart(opened, now) {
  const part = { helps: ticks(now.helps) };
  if (opened.note.trim() !== now.note.trim()) part.notes = now.note.trim() || null;
  return part;
}
