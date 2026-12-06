// What "Grade 10 now" leaves behind (Phase 1.53, design §3.8): the number of scripts the plan has room for, kept while the
// wizard's upload step counts down how many more to remove. A small store, so the dialog and the step needn't know each other.
// Area: settings

let room = null;
const listeners = new Set();
const announce = () => listeners.forEach((listener) => listener());

/** The scripts the plan has room for, or null when no refusal is waiting on the teacher. */
export const currentFewer = () => room;
export const subscribeFewer = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export function setFewer(left) {
  room = left;
  announce();
}
export const clearFewer = () => setFewer(null);

/** How many scripts to take out for the rest to fit: 0 when nothing is waiting or it already fits. */
export const fewerToRemove = (scripts, left) => (left === null ? 0 : Math.max(0, scripts - left));
