// What "Grade up to 2 papers now" leaves behind (Phase 1.53, design §3.8; Phase 1.61, SOT-8): the scripts the plan has room for, the scripts
// each paper makes, and the review page's own way to prepare fewer students. Small stores, so the dialog and pages needn't know each other.
// Area: settings

let room = null;
let papers = [];
let prepareFewer = null;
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

/** The most whole papers that fit in `fits` scripts, smallest first: papers of 3, 1 and 1 scripts with room for 2 make 2 papers. */
export function papersThatFit(list, fits) {
  let space = Number.isFinite(fits) ? fits : 0;
  let count = 0;
  for (const scripts of [...list].sort((a, b) => a - b)) {
    if (scripts > space) break;
    space -= scripts;
    count += 1;
  }
  return count;
}

/** The wizard's upload step publishes the scripts each chosen paper makes; the limit dialog reads them when it opens. */
export const setPapers = (list) => {
  papers = list;
};
export const currentPapers = () => papers;

/** The review page registers what "Prepare for N students now" does (it knows the job and the waiting students). */
export function registerPrepareFewer(handler) {
  prepareFewer = handler;
  return () => {
    if (prepareFewer === handler) prepareFewer = null;
  };
}
export const runPrepareFewer = (count) => prepareFewer?.(count);
/** Whether a page can prepare fewer students, so the dialog never offers a button that does nothing. */
export const hasPrepareFewer = () => prepareFewer !== null;
