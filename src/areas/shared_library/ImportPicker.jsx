// The import window's first step (design §3.4): the files a teacher can import from, their own and the ones shared with
// them, newest first, as radio rows under a search. A Word or PowerPoint file shows dimmed with no radio and says so.
// Area: shared_library

import { useMemo, useState } from 'react';
import { Alert, Box, Button, Radio, Skeleton } from '@mui/material';
import SearchField from '../quizzes/library/SearchField';
import FileTile from './FileTile';
import { canImport, filterFiles, pickerFiles, pickerLine } from './fileRules';
import { PICK } from './importWords';
import { useFiles } from './queries';
import './library.css';

// A file that can be chosen: the whole row is the radio's label.
function ChoiceRow({ file, selected, onSelect }) {
  return (
    <label className="mst-lib-pick-row" data-selected={selected ? 'true' : undefined}>
      <Radio checked={selected} onChange={() => onSelect(file)} inputProps={{ 'data-mst': 'import-file' }} />
      <FileTile kind={file.kind} />
      <span className="mst-lib-pick-text">
        <span className="mst-lib-pick-name" title={file.name}>
          {file.name}
        </span>
        <span className="mst-lib-line">{pickerLine(file)}</span>
      </span>
    </label>
  );
}

// A Word or PowerPoint file: shown so the teacher can see it's there, with why it can't be chosen.
function OffRow({ file }) {
  return (
    <div className="mst-lib-pick-row" data-off="true" aria-disabled="true">
      <span aria-hidden="true" className="mst-lib-pick-gap" />
      <FileTile kind={file.kind} />
      <span className="mst-lib-pick-text">
        <span className="mst-lib-pick-name" title={file.name}>
          {file.name}
        </span>
        <span className="mst-lib-line">{PICK.notImportable(file.kind)}</span>
      </span>
    </div>
  );
}

// selected: the chosen file's id, or null; onSelect(file) is called with the file a teacher picks.
export default function ImportPicker({ selected, onSelect }) {
  const mine = useFiles('mine');
  const shared = useFiles('shared');
  const [text, setText] = useState('');
  const all = useMemo(() => pickerFiles(mine.data, shared.data), [mine.data, shared.data]);
  const search = text.trim();
  const rows = useMemo(() => filterFiles(all, search), [all, search]);
  const waiting = (mine.isPending || shared.isPending) && all.length === 0;
  const failed = mine.isError || shared.isError;
  const retry = () => {
    if (mine.isError) void mine.refetch();
    if (shared.isError) void shared.refetch();
  };

  return (
    <Box sx={{ display: 'grid', gap: 1.5, minWidth: 0 }}>
      {failed ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={retry}>
              {PICK.tryAgain}
            </Button>
          }
        >
          {PICK.loadFailed}
        </Alert>
      ) : null}
      {all.length ? (
        <Box sx={{ '& .MuiTextField-root': { width: '100%' } }}>
          <SearchField value={text} onChange={setText} label={PICK.search} />
        </Box>
      ) : null}
      {waiting ? (
        <Box sx={{ display: 'grid', gap: 1 }}>
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} variant="rounded" height={56} />
          ))}
        </Box>
      ) : null}
      {!waiting && !failed && all.length === 0 ? (
        <Box sx={{ display: 'grid', gap: 0.5, py: 3, textAlign: 'center' }}>
          <Box sx={{ fontSize: 15, fontWeight: 600 }}>{PICK.none}</Box>
          <Box sx={{ fontSize: 14, color: 'var(--mst-ink-2)' }}>{PICK.noneLine}</Box>
        </Box>
      ) : null}
      {all.length && rows.length === 0 ? (
        <Box sx={{ py: 2, fontSize: 15, textAlign: 'center' }}>{PICK.noMatch(search)}</Box>
      ) : null}
      {rows.length ? (
        <div className="mst-lib-pick" role="group" aria-label={PICK.list}>
          {rows.map((file) =>
            canImport(file) ? (
              <ChoiceRow key={file.id} file={file} selected={selected === file.id} onSelect={onSelect} />
            ) : (
              <OffRow key={file.id} file={file} />
            )
          )}
        </div>
      ) : null}
    </Box>
  );
}
