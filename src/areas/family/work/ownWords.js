// The window "Name and labels" (follow-up, F3): the labels that stand there, what a press and "Add" do, and what "Save"
// sends. No React; tested in tests/familyOwnWords.test.mjs.
// Area: family

/** The longest name and label, in letters, and the most labels on one thing: what the server takes. */
export const LONGEST = { name: 60, label: 30 };
export const MOST = 5;

const HELP = ['Do again', 'For the teacher', 'Exam']; // until she has a label of her own

const clean = (typed) => typed.trim().replace(/\s+/g, ' ');
const sameAs = (label) => (one) => one.toLowerCase() === label.toLowerCase();

/** The window as it opens: today's name in the field, this thing's labels pressed, and behind them her others. */
export function opened({ name, labels, all }, ours) {
  const hers = [...labels, ...all.filter((label) => !labels.some(sameAs(label)))];
  return { name: name || ours, on: labels, all: hers.length ? hers : HELP, typed: '' };
}

export const pressed = (page, label) => ({
  ...page,
  on: page.on.includes(label) ? page.on.filter((one) => one !== label) : [...page.on, label],
});

/** "Add": the typed label stands there, pressed. "exam" is the "Exam" that she has already. */
export function added(page) {
  const typed = clean(page.typed);
  const label = page.all.find(sameAs(typed)) ?? typed;
  if (!label || page.on.includes(label)) return { ...page, typed: '' };
  return {
    ...page,
    typed: '',
    on: [...page.on, label],
    all: page.all.includes(label) ? page.all : [...page.all, label],
  };
}

/** What "Save" sends: with the label that she typed and didn't add. Our own name isn't one of hers, so it's sent as ''. */
export function toSave(page, ours) {
  const name = clean(page.name);
  return { name: name === clean(ours) ? '' : name, labels: added(page).on };
}
