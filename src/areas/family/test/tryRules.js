// What a phone keeps of a child's try at a test until it's handed in (Phase 1.71's follow-up, C7): every answer at once,
// and which of them the server hasn't got yet. Plain functions, tested in tests/familyTestTry.test.mjs.
// Area: family

/** A try with nothing in it. `after` is the newest marking's id, or null: it's the try after that one. */
export const freshTry = (after = null) => ({
  after,
  begun: false, // on the screen
  index: null, // the question the child is at
  answers: {}, // { q3: { pick | text, at, over, waiting } }: `waiting` until the server has it
  way: '', // 'screen' or 'paper', until the server has it
  handIn: null, // { id, … } from "I'm done" on
});

const markingOf = (state) => state.marking?.id ?? null;

/** The kept try, while it's the one that's under way: when another phone has handed it in, it's over. */
export const tryNow = (kept, state) => (kept?.after === markingOf(state) ? kept : freshTry(markingOf(state)));

const time = (answer) => Date.parse(answer.at);

/** Which answer to a question stands, the phone's or the server's: the newer one, as the server itself does it. */
function standing(mine, saved) {
  if (!mine || !saved) return mine ?? saved;
  // The server still has the one that this phone's takes the place of, so the clocks don't matter.
  if (mine.waiting && mine.over === saved.at) return mine;
  return time(mine) > time(saved) ? mine : saved;
}

/** The answers as they stand, question by question: what the server has, and what's only on this phone. */
export function answersOf(kept, state) {
  const names = new Set([...Object.keys(state.answers), ...Object.keys(kept.answers)]);
  return Object.fromEntries([...names].map((name) => [name, standing(kept.answers[name], state.answers[name])]));
}

/** The try after a press or a letter. `value` is { pick } or { text }, `at` the phone's time. */
export function withAnswer(kept, state, name, value, at) {
  const mine = kept.answers[name];
  // What the server has: its own word, or what it took from this phone since it was last read.
  const over = standing(mine?.waiting ? undefined : mine, state.answers[name])?.at ?? null;
  return { ...kept, begun: true, answers: { ...kept.answers, [name]: { ...value, at, over, waiting: true } } };
}

/** What the server hasn't got yet, as it wants it; null when it has everything. */
export function toSend(kept) {
  const waiting = Object.entries(kept.answers).filter(([, answer]) => answer.waiting);
  if (!waiting.length && !kept.way) return null;
  return {
    answers: Object.fromEntries(waiting.map(([name, { pick, text, at, over }]) => [name, { pick, text, at, over }])),
    after: kept.after,
    index: kept.index ?? undefined,
    way: kept.way || 'screen', // an answer that's typed is one on the screen
  };
}

/** The try after the server took `sent` and gave back `state`. What was changed in the meantime still waits. */
export function received(kept, sent, state) {
  const answers = { ...kept.answers };
  for (const [name, { at }] of Object.entries(sent.answers)) {
    const saved = state.answers[name];
    if (answers[name].at !== at) answers[name] = { ...answers[name], over: saved?.at ?? null };
    else if (saved) answers[name] = saved;
    else delete answers[name]; // no answer was left in it, so the server forgot the whole try
  }
  return { ...kept, answers, way: kept.way === sent.way ? '' : kept.way };
}
