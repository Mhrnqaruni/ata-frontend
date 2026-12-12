// Notes on how the AI read the question paper and answer key, so the teacher can check unclear items.
// Area: assessments

import React from 'react';
import { Alert, Box, Typography } from '@mui/material';

const fields = {
  text: 'Question',
  answer: 'Answer',
  rubric: 'Marking scheme',
  maxScore: 'Marks',
  structure: 'Question structure',
};

function ReadingNote({ issue }) {
  const alternatives = [...new Set(issue.alternatives || [])].filter(Boolean);
  return (
    <Box sx={{ overflowWrap: 'anywhere' }}>
      <Typography variant="body2" fontWeight={600}>
        {fields[issue.field] || 'Source'} · {issue.document === 'questions' ? 'Question paper' : 'Answer key'}
        {issue.fileIndex ? ` · file ${issue.fileIndex}` : ''}
        {issue.page ? ` · page ${issue.page}` : ''}
      </Typography>
      <Typography variant="body2">{issue.note}</Typography>
      {alternatives.length > 0 && (
        <>
          <Typography variant="body2" sx={{ mt: 0.5 }}>
            Possible readings (not confirmed):
          </Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {alternatives.map((value, index) => (
              <li key={index}>
                <Typography variant="body2">{value}</Typography>
              </li>
            ))}
          </Box>
        </>
      )}
    </Box>
  );
}

// Only lines with a job (Phase 1.64, design §3.3): one line when a question is flagged (its number has the amber dot),
// the warning when the reading itself filled the model answers with no answer key (Phase 1.59, SOT-6: they may be a
// student's work on the paper), and each note that isn't about one question, as a warning of its own.
export function ExtractionSummary({ review, fromPaper = false }) {
  if (!review) return null;
  const issues = review.issues || [];
  const general = issues.filter((issue) => !issue.questionId);
  const flagged = issues.length > general.length;
  if (!flagged && !fromPaper && !general.length) return null;
  return (
    <Box sx={{ mb: 2 }}>
      {flagged && (
        <Alert severity="warning" sx={{ mb: 1 }}>
          Check the flagged questions below.
        </Alert>
      )}
      {fromPaper && (
        <Alert severity="warning" sx={{ mb: 1 }}>
          The model answers were read from this paper. If they&apos;re a student&apos;s answers, replace the paper above
          with a blank one.
        </Alert>
      )}
      {general.map((issue, index) => (
        <Alert key={index} severity="warning" sx={{ mb: 1 }}>
          <ReadingNote issue={issue} />
        </Alert>
      ))}
    </Box>
  );
}

export function QuestionReadingNotes({ issues }) {
  if (!issues.length) return null;
  return (
    <Alert severity="warning" sx={{ mb: 2 }}>
      <Typography variant="body2" fontWeight={600} sx={{ mb: 1 }}>
        Check source: {[...new Set(issues.map((issue) => fields[issue.field] || 'Source'))].join(', ')}
      </Typography>
      {issues.map((issue, index) => (
        <Box key={index} sx={{ mt: index ? 1.5 : 0 }}>
          <ReadingNote issue={issue} />
        </Box>
      ))}
      <Typography variant="body2" sx={{ mt: 1 }}>
        Check the original and edit the fields below. These notes describe the AI extraction.
      </Typography>
    </Alert>
  );
}
