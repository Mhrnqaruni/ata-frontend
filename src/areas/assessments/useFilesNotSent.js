// Files chosen on an assessment page and not sent yet (Phase 1.73, step 6.1; design.md 12.3): nothing keeps them, so
// leaving the page asks first. The same question for Quick's boxes and for the wizard's papers and answer sheets.
// Area: assessments

import useLeaveGuard from '../../components/review/useLeaveGuard';

export const leaveFiles = (count) =>
  count === 1
    ? "Leave without your file? The file you chose isn't sent yet, so you'd have to choose it again."
    : `Leave without your files? The ${count} files you chose aren't sent yet, so you'd have to choose them again.`;

/** count: the files in the page's boxes; sending: they're on their way, so only closing the tab asks. */
export default function useFilesNotSent(count, sending) {
  useLeaveGuard(count, 'Back to assessments', { words: leaveFiles, sending });
}
