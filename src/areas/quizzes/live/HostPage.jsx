// The teacher's live quiz page at /quizzes/sessions/:sessionId/host (SOT-9; design.md §3.7): it loads the run, then
// shows the live room. A finished run opens its results instead.
// Area: quizzes

import { Alert, Box, Button, Paper, Skeleton } from '@mui/material';
import { Navigate, useParams } from 'react-router-dom';
import HostRoom from './HostRoom';
import { useRun } from './queries';
import { FINISHED } from './roomState';
import { LIVE } from './words';

export default function HostPage() {
  const { sessionId } = useParams();
  const run = useRun(sessionId);
  if (run.isError) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" onClick={() => run.refetch()}>
            {LIVE.tryAgain}
          </Button>
        }
      >
        {run.error?.message || LIVE.loadFailed}
      </Alert>
    );
  }
  if (!run.data) return <HostSkeleton />;
  if (FINISHED.includes(run.data.status)) {
    return <Navigate replace to={`/quizzes/${run.data.quiz_id}/results?run=${encodeURIComponent(run.data.id)}`} />;
  }
  return <HostRoom key={run.data.id} run={run.data} />;
}

// Loading: the lobby's shape, so nothing jumps when the room takes its place (Phase 1.54 design.md §3, lane D; #256).
// The sizes are the loaded cards' (Lobby and JoinCard), and so are the two container queries: from 900 px of page the
// Join card and the Start panel share a row, and a Join card under 440 px of its own width stacks its parts. A bar's
// width and height are its inline style, which a query can't override, so the QR block, which changes size, sets
// them in sx.
const WIDE = '@container (min-width: 900px)';
const NARROW = '@container (max-width: 439.98px)';
const card = { p: 3, borderRadius: '20px', minWidth: 0 };

function HostSkeleton() {
  return (
    <Box role="status" aria-label="Loading the quiz" sx={{ containerType: 'inline-size' }}>
      <Box sx={{ minHeight: { xs: 112, md: 76 }, mb: 3.5 }}>
        <Skeleton variant="text" width="40%" height={40} />
        <Skeleton variant="text" width={96} height={20} />
      </Box>
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: 'minmax(0, 1fr)',
          [WIDE]: { gridTemplateColumns: 'minmax(0, 3fr) minmax(320px, 2fr)' },
        }}
      >
        <JoinCardSkeleton />
        <Paper className="mst-rim" sx={{ ...card, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Skeleton variant="text" width="70%" height={32} />
          <Skeleton variant="text" width="55%" height={16} />
          <Skeleton variant="rounded" height={48} sx={{ borderRadius: '999px', mt: 'auto' }} />
        </Paper>
        <Paper className="mst-rim" sx={{ ...card, display: 'grid', gap: 2, [WIDE]: { gridColumn: '1 / -1' } }}>
          <Skeleton variant="text" width={180} height={24} />
        </Paper>
      </Box>
    </Box>
  );
}

// The Join card's own grid: the label, the address, the code with its Copy button and the foot beside the QR code, and
// under 440 px one column with the QR code between the code and the foot.
function JoinCardSkeleton() {
  return (
    <Paper
      className="mst-rim"
      sx={{ ...card, containerType: 'inline-size', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) auto',
          gridTemplateAreas: '"label qr" "address qr" "code qr" "foot qr"',
          columnGap: 3,
          alignItems: 'center',
          [NARROW]: {
            gridTemplateColumns: 'minmax(0, 1fr)',
            gridTemplateAreas: '"label" "address" "code" "qr" "foot"',
          },
        }}
      >
        <Skeleton variant="text" width={96} height={16} sx={{ gridArea: 'label' }} />
        <Skeleton variant="text" width="60%" height={24} sx={{ gridArea: 'address', mt: 0.25 }} />
        <Box sx={{ gridArea: 'code', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
          <Skeleton variant="rounded" width={164} height={48} sx={{ borderRadius: '10px' }} />
          <Skeleton variant="rounded" width={36} height={36} sx={{ borderRadius: '10px' }} />
        </Box>
        <Box sx={{ gridArea: 'qr', [NARROW]: { justifySelf: 'start', mt: 2 } }}>
          <Skeleton
            variant="rounded"
            sx={{ width: 128, height: 128, borderRadius: '12px', [NARROW]: { width: 112, height: 112 } }}
          />
        </Box>
        <Skeleton variant="text" width={150} height={28} sx={{ gridArea: 'foot', mt: 0.75, [NARROW]: { mt: 1.5 } }} />
      </Box>
    </Paper>
  );
}
