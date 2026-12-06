// The Shared with me table (Phase 1.51 design §3.7): each colleague's shared quiz with its question count, who shared it,
// when it was edited, and Make a copy (and Share…, for an admin). Below 1040 px Edited moves under the title.
// Area: quizzes

import {
  Alert,
  Box,
  Button,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import { formatDay } from '../../../utils/dates';
import { SHARE } from '../../organizations/share/shareWords';
import { Message, headSx, hiddenText } from './QuizTable';
import { sharedByText, sharedMeta } from './sharing';
import { SHARING } from './sharingWords';
import { LIBRARY } from './words';

const ellipsis = { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
const line2 = { ...ellipsis, fontSize: 12, lineHeight: '16px', color: 'var(--mst-ink-2)' };

// Each layout's columns, in order; widths are px and Quiz takes the rest. The buttons' column has no head of its own, and
// a phone's row is one card with the buttons under its lines.
function columnsFor(layout, isAdmin) {
  const quiz = { key: 'quiz', label: SHARING.quiz };
  if (layout === 'phone') return [quiz];
  const actions = { key: 'actions', label: SHARING.actions, width: isAdmin ? 264 : 168, hidden: true };
  const by = { key: 'by', label: SHARING.sharedBy, width: layout === 'wide' ? 200 : 168 };
  if (layout === 'wide') return [quiz, by, { key: 'edited', label: SHARING.edited, width: 128 }, actions];
  return [quiz, by, actions];
}

const tableSx = (layout) => ({
  tableLayout: 'fixed',
  '& thead th': headSx(layout),
  '& tbody td': {
    px: 1.5,
    py: layout === 'phone' ? 1.5 : 0,
    height: layout === 'phone' ? 'auto' : 60,
    borderColor: 'var(--mst-edge)',
  },
  '& thead': layout === 'phone' ? { ...hiddenText, '& th': { p: 0 } } : null,
});

// rows: the shared quizzes as sharing.js's readShared gives them; layout: wide, narrow or phone; now: the date for "Edited
// yesterday"; isAdmin: the teacher administers the organisation, so each row also has Share…; state: { loading,
// error, onRetry, empty } (empty: what shows with no rows); onCopy(row) and onShare(row) for the buttons.
export default function SharedTable({ rows, layout, now, isAdmin, state, onCopy, onShare }) {
  const columns = columnsFor(layout, isAdmin);
  const buttons = (row) => (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: layout === 'phone' ? 'flex-start' : 'flex-end',
        flexWrap: 'wrap',
        gap: 1,
      }}
    >
      {isAdmin ? (
        <Button
          size="small"
          variant="text"
          data-mst="shared-share"
          aria-label={`${SHARE.menu} ${row.title}`}
          onClick={() => onShare(row)}
          sx={{ whiteSpace: 'nowrap' }}
        >
          {SHARE.menu}
        </Button>
      ) : null}
      <Button
        size="small"
        variant="outlined"
        data-mst="shared-copy"
        aria-label={`${LIBRARY.makeCopy}: ${row.title}`}
        onClick={() => onCopy(row)}
        sx={{ whiteSpace: 'nowrap' }}
      >
        {LIBRARY.makeCopy}
      </Button>
    </Box>
  );
  const cells = {
    quiz: (row) => (
      <>
        <Tooltip title={row.title} placement="bottom-start">
          <Box sx={{ ...ellipsis, fontWeight: 600 }}>{row.title}</Box>
        </Tooltip>
        <Box sx={line2}>{sharedMeta(row, layout, now)}</Box>
        {layout === 'phone' ? <Box sx={{ mt: 1 }}>{buttons(row)}</Box> : null}
      </>
    ),
    by: (row) => (
      <Box component="span" sx={{ ...ellipsis, display: 'block' }}>
        {sharedByText(row)}
      </Box>
    ),
    edited: (row) => formatDay(row.updatedAt, { now }),
    actions: buttons,
  };

  let body;
  if (state.loading) {
    body = Array.from({ length: 5 }, (_, index) => (
      <TableRow key={index} hover={false}>
        {columns.map((column) => (
          <TableCell key={column.key}>
            <Skeleton height={20} />
          </TableCell>
        ))}
      </TableRow>
    ));
  } else if (state.error && !rows.length) {
    body = (
      <Message columns={columns}>
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={state.onRetry}>
              {LIBRARY.tryAgain}
            </Button>
          }
        >
          {SHARING.loadFailed}
        </Alert>
      </Message>
    );
  } else if (!rows.length) {
    body = <Message columns={columns}>{state.empty}</Message>;
  } else {
    body = rows.map((row) => (
      <TableRow key={row.id} data-quiz={row.id}>
        {columns.map((column) => (
          <TableCell key={column.key}>{cells[column.key](row)}</TableCell>
        ))}
      </TableRow>
    ));
  }

  return (
    <Box
      sx={{
        bgcolor: 'var(--mst-solid)',
        border: '1px solid var(--mst-edge)',
        borderRadius: '20px',
        overflow: 'clip', // rounds the corners without becoming a scroller, so the heads can stick
      }}
    >
      <Table aria-label={SHARING.table} sx={tableSx(layout)}>
        <TableHead>
          <TableRow>
            {columns.map((column) => (
              <TableCell key={column.key} sx={{ width: column.width }}>
                {column.hidden ? (
                  <Box component="span" sx={hiddenText}>
                    {column.label}
                  </Box>
                ) : (
                  column.label
                )}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>{body}</TableBody>
      </Table>
      {state.error && rows.length ? (
        <Typography role="status" sx={{ px: 2, py: 1, fontSize: 12, color: 'var(--mst-warn-ink)' }}>
          {SHARING.loadFailed}
        </Typography>
      ) : null}
    </Box>
  );
}
