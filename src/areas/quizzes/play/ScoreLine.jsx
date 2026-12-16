// The pupil's score line while marks are still to come (Phase 1.68 design.md §3.1, §3.3, §6): the waiting dot, the plain
// lines, and the score, which fades in. One status region, so a screen reader says the score when it comes.
// Area: quizzes

import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { keyframes } from '@mui/material/styles';
import { stageWords } from './marking';
import WaitingDot from './WaitingDot';

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const row = { fontSize: 17, lineHeight: '24px', color: 'var(--mst-ink-2)', textWrap: 'balance' };

// stage: from markingStage; children: the marked line (the score), shown when nothing waits and there is one;
// answersShown: whether See my answers is there, for the late line.
export default function ScoreLine({ stage, answersShown = true, children = null }) {
  // The score fades in only after the pupil saw a waiting row; a score that was there at once just shows.
  const [waited, setWaited] = useState(false);
  const waiting = stage !== 'marked';
  if (waiting && !waited) setWaited(true);
  if (!waiting && !children) return null;
  return (
    <Box role="status" data-mst="pupil-score-line" data-stage={stage}>
      {waiting ? (
        <Waiting stage={stage} answersShown={answersShown} />
      ) : (
        <Box
          sx={{
            display: 'grid',
            gap: 1,
            animation: waited ? `${fadeIn} 200ms var(--mst-ease) both` : 'none',
            '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
          }}
        >
          {children}
        </Box>
      )}
    </Box>
  );
}

// One centred row, 17/24 in ink-2: the dot, an 8 px gap and the words while the AI marks; the words alone after that.
function Waiting({ stage, answersShown }) {
  const words = stageWords(stage, { answersShown });
  if (stage !== 'checking') return <Typography sx={row}>{words}</Typography>;
  return (
    <Box sx={{ ...row, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
      <WaitingDot />
      {words}
    </Box>
  );
}
