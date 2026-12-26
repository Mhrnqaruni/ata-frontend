// The files that were added, one row for each (follow-up, design C8): its picture, its name, how far it is or what's wrong
// with it, and a cross to take it out. Under a long one she says which pages we read.
// Area: family

import { useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import useMediaQuery from '@mui/material/useMediaQuery';
import CloseRounded from '@mui/icons-material/CloseRounded';
import DescriptionRounded from '@mui/icons-material/DescriptionRounded';
import ErrorRounded from '@mui/icons-material/ErrorRounded';
import InsertDriveFileRounded from '@mui/icons-material/InsertDriveFileRounded';
import PictureAsPdfRounded from '@mui/icons-material/PictureAsPdfRounded';
import SlideshowRounded from '@mui/icons-material/SlideshowRounded';
import { useAuth } from '../../../hooks/useAuth';
import { sessionGeneration } from '../../../services/queryCache';
import { familyApi, familyKeys } from '../familyApi';
import { Question } from '../ui/Choices';
import { lineOf, nameOf } from './addRules';
import { NONE, useUrls } from './files';
import { asks, tooLong } from './pageRules';
import './addFiles.css';

const ICONS = { pdf: PictureAsPdfRounded, word: DescriptionRounded, slides: SlideshowRounded };

/** The first page of a photo's row: the file itself, or a small picture of a saved one. */
function SmallPicture({ childId, row }) {
  const userId = useAuth().user?.id;
  const saved = useQuery({
    queryKey: [...familyKeys.material(sessionGeneration(), userId, childId, row.id), 'small'],
    queryFn: () => familyApi.materialFile(childId, row.id, 0, { small: true }),
    enabled: !row.file,
    staleTime: Infinity,
  });
  const picture = row.file ?? saved.data;
  const [url] = useUrls(useMemo(() => (picture ? [picture] : NONE), [picture]));
  return url ? <img src={url} alt="" /> : null;
}

function FileRow({ childId, rows, row, onTakeOut }) {
  const name = nameOf(rows, row);
  const { words, wrong, out, sending } = lineOf(rows, row);
  const Icon = ICONS[row.kind] ?? InsertDriveFileRounded;
  return (
    <div className="pa-file" data-fault={wrong ? '' : undefined}>
      <span className="pa-file-pic">
        {row.kind === 'photo' && !out ? <SmallPicture childId={childId} row={row} /> : <Icon aria-hidden />}
      </span>
      <span>
        <b dir="auto">{name}</b>
        <span className="pa-small" role={wrong ? 'alert' : undefined}>
          {wrong ? <ErrorRounded aria-hidden /> : null}
          {words}
        </span>
        {sending ? (
          <span className="pa-file-line">
            <i style={{ width: `${Math.round(row.sent * 100)}%` }} />
          </span>
        ) : null}
      </span>
      <button type="button" aria-label={`Take out ${name}`} onClick={onTakeOut} data-mst="take-file-out">
        <CloseRounded aria-hidden />
      </button>
    </div>
  );
}

/** "From … to …" of a long file: `onChoose({ from })` or `({ to })` keeps what's typed. */
function WhichPages({ row, wrong, inputRef, onChoose, onEnter }) {
  const device = useMediaQuery('(pointer: coarse)', { noSsr: true }) ? 'phone' : 'computer';
  const field = (end) => (
    <input
      ref={end === 'from' ? inputRef : undefined}
      className="pa-number"
      inputMode="numeric"
      autoComplete="off"
      maxLength={4}
      aria-invalid={wrong ? true : undefined}
      value={row[end]}
      onChange={(event) => onChoose({ [end]: event.target.value })}
      onKeyDown={(event) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        onEnter(event);
      }}
      data-mst={`pages-${end}`}
    />
  );
  return (
    <Question
      ask="Which pages?"
      small={`Use the page numbers that your ${device} shows when you open the file.`}
      wrong={wrong}
    >
      <div className="pa-from">
        <label>From {field('from')}</label>
        <label>to {field('to')}</label>
      </div>
    </Question>
  );
}

/**
 * `files` is the list (fileList.js) and `rows` what's in it. Once the page's button was pressed, `wrong` is true when the
 * pages are too many; then `inputRef` gets the field to begin with. `onEnter(event)`: Enter in a field.
 */
export default function FileRows({ childId, files, rows, wrong, inputRef, onChoose, onEnter }) {
  const list = useRef(null);
  const long = tooLong(rows);
  const asked = rows.filter((row) => asks(rows, row));
  const first = long?.id || asked[0]?.id;
  const together = long?.id === '' ? long.words : '';
  function takeOut(row) {
    list.current.focus({ preventScroll: true }); // its button goes with the row
    files.takeOut(row.id);
  }
  return (
    <>
      {together && wrong ? (
        <span className="pa-wrong" role="alert">
          <ErrorRounded aria-hidden />
          <span>{together}</span>
        </span>
      ) : null}
      {together && !wrong ? (
        <span className="pa-small" role="status">
          {together}
        </span>
      ) : null}
      <ul ref={list} className="pa-files" tabIndex={-1}>
        {rows.map((row) => (
          <li key={row.id}>
            <FileRow childId={childId} rows={rows} row={row} onTakeOut={() => takeOut(row)} />
            {asked.includes(row) ? (
              <WhichPages
                row={row}
                wrong={wrong && long?.id === row.id ? long.words : ''}
                inputRef={row.id === first ? inputRef : undefined}
                onChoose={(part) => {
                  files.choose(row.id, part);
                  onChoose();
                }}
                onEnter={onEnter}
              />
            ) : null}
          </li>
        ))}
      </ul>
    </>
  );
}
