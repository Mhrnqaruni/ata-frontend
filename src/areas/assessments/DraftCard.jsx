// A draft as a card in the Assessments grid (Phase 1.64, design §3.1): the assessment card's layout and CSS, the
// Draft chip, "class · date", its questions and marks, Continue, and ⋮ with Delete.
// Area: assessments

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, IconButton, Menu, MenuItem } from '@mui/material';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import MoreVert from '@mui/icons-material/MoreVert';
import StatusChip from '../../components/assessments/StatusChip';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import { plural } from '../../components/classes/rosterImport.js'; // .js: RosterImport.jsx sits beside it
import { useSnackbar } from '../../hooks/useSnackbar';
import analysisService from '../../services/analysisService';

const day = (iso) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : null;

/**
 * @param {object} props
 * @param {object} props.draft - an open draft (GET /api/assessment-analyses): id, assessmentName, className (null for
 *   tags only or a removed class), questions, totalMarks (null unless every question has a mark), readAt and savedAt
 */
export default function DraftCard({ draft }) {
  const navigate = useNavigate();
  const { showSnackbar } = useSnackbar();
  const [anchor, setAnchor] = useState(null);
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const open = () => navigate(`/assessments/new?analysisId=${encodeURIComponent(draft.id)}`);
  // On confirm the card goes, when the drafts list refreshes; a failure shows the server's words.
  const remove = async () => {
    setDeleting(true);
    try {
      await analysisService.removeDraft(draft.id);
    } catch (error) {
      showSnackbar(error.message, 'error');
    } finally {
      setDeleting(false);
      setAsking(false);
    }
  };
  // Missing isn't 0: without a mark on every question, only the questions show (QA's Q2-13).
  const marks = draft.totalMarks == null ? '' : ` · ${plural(draft.totalMarks, 'mark')}`;

  return (
    <Card id={`draft-${draft.id}`} className="mst-rim mst-asm-card mst-lift" data-enter="">
      <div className="mst-asm-body" onClick={open} role="presentation">
        <div className="mst-asm-top">
          <h2 className="mst-asm-title">{draft.assessmentName}</h2>
          <StatusChip status="Draft" />
        </div>
        <div className="mst-asm-meta">
          {[draft.className, day(draft.savedAt || draft.readAt)].filter(Boolean).join(' · ') || 'Date unavailable'}
        </div>
        <div className="mst-asm-meta">
          {plural(draft.questions, 'question')}
          {marks}
        </div>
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
        <Button size="small" variant="outlined" onClick={open} aria-label={`Continue ${draft.assessmentName}`}>
          Continue
        </Button>
      </div>
      <ConfirmationModal
        open={asking}
        onClose={() => setAsking(false)}
        onConfirm={remove}
        busy={deleting}
        confirmLabel="Delete"
        title="Delete this draft?"
        description={`"${draft.assessmentName}" and its questions will be lost. You can't undo this.`}
      />
    </Card>
  );
}
