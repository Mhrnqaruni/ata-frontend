// A Quick assessment that is being prepared, above the Assessments grid: its name, what is happening, about how long it
// still takes (Phase 1.73, W2, design 3.5), and Open.
// Area: assessments

import { Alert, Button } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { quickWords } from '../../components/assessments/quickStages';
import useWait from './progress/useWait';

/**
 * @param {object} props
 * @param {object} props.preparation - one of GET /api/quick-assessments; its `wait`, when the server sends one, says how
 *   long it takes
 * @param {number} [props.at] - when that answer came (ms)
 */
export default function QuickNotice({ preparation, at }) {
  const navigate = useNavigate();
  const { id, status, settings, wait } = preparation;
  const { left } = useWait(wait, at);
  const stopped = ['failed', 'interrupted', 'needs_input'].includes(status);
  return (
    <Alert
      action={<Button onClick={() => navigate(`/assessments/quick?id=${id}`)}>Open</Button>}
      severity={stopped ? 'warning' : 'info'}
      sx={{ mb: 2 }}
    >
      {settings.assessmentName} · {quickWords(preparation)}
      {left && `. ${left}.`}
    </Alert>
  );
}
