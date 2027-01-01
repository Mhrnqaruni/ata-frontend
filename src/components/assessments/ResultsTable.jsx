// The student results table of an assessment: status and grade per student, a Review button, each student's Download
// menu (Phase 1.49), and "Match to a student…" on a paper that matched nobody (Phase 1.73).
// Area: assessments

import useTableSort from '../../hooks/useTableSort';
import { Link } from 'react-router-dom';
import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useTheme,
  TableSortLabel,
  Link as MuiLink,
} from '@mui/material';
import ReportDownloadMenu from '../../areas/assessments/ReportDownloadMenu';
import MatchButton from '../../areas/assessments/matching/MatchButton';
import { WORDS as MATCHING } from '../../areas/assessments/matching/words';
import EmptyState from '../common/EmptyState';
import { GreyLine, TextLine } from '../common/frame/Frame';
import { initialsOf } from '../classes/StudentTable';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import DownloadRounded from '@mui/icons-material/DownloadRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { useNavigate, useParams } from 'react-router-dom';
import { RowFeedback } from '../../areas/assessments/progress/FeedbackLines';
import { rowLines } from '../../areas/assessments/progress/feedbackRules';
import { useFeedback } from '../../areas/assessments/progress/useFeedback';
import StatusChip from './StatusChip';
import '../common/responsive-table.css';

// A row while the results are on their way (Phase 1.73): grey lines where its words come. It's exactly as high as it will be:
// the circle holds a blank in place of the initials, and the buttons are there, unseen. On a phone the grade is at the right.
const UNSEEN = { visibility: 'hidden' };
const waitingRow = (_, place) => (
  <TableRow className="mst-result-record" hover={false} key={place}>
    <TableCell component="th" data-label="Student" scope="row">
      <span className="mst-person">
        <span aria-hidden="true" className="mst-avatar">
          {'\u00a0'}
        </span>
        <TextLine width={140} />
      </span>
    </TableCell>
    <TableCell data-label="Status">
      <GreyLine height={24} width={96} />
    </TableCell>
    <TableCell data-label="Grade">
      <Box sx={{ width: 88, '@media (max-width: 640px)': { ml: 'auto' } }}>
        <TextLine width={88} />
      </Box>
    </TableCell>
    <TableCell align="right" className="mst-row-actions" data-label="Actions">
      <Button size="small" sx={UNSEEN} variant="outlined">
        Review
      </Button>
      <span>
        <IconButton sx={UNSEEN}>
          <DownloadRounded fontSize="small" />
        </IconButton>
      </span>
    </TableCell>
  </TableRow>
);

