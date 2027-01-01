// A draft as a card in the Assessments grid (Phase 1.64, design §3.1; Phase 1.73, W2, design 3.2): the assessment card's
// layout and CSS, the Draft chip, "class · date", what is happening with it, the button that opens it, and ⋮ with Delete.
// Area: assessments

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, Card, IconButton, Menu, MenuItem } from '@mui/material';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import MoreVert from '@mui/icons-material/MoreVert';
import StatusChip from '../../components/assessments/StatusChip';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import { plural } from '../../components/classes/rosterImport.js'; // .js: RosterImport.jsx sits beside it
import { useSnackbar } from '../../hooks/useSnackbar';
import analysisService from '../../services/analysisService';
import { invalidateTeacher } from '../../services/queryCache';
import { changedAt, draftPath } from './draftList';
import WaitLine from './progress/WaitLine';
import { doing, faultsOf, isUnderWay, stateOf } from './readingState';
import { stopPaper } from './sendingPapers';

const day = (iso) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : null;

// A failed paper's reason, cut to two lines, as a failed assessment's.
const TWO_LINES = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' };

// What is happening with the draft: its questions and marks once they're read, or else one line, with a bar while
// something is under way (until the server says how it stands, only the words).
function Standing({ draft, state, at }) {
  if (state === 'read') {
    // Missing isn't 0: without a mark on every question, only the questions show (QA's Q2-13).
    const marks = draft.totalMarks == null ? '' : ` · ${plural(draft.totalMarks, 'mark')}`;
    return (
      <div className="mst-asm-meta">
        {plural(draft.questions, 'question')}
        {marks}
      </div>
    );
  }
  if (state !== 'failed') {
    const wait = state === 'sending' ? { state: 'running' } : draft.wait || {};
    return <WaitLine at={at} narrow wait={wait} what={doing(state, draft.questions > 0) || 'No question paper yet'} />;
  }
  const faults = faultsOf(draft.error);
  const reason = faults.length ? faults.map((fault) => fault.title).join(' · ') : draft.error;
  const why = reason && (
    <span style={TWO_LINES} title={reason}>
      {reason}
    </span>
  );
  return <WaitLine narrow note={why} wait={{ state: 'stopped' }} what="The paper couldn’t be read." />;
}

/**
 * @param {object} props
 * @param {object} props.draft - a draft (GET /api/assessment-analyses): id, assessmentName, className (null for tags
 *   only or a removed class), questions, totalMarks (null unless every question has a mark); since Phase 1.73 `state`
 *   (readingState.js), `openId`, `changedAt`, `error` and `wait`; `onlyHere`: only this tab knows it (withPapers)
 * @param {number} [props.at] - when the list came (ms), so the time that's left counts on from there
 */
export default function DraftCard({ draft, at }) {
  const navigate = useNavigate();
  const { showSnackbar } = useSnackbar();
  const [anchor, setAnchor] = useState(null);
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const state = stateOf(draft);
  const open = () => navigate(draftPath(draft));
  // On confirm the card goes, when the drafts list refreshes. A failure shows the server's words, and the list looks
  // again: the draft may have gone on somewhere else.
  const remove = async () => {
    setDeleting(true);
    try {
      stopPaper(draft.id);
      if (!draft.onlyHere) await analysisService.removeDraft(draft.id);
    } catch (error) {
      showSnackbar(error.message, 'error');
      void invalidateTeacher(['drafts']);
    } finally {
      setDeleting(false);
      setAsking(false);
    }
  };
  const loses = isUnderWay(state)
    ? `“${draft.assessmentName}” will be lost, and we stop reading its paper.`
    : draft.questions
      ? `"${draft.assessmentName}" and its questions will be lost.`
      : `“${draft.assessmentName}” will be lost.`;
  const button = ['named', 'read'].includes(state) ? 'Continue' : 'Open';

  return (
    <Card id={`draft-${draft.id}`} className="mst-rim mst-asm-card mst-lift" data-enter="">
      <div className="mst-asm-body" onClick={open} role="presentation">
        <div className="mst-asm-top">
          <h2 className="mst-asm-title">{draft.assessmentName}</h2>
          <StatusChip status="Draft" />
        </div>
        <div className="mst-asm-meta">
          {[draft.className, day(changedAt(draft))].filter(Boolean).join(' · ') || 'Date unavailable'}
        </div>
        <Box sx={{ mt: state === 'read' ? 0 : 1.5 }}>
          <Standing at={at} draft={draft} state={state} />
        </Box>
      </div>
      <div className="mst-asm-foot">
        <IconButton
          aria-label={`Options for ${draft.assessmentName}`}
          aria-haspopup="menu"
          aria-expanded={Boolean(anchor)}
          onClick={(event) => setAnchor(event.currentTarget)}
          sx={{ width: 44, height: 44 }}
        >
          <MoreVert />
        </IconButton>
        <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
          <MenuItem
            onClick={() => {
              setAnchor(null);
              setAsking(true);
            }}
            sx={{ color: 'error.main' }}
          >
            <DeleteOutline fontSize="small" sx={{ mr: 1 }} />
            Delete
          </MenuItem>
        </Menu>
        {/* The small outlined button a failed card uses: this card needs the teacher (design §3.1). */}
        <Button size="small" variant="outlined" onClick={open} aria-label={`${button} ${draft.assessmentName}`}>
          {button}
        </Button>
      </div>
      <ConfirmationModal
        open={asking}
        onClose={() => setAsking(false)}
        onConfirm={remove}
        busy={deleting}
        confirmLabel="Delete"
        title="Delete this draft?"
        description={`${loses} You can't undo this.`}
      />
    </Card>
  );
}
