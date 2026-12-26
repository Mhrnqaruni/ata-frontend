// One page of the photo, as big as the phone allows, before it's sent (design B3): "Take it again", and "Remove this
// page" when there are more. "‹ Back" and the phone's own Back close it.
// Area: family

import { Suspense, lazy } from 'react';
import { Dialog } from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import { Button, Message, Shape } from '../ui/parts';
import { isPdf } from './files';
import { fileWord, takeAgain } from './fileWords';
import { Picture } from './Pages';
import './photo.css';

/** In the pages' place when what draws them doesn't load. No reload here: what she just took would be gone. */
const NotShown = ({ file }) => (
  <>
    <Picture file={file} />
    <Message kind="say">We can’t show this just now. Everything is safe.</Message>
  </>
);
const PdfPages = lazy(() => import('./PdfPages').catch(() => ({ default: NotShown })));

export default function BigView({ file, url, number, total, onBack, onAgain, onRemove }) {
  const name = `Page ${number} of your ${fileWord([file])}`;
  return (
    <Dialog open fullScreen onClose={onBack} PaperProps={{ 'aria-label': name }}>
      <div className="pa ph-big">
        <header className="pa-top">
          <button type="button" className="pa-back" onClick={onBack} data-mst="back">
            <ArrowBackRounded aria-hidden />
            Back
          </button>
        </header>
        <div className="pa-col" data-wide="">
          {isPdf(file) ? (
            <Suspense fallback={<Shape />}>
              <PdfPages file={file} url={url} />
            </Suspense>
          ) : (
            <img className="ph-full" src={url} alt={name} />
          )}
          <Button second onClick={onAgain} data-mst="photo-again">
            {takeAgain(file)}
          </Button>
          {total > 1 ? (
            <Button second onClick={onRemove} data-mst="photo-remove">
              Remove this page
            </Button>
          ) : null}
        </div>
      </div>
    </Dialog>
  );
}