/** `rows`: the results, or undefined while they're on their way. Then the table stands there already, with grey lines. */
const ResultsTable = ({ rows, assessmentOnly = false, toUnmatched }) => {
  const navigate = useNavigate();
  const { job_id } = useParams();
  const theme = useTheme();
  const [showIds, setShowIds] = useState(false);
  const { data: feedback } = useFeedback(job_id, (all) => rowLines(all, rows || [])); // drawn again when a word changes
  const prepared = (rows || []).map((row) => ({
    ...row,
    gradeSort:
      ['AI_GRADED', 'TEACHER_GRADED'].includes(row.status) && row.totalScore != null && row.maxTotalScore > 0
        ? (row.totalScore / row.maxTotalScore) * 100
        : null,
    statusSort: { PENDING_REVIEW: 0, TEACHER_GRADED: 1, AI_GRADED: 2, ABSENT: 3 }[row.status] ?? null,
  }));
  const { sortedData, requestSort, sortColumn, sortDirection } = useTableSort(
    prepared,
    { studentName: { type: 'string' }, statusSort: { type: 'number' }, gradeSort: { type: 'number' } },
    'studentName'
  );
  const heading = (key, label) => (
    <TableCell sortDirection={sortColumn === key ? sortDirection : false}>
      <TableSortLabel
        active={sortColumn === key}
        direction={sortColumn === key ? sortDirection : 'asc'}
        onClick={() => requestSort(key)}
      >
        {label}
      </TableSortLabel>
    </TableCell>
  );

  const handleReview = (entityId) => {
    navigate(`/assessments/${job_id}/review/${entityId}`);
  };

  if (rows?.length === 0) {
    return (
      <EmptyState icon={<AssignmentOutlined />} title="No results yet">
        Student results appear here as soon as grading finishes.
      </EmptyState>
    );
  }

  const rosteredStudents = sortedData.filter((s) => !s.isOutsider);
  const outsiderStudents = sortedData.filter((s) => s.isOutsider);
  // Listed students an unmatched sheet may be: its name is theirs, its number isn't.
  const suggested = new Set(outsiderStudents.map((s) => s.suggestedStudentId).filter(Boolean));

  const renderStudentRow = (s) => {
    let grade;
    if (s.status === 'PENDING_REVIEW') {
      grade = <span className="mst-cell-muted">Pending</span>;
    } else if (s.status === 'ABSENT') {
      grade = <span className="mst-cell-muted">—</span>;
    } else if (s.totalScore != null && s.maxTotalScore != null && s.maxTotalScore > 0) {
      const pct = (s.totalScore / s.maxTotalScore) * 100;
      grade = (
        <span className="mst-grade mst-grade-fraction" data-band={pct >= 85 ? 'high' : pct < 70 ? 'low' : 'mid'}>
          <span className="mst-grade-value">
            {s.totalScore.toFixed(1)} / {s.maxTotalScore.toFixed(1)}
          </span>
          <span aria-hidden="true" className="mst-grade-bar">
            <span style={{ transform: `scaleX(${Math.max(0, Math.min(100, pct)) / 100})` }} />
          </span>
        </span>
      );
    } else if (s.totalScore != null) {
      grade = s.totalScore.toFixed(1);
    } else {
      grade = <span className="mst-cell-muted">—</span>;
    }
    const canReview = s.status !== 'ABSENT';
    const canDownload = s.totalScore != null && ['AI_GRADED', 'TEACHER_GRADED'].includes(s.status);
    // An Absent row that an unmatched sheet may be: "Not matched", and the pointer.
    const unmatched = s.status === 'ABSENT' && suggested.has(s.entityId);
    return (
      <TableRow key={s.entityId} className="mst-result-record">
        <TableCell component="th" scope="row" data-label="Student">
          <span className="mst-person">
            <span aria-hidden="true" className="mst-avatar">
              {initialsOf(s.studentName)}
            </span>
            {s.isOutsider ? (
              <span style={{ display: 'grid', minWidth: 0 }}>
                <span className="mst-person-name" style={{ cursor: 'default', textDecoration: 'none' }}>
                  {s.studentName}
                </span>
                {s.matchNote && !assessmentOnly && (
                  <span className="mst-match-note" title={s.matchNote}>
                    {s.matchNote}
                  </span>
                )}
                <MatchButton jobId={job_id} paper={s} />
              </span>
            ) : (
              <span style={{ display: 'grid', minWidth: 0 }}>
                <Link className="mst-person-name" to={`/students/${encodeURIComponent(s.entityId)}`}>
                  {s.studentName}
                </Link>
                {s.matchedFrom && <span className="mst-match-note">{MATCHING.onThePaper(s.matchedFrom)}</span>}
              </span>
            )}
          </span>
        </TableCell>
        {showIds && (
          <TableCell className="mst-cell-muted" data-label="Student ID">
            {s.isOutsider ? '—' : s.studentId}
          </TableCell>
        )}
        <TableCell data-label="Status">
          <StatusChip status={unmatched ? 'UNMATCHED' : s.status} />
          <RowFeedback line={feedback?.[s.entityId]} />
        </TableCell>
        <TableCell data-label="Grade">{grade}</TableCell>
        <TableCell align="right" className="mst-row-actions mst-row-actions-on" data-label="Actions">
          {s.status === 'ABSENT' ? (
            unmatched ? (
              <MuiLink href="#not-matched" onClick={toUnmatched}>
                See unmatched sheet
              </MuiLink>
            ) : (
              <span className="mst-cell-muted">No submission</span>
            )
          ) : (
            <>
              <Button
                size="small"
                variant="outlined"
                onClick={() => handleReview(s.entityId)}
                disabled={!canReview}
                sx={{ mr: 0.5 }}
              >
                Review
              </Button>
              <ReportDownloadMenu
                compact
                disabled={!canDownload}
                entityId={s.entityId}
                jobId={job_id}
                label={`Download for ${s.studentName}`}
                name={s.studentName}
                title={canDownload ? 'Download' : 'No report yet'}
              />
            </>
          )}
        </TableCell>
      </TableRow>
    );
  };

  return (
    <Card className="mst-rim mst-assessment-students">
      <Button aria-pressed={showIds} disabled={!rows} onClick={() => setShowIds((v) => !v)} size="small">
        {showIds ? 'Hide' : 'Show'} student IDs
      </Button>
      {sortColumn === 'gradeSort' && (
        <Typography variant="caption" sx={{ px: 2 }}>
          Sorted by percentage; ungraded results last.
        </Typography>
      )}
      <TableContainer>
        <Table
          className="mst-responsive-table mst-sortable-table mst-result-records mst-table"
          aria-busy={!rows}
          aria-label="Student results"
        >
          <TableHead>
            <TableRow>
              {heading('studentName', 'Student')}
              {showIds && <TableCell>Student ID</TableCell>}
              {heading('statusSort', 'Status')}
              {heading('gradeSort', 'Grade')}
              <TableCell align="right" sx={{ width: 168 }}>
                Actions
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {!rows && Array.from({ length: 6 }, waitingRow)}
            {rosteredStudents.map(renderStudentRow)}

            {outsiderStudents.length > 0 && (
              <TableRow
                className="mst-result-group"
                id={assessmentOnly ? undefined : 'not-matched'}
                style={{ scrollMarginTop: 104 }}
              >
                <TableCell colSpan={showIds ? 5 : 4} className="mst-table-group">
                  {!assessmentOnly && (
                    <WarningAmberRounded
                      aria-hidden="true"
                      color="warning"
                      sx={{ fontSize: 16, verticalAlign: '-3px', mr: 0.5 }}
                    />
                  )}
                  <Typography component="span" variant="overline">
                    {assessmentOnly ? 'Students in this assessment' : 'Not matched to the student list'}
                  </Typography>
                </TableCell>
              </TableRow>
            )}

            {outsiderStudents.map(renderStudentRow)}
          </TableBody>
        </Table>
      </TableContainer>
    </Card>
  );
};

export default ResultsTable;
