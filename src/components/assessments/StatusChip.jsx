// A status chip for assessments and students; work in progress shows a pulsing dot.
// Area: assessments

import React from 'react';
import { Box, Chip } from '@mui/material';
import RateReviewOutlined from '@mui/icons-material/RateReviewOutlined';
import CheckCircleOutlineOutlined from '@mui/icons-material/CheckCircleOutlineOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import AutoAwesomeRounded from '@mui/icons-material/AutoAwesomeRounded';
import HowToRegOutlined from '@mui/icons-material/HowToRegOutlined';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';

const dot = <span aria-hidden="true" className="mst-dot mst-chip-dot" data-pulse="true" />;

const statusConfig = {
  // Job statuses
  Processing: { label: 'Processing', color: 'primary', icon: dot, busy: true },
  Summarizing: { label: 'Summarising', color: 'primary', icon: dot, busy: true },
  'Pending Review': { label: 'Pending review', color: 'warning', icon: <RateReviewOutlined /> },
  Completed: { label: 'Completed', color: 'success', icon: <CheckCircleOutlineOutlined /> },
  Failed: { label: 'Failed', color: 'error', icon: <ErrorOutlineOutlined /> },
  Queued: { label: 'Queued', color: 'default', icon: dot },
  // Student statuses (results table)
  AI_GRADED: { label: 'AI graded', color: 'primary', icon: <AutoAwesomeRounded className="mst-ai-glyph" /> },
  PENDING_REVIEW: { label: 'Pending review', color: 'warning', icon: <RateReviewOutlined /> },
  TEACHER_GRADED: { label: 'Teacher graded', color: 'success', icon: <HowToRegOutlined /> },
  INCOMPLETE: { label: 'Incomplete', color: 'warning', icon: <ErrorOutlineOutlined /> },
  ABSENT: { label: 'Absent', color: 'default' },
  // A listed student whom an unmatched sheet may be: no sheet matched, which isn't absence.
  UNMATCHED: { label: 'Not matched', color: 'warning', icon: <WarningAmberRounded /> },
};

const StatusChip = ({ status }) => {
  const config = statusConfig[status] || { label: status, color: 'default', icon: null };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1 }}>
      <Chip
        className="mst-status"
        color={config.color}
        icon={config.icon || undefined}
        label={config.label}
        size="small"
      />
    </Box>
  );
};

export default StatusChip;
