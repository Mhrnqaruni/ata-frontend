// The note at the top of the wizard when it opens with a kept set-up (Phase 1.59, SOT-5): it names the assessment,
// says to add the answer sheets again if the teacher had reached that step, and offers Start again.
// Area: assessments

import { Alert, Box, Button } from '@mui/material';

/** `kept`: the set-up useWizardDraft brought back, or null. `onStartAgain` empties the wizard. */
export default function KeptSetupAlert({ kept, onStartAgain }) {
  if (!kept) return null;
  const name = String(kept.assessmentName || '').trim();
  return (
    <Alert severity="info" sx={{ mb: 2, overflowWrap: 'anywhere' }}>
      {name ? `We kept “${name}” as you left it.` : 'We kept your assessment as you left it.'}
      {kept.step >= 2 ? ' Add the answer sheets again.' : ''}
      <Box>
        <Button size="small" onClick={onStartAgain} sx={{ ml: -1, mt: 0.5 }}>
          Start again
        </Button>
      </Box>
    </Alert>
  );
}
