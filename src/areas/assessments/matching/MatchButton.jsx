// "Match to a student…" (Phase 1.73, W4; design.md 5.1): under an unmatched paper in the list, and in the yellow box on its
// own page. The server says whether the paper can be matched (canMatch): not without a class, and an older one never.
// Area: assessments

import { useState } from 'react';
import { Button } from '@mui/material';
import MatchPaperDialog from './MatchPaperDialog';
import { paperOf, WORDS } from './words';
import './matching.css';

// paper: the paper's row in the list, or its page's answer.
export default function MatchButton({ jobId, paper }) {
  const [open, setOpen] = useState(false);
  if (!paper.canMatch) return null;
  return (
    <>
      <Button className="mst-match-button" data-mst="match-open" onClick={() => setOpen(true)} size="small">
        {WORDS.open}
      </Button>
      {open ? <MatchPaperDialog jobId={jobId} onClose={() => setOpen(false)} paper={paperOf(paper)} /> : null}
    </>
  );
}
