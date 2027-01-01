// Wizard step 4, "Review & start": the assessment's details before grading starts, a retry's note, and the progress
// while it starts. Moved out of the wizard page with no change in behaviour (Phase 1.59, SOT-4 step 4).
// Area: assessments

import { Alert, AlertTitle, Box, Button } from '@mui/material';
import { schemeMissing } from '../../../areas/assessments/wizardRules';

// `onQuestion`: goes back to Define, with that question open.
export default function Step4Review({ state, classes, retryDraft, retainedFiles, missingRetained, onQuestion }) {
  const missing = schemeMissing(state.config);
  const questions = (state.config?.sections || []).flatMap((section) => section.questions || []);
  const totalMarks = questions.reduce((sum, q) => sum + (Number(q.maxScore) || 0), 0);
  const manualCount = Object.values(state.manualStudentFiles).reduce((sum, list) => sum + list.length, 0);
  const fileCount = retainedFiles.length + (state.uploadMode === 'batch' ? state.answerSheetFiles.length : manualCount);
  const rows = [
    ['Assessment', state.assessmentName],
    [
      'Audience',
      state.audienceStudents
        ? `${state.audienceStudents.length} selected students`
        : classes.find((c) => c.id === state.classId)?.name || '—',
    ],
    ['Questions', `${questions.length} ${questions.length === 1 ? 'question' : 'questions'} · ${totalMarks} marks`],
    [
      'Answer sheets',
      `${fileCount} ${fileCount === 1 ? 'file' : 'files'}${state.uploadMode === 'manual' ? ', added per student' : ''}`,
    ],
  ];
  return (
    <Box>
      {retryDraft && (
        <Alert severity={missingRetained ? 'warning' : 'info'} sx={{ mb: 2 }}>
          This restarts the same assessment card. Previous attempt history is kept. Use Back to review or change
          questions and student files.
          {missingRetained &&
            ' Some saved student files are unavailable. Go Back to remove and replace them before starting.'}
        </Alert>
      )}
      {missing && (
        <Alert
          action={
            <Button onClick={() => onQuestion(missing.first)} variant="outlined">
              Go to the questions
            </Button>
          }
          severity="warning"
          // On a phone the words keep the line beside the icon, and the button goes under them (as on Define).
          sx={{
            flexWrap: 'wrap',
            mb: 2,
            '& .MuiAlert-message': { flex: '1 1 240px' },
            '& .MuiAlert-action': { alignItems: 'center', py: 1, mr: 0 },
          }}
        >
          <AlertTitle sx={{ fontWeight: 600 }}>{missing.title}</AlertTitle>
          Grading can start when every question has one.
        </Alert>
      )}
      <dl className="mst-summary">
        {rows.map(([k, v]) => (
          <div className="mst-summary-row" key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {state.status === 'submitting' ? (
        <div className="mst-ai-progress" role="status">
          <div className="mst-ai-bar" />
          <span>Uploading answer sheets and starting the grading…</span>
        </div>
      ) : null}
    </Box>
  );
}
