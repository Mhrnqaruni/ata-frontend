// The waiting dot (Phase 1.47 design.md §3.5; Phase 1.68 design.md §6): a 12 px accent dot that pulses slowly while a
// mark is still to come. Reduced motion keeps it still. The closed question and the score line both use it.
// Area: quizzes

import { Box } from '@mui/material';
import { keyframes } from '@mui/material/styles';

const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
`;

export default function WaitingDot() {
  return (
    <Box
      aria-hidden="true"
      sx={{
        width: 12,
        height: 12,
        flex: 'none',
        borderRadius: '50%',
        bgcolor: 'var(--mst-accent)',
        animation: `${pulse} 1.2s ease-in-out infinite`,
        '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
      }}
    />
  );
}
