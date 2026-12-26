// What the AI wrote for a parent to say to the child, as the yellow box shows it: often a question, and a second line for
// when the answer has come (Phase 1.71's follow-up 2). Plain functions, tested in tests/familyResult.test.mjs.
// Area: family

import { curly } from '../ui/inSentence.js';

/** The first of two lines asks: read out in one go, the second would give the answer away. */
export const asksFirst = (lines) => lines.length === 2 && lines[0].includes('?');

// The quotation marks around a line. A pair inside it stays: “8” is even.
const AROUND = /^“?((?:[^“”]|“[^“”]*”)*)”?$/;

/** A line without the quotation marks around it: that it's to be said, one knows already. */
export const withoutMarks = (line) => curly(line).replace(AROUND, '$1');

// Words of the AI's own before what's to be said: "When Kai answers: “Yes …”", "Then say: “Yes …”".
const OWN_START = /^(?:When|Then)\b([^“”:]*):\s*(?=“[^“”]*”$)/;
// A name, or a letter of another script. Beside the child's name it's somebody else.
const SOMEBODY = /\p{Lu}\p{L}|\p{Lo}/u;

/** "When Kai has answered:" stands over it already. With somebody else's name, or the child's in other letters, it stays. */
function withoutStart(line, name) {
  const [start, about] = line.match(OWN_START) ?? ['', ''];
  const isAboutChild = about.split(name).every((part, n) => !SOMEBODY.test(part) && !(n && /^[\p{L}\d]/u.test(part)));
  return isAboutChild ? line.slice(start.length) : line;
}

/** The lines as they stand in the yellow box. */
export function toSay(lines, name) {
  const own = asksFirst(lines) ? [lines[0], withoutStart(curly(lines[1]), name)] : lines;
  return own.map(withoutMarks);
}
