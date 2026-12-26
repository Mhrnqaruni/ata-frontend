// "Add photos or files", beside it "Books" or "Topics" (follow-up, design C8, C12): on a phone three ways, on a computer
// the files' window at once; files can be dropped on the page. What was added stands in FileRows.jsx.
// Area: family

import { useEffect, useRef, useState } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import FormatListBulletedRounded from '@mui/icons-material/FormatListBulletedRounded';
import LibraryBooksRounded from '@mui/icons-material/LibraryBooksRounded';
import PhotoCameraRounded from '@mui/icons-material/PhotoCameraRounded';
import PhotoLibraryRounded from '@mui/icons-material/PhotoLibraryRounded';
import UploadFileRounded from '@mui/icons-material/UploadFileRounded';
import { Link } from 'react-router-dom';
import { ANY_FILE, PHOTOS } from './addRules';
import { useChooser } from './PhotoInput';
import './addFiles.css';

/** Whether files are being dragged over the page; dropped anywhere on it, they go to `onFiles`. */
function useDrop(onFiles) {
  const [over, setOver] = useState(false);
  const newest = useRef(onFiles);
  useEffect(() => {
    newest.current = onFiles;
  });
  useEffect(() => {
    const drag = (event) => {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault(); // else the browser opens the file and leaves the app
      setOver(event.type === 'dragover');
      if (event.type === 'drop') newest.current([...event.dataTransfer.files]);
    };
    const leave = (event) => event.relatedTarget ?? setOver(false); // out of the window
    window.addEventListener('dragover', drag);
    window.addEventListener('drop', drag);
    window.addEventListener('dragleave', leave);
    return () => {
      window.removeEventListener('dragover', drag);
      window.removeEventListener('drop', drag);
      window.removeEventListener('dragleave', leave);
    };
  }, []);
  return over;
}

/** The way to the child's lists, where her year has them: `word` is "Books" or "Topics". */
function Shelf({ word, to, state }) {
  const Icon = word === 'Books' ? LibraryBooksRounded : FormatListBulletedRounded;
  return (
    <Link to={to} state={state} data-mst="open-books">
      <Icon aria-hidden />
      {word}
    </Link>
  );
}

/**
 * The button that adds files, or on a phone the three ways it opens. `more`: there are some already. `shelf`: { word, to,
 * state } of the way to "Books" or "Topics", which then stands beside it. `openNow`: she came back from there for a photo.
 */
export default function AddFiles({ more, shelf = null, openNow = false, onAdd }) {
  const touch = useMediaQuery('(pointer: coarse)', { noSsr: true });
  const [open, setOpen] = useState(openNow && touch);
  const asked = useRef(openNow);
  const first = useRef(null);
  const add = (picked) => {
    setOpen(false);
    onAdd(picked);
  };
  const camera = useChooser(add, { kinds: PHOTOS, camera: true });
  const photos = useChooser(add, { kinds: PHOTOS });
  const any = useChooser(add, { kinds: ANY_FILE });
  const over = useDrop(add);
  useEffect(() => {
    if (!open) return;
    first.current?.focus({ preventScroll: true }); // the button that was pressed has gone
    if (asked.current) first.current?.scrollIntoView({ block: 'center' }); // she came from "Books" for it
    asked.current = false;
  }, [open]);
  const ways = [
    ['camera', PhotoCameraRounded, 'Take photos', 'Of a worksheet or a book', camera.open],
    ['photos', PhotoLibraryRounded, 'Choose photos', 'That are already on this phone', photos.open],
    ['files', UploadFileRounded, 'Choose files', 'PDF, Word or PowerPoint, up to 10', any.open],
  ];
  return (
    <>
      {open ? (
        <ul className="pa-ways">
          {ways.map(([key, Icon, words, small, press], n) => (
            <li key={key}>
              <button ref={n ? undefined : first} type="button" onClick={press} data-mst={`add-${key}`}>
                <Icon aria-hidden />
                <span>
                  <b>{words}</b>
                  <span className="pa-small">{small}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {!open || shelf ? (
        <div className="pa-adds" data-two={shelf && !open ? '' : undefined} data-over={over ? '' : undefined}>
          {open ? null : (
            <button type="button" onClick={touch ? () => setOpen(true) : any.open} data-mst="add-files">
              <PhotoCameraRounded aria-hidden />
              {shelf ? 'Photos or files' : more ? 'Add more' : 'Add photos or files'}
            </button>
          )}
          {shelf ? <Shelf {...shelf} /> : null}
        </div>
      ) : null}
      {camera.input}
      {photos.input}
      {any.input}
    </>
  );
}
