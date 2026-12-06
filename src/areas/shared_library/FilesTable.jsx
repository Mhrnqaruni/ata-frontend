// The Library's file table (design §3.3): rows with a type tile, name and small line, who has it (or who shared it), when it was added,
// Download and ⋯ where there is a menu. A click on a row opens the file. Wide, narrow and phone layouts, as the quiz list has.
// Area: shared_library

import {
  Alert,
  Box,
  Button,
  IconButton,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded';
import LockOutlined from '@mui/icons-material/LockOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import { formatDay } from '../../utils/dates';
import { Message, headSx, hiddenText } from '../quizzes/library/QuizTable';
import FileTile from './FileTile';
import { TABS, menuItems, ownerText, secondLine, sharedWithNames, whoCanSeeText } from './fileRules';
import { LIBRARY } from './words';
import './library.css';

// Each layout's columns, in order; widths are px and Name takes the rest. The buttons' column has no head of its own, and
// a phone's row is one cell with its buttons at the end.
function columnsFor(layout, tab) {
  const name = { key: 'name', label: LIBRARY.nameHead };
  if (layout === 'phone') return [name];
  const who =
    tab === TABS.mine
      ? { key: 'with', label: LIBRARY.whoCanSee, width: layout === 'wide' ? 220 : 180 }
      : { key: 'by', label: LIBRARY.sharedBy, width: layout === 'wide' ? 220 : 180 };
  const actions = { key: 'actions', label: LIBRARY.actions, width: 112, hidden: true };
  return layout === 'wide'
    ? [name, who, { key: 'added', label: LIBRARY.added, width: 128 }, actions]
    : [name, who, actions];
}

const tableSx = (layout) => ({
  tableLayout: 'fixed',
  '& thead th': headSx(layout),
  '& tbody td': {
    px: 1.5,
    py: layout === 'phone' ? 1 : 0,
    height: layout === 'phone' ? 'auto' : 60,
    borderColor: 'var(--mst-edge)',
  },
  '& thead': layout === 'phone' ? { ...hiddenText, '& th': { p: 0 } } : null,
});

// Download, and ⋯ when the row has a menu. The row's own click opens the file, so neither button passes its click on.
function RowButtons({ file, hasMenu, onDownload, onMenu }) {
  return (
    <Box
      onClick={(event) => event.stopPropagation()}
      sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 0.5, flex: 'none' }}
    >
      <Tooltip title={LIBRARY.download}>
        <IconButton
          aria-label={LIBRARY.downloadFile(file.name)}
          data-mst="library-download"
          onClick={() => onDownload(file)}
        >
          <FileDownloadOutlined />
        </IconButton>
      </Tooltip>
      {hasMenu ? (
        <IconButton
          aria-label={LIBRARY.moreFor(file.name)}
          aria-haspopup="menu"
          data-mst="library-more"
          onClick={(event) => onMenu(file, event.currentTarget)}
        >
          <MoreHorizRounded />
        </IconButton>
      ) : null}
    </Box>
  );
}

// The file's type tile, its name (a button, so the keyboard reaches it) and the small line under it.
function NameCell({ file, line }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0, flex: 1 }}>
      <FileTile kind={file.kind} />
      <Box sx={{ minWidth: 0 }}>
        <Tooltip title={file.name} placement="bottom-start">
          <button type="button" className="mst-lib-name" data-mst="library-open">
            {file.name}
          </button>
        </Tooltip>
        <div className="mst-lib-line">{line}</div>
      </Box>
    </Box>
  );
}

// rows: the files to show; layout: wide, narrow or phone; tab: TABS.mine or TABS.shared; now: the date for "Today";
// isAdmin: the teacher administers the organisation; state: { loading, error, onRetry, empty }; onOpen(file),
// onDownload(file) and onMenu(file, button) for the row and its buttons.
export default function FilesTable({ rows, layout, tab, now, isAdmin, state, onOpen, onDownload, onMenu }) {
  const columns = columnsFor(layout, tab);
  const cells = {
    // every row has a value: a lock and "Only you", or people and who (the tooltip lists the names)
    with: (file) => {
      const Icon = file.share.kind === 'none' ? LockOutlined : PeopleAltOutlined;
      return (
        <Tooltip title={sharedWithNames(file)} describeChild>
          <span className="mst-lib-with">
            <Icon aria-hidden="true" />
            <span>{whoCanSeeText(file)}</span>
          </span>
        </Tooltip>
      );
    },
    by: (file) => (
      <Box
        component="span"
        sx={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
      >
        {ownerText(file)}
      </Box>
    ),
    added: (file) => formatDay(file.createdAt, { now }),
  };
  const bodyRow = (file) => {
    const hasMenu = menuItems(file, isAdmin).length > 0;
    const buttons = <RowButtons file={file} hasMenu={hasMenu} onDownload={onDownload} onMenu={onMenu} />;
    return (
      <TableRow key={file.id} hover={false} className="mst-lib-row" data-file={file.id} onClick={() => onOpen(file)}>
        {columns.map((column) => (
          <TableCell key={column.key}>
            {column.key === 'name' ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                <NameCell file={file} line={secondLine(file, { layout, tab, now })} />
                {layout === 'phone' ? buttons : null}
              </Box>
            ) : column.key === 'actions' ? (
              buttons
            ) : (
              cells[column.key](file)
            )}
          </TableCell>
        ))}
      </TableRow>
    );
  };

  let body;
  if (state.loading) {
    body = Array.from({ length: 3 }, (_, index) => (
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
          {LIBRARY.loadFailed}
        </Alert>
      </Message>
    );
  } else if (!rows.length) {
    body = <Message columns={columns}>{state.empty}</Message>;
  } else {
    body = rows.map(bodyRow);
  }

  return (
    <Box
      sx={{ bgcolor: 'var(--mst-solid)', border: '1px solid var(--mst-edge)', borderRadius: '20px', overflow: 'clip' }}
    >
      <Table aria-label={tab === TABS.mine ? LIBRARY.tableMine : LIBRARY.tableShared} sx={tableSx(layout)}>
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
          {LIBRARY.loadFailed}
        </Typography>
      ) : null}
    </Box>
  );
}
