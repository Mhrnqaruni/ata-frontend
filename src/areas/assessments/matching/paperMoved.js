// Where a paper is now (Phase 1.73, W4): the paper's page has the id of whoever has the paper in its address, so a match,
// and taking it back, give it another one. The open page hears it, whoever pressed, the message's Undo included.
// Area: assessments

import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

const MOVED = 'mst-paper-moved';

// Says that the paper which stood under the id `from` stands under `to` now. Both the same: nothing moved here, but what
// the list shows may be old.
export function sayMoved(jobId, from, to) {
  const detail = { jobId: String(jobId), from: String(from), to: String(to) };
  window.dispatchEvent(new CustomEvent(MOVED, { detail }));
}

// Calls onMoved({ from, to }) each time a paper of this assessment went to a student or came back.
export function usePaperMoved(jobId, onMoved) {
  const newest = useRef(onMoved);
  useEffect(() => {
    newest.current = onMoved;
  });
  useEffect(() => {
    const heard = ({ detail }) => {
      if (detail.jobId === String(jobId)) newest.current(detail);
    };
    window.addEventListener(MOVED, heard);
    return () => window.removeEventListener(MOVED, heard);
  }, [jobId]);
}

// The paper's page stays on its paper: it replaces its address when the paper moves, and when an old address was opened,
// which the server answers with the paper of the student who has it now (answeredId is the id in that answer).
export function useFollowPaper(jobId, entityId, answeredId) {
  const navigate = useNavigate();
  const address = (id) => `/assessments/${jobId}/review/${id}${window.location.search}`;
  const right = answeredId && String(answeredId) !== String(entityId) ? address(answeredId) : null;
  useEffect(() => {
    if (right) navigate(right, { replace: true });
  }, [right, navigate]);
  usePaperMoved(jobId, ({ from, to }) => {
    if (from === String(entityId) && to !== from) navigate(address(to), { replace: true });
  });
}
