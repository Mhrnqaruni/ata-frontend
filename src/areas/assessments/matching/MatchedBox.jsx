// The blue box on a paper's page after the teacher gave the paper to a student (Phase 1.73, W4; design.md 5.3): what the
// paper itself says, who has it, and "Take it back", which asks nothing, because nothing is lost.
// Area: assessments

import { useState } from 'react';
import { Alert, Button } from '@mui/material';
import useMatching from './useMatching';
import { WORDS } from './words';
import './matching.css';

// review: the page's answer. Its matchedFrom is { name, number, note } only on a paper the teacher has matched.
export default function MatchedBox({ jobId, review }) {
  const [busy, setBusy] = useState(false);
  const { takeBack } = useMatching(jobId);
  if (!review.matchedFrom) return null;

  const back = async () => {
    setBusy(true);
    await takeBack(review.studentId);
    setBusy(false);
  };
  return (
    <Alert
      action={
        <Button className="mst-match-button" data-mst="match-take-back" disabled={busy} onClick={back} size="small">
          {WORDS.takeBack}
        </Button>
      }
      severity="info"
      sx={{ mb: 2 }}
    >
      {WORDS.youMatched(review.matchedFrom, review.studentName)}
    </Alert>
  );
}
