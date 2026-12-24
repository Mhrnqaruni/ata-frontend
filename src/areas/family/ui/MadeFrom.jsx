// What a thing was made from, and what couldn't be used: on its ready page and at the end of its result (follow-up, C8).
// Area: family

import { leftOut, madeFrom } from './madeFromWords';

/** `activity` as the server gives it. Nothing stands there when it was made from the parent's words. */
export default function MadeFrom({ activity }) {
  const { sourceFiles, sourceChapters, result } = activity;
  const lines = [madeFrom(sourceFiles, sourceChapters), leftOut(result?.unread)].filter(Boolean);
  return lines.map((words) => (
    <p key={words} className="pa-small pa-made-by" style={{ overflowWrap: 'anywhere' }}>
      {words}
    </p>
  ));
}
