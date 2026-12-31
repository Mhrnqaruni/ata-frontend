// The question before work is lost by leaving a page: the page on screen says what would be lost
// (components/review/useLeaveGuard.js), and every way out that isn't a link asks here (Phase 1.73, step 6.1). No React.
// Area: platform

let guard = null; // the page's { path, entry, ask() }, while leaving it would lose something

/** The page's guard, or null when nothing would be lost. ask() puts the question; true means the teacher agrees. */
export function setGuard(next) {
  guard = next;
}

/**
 * For a `beforeunload` event: the browser asks before the tab is closed or loaded again. Not once the sign-in is over:
 * nothing could be saved or sent any more, and the way to the sign-in page would ask at every step.
 */
export function askFirst(event) {
  if (!localStorage.getItem('authToken')) return;
  event.preventDefault();
  event.returnValue = '';
}

/** Before a way out that isn't a link, such as switching space or signing out: true when the page may be left. */
export const confirmLeave = () => !guard || guard.ask();

/**
 * The browser's Back and Forward. The address has changed by then, so to stay, the router mustn't hear of it and the
 * address goes back. A browser calls the window's listeners in the order they were added, so main.jsx calls this before
 * the router is there; one added by the page itself comes too late.
 */
export function watchBack(win = window) {
  win.addEventListener('popstate', (event) => {
    if (!guard || win.location.pathname === guard.path || guard.ask()) return;
    event.stopImmediatePropagation();
    win.history.go(guard.entry - win.history.state?.idx || 1); // the router numbers the tab's entries
  });
}
