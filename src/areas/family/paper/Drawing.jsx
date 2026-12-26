// Draws a paper (Phase 1.71's follow-up, C9): its pages, as Sheets lays them out, become pictures and one file. SharePage
// loads this part with the first paper, the way a page is loaded: after a new version it comes back by itself.
// Area: family

import { useCallback } from 'react';
import { drawPages, jpegsToPdf } from '../pdfPages';
import Sheets from './Sheets';

/** Shows `meanwhile` until `onMade({ file, pictures })` gets the paper, or `onFail(true)` says that it can't be drawn. */
export default function Drawing({ paper, meanwhile, onMade, onFail }) {
  const onReady = useCallback(
    async (pages) => {
      try {
        const images = await drawPages(pages);
        onMade({
          file: new File([jpegsToPdf(images)], paper.file, { type: 'application/pdf' }),
          pictures: images.map((bytes) => URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }))),
        });
      } catch {
        onFail(true);
      }
    },
    [paper, onMade, onFail]
  );
  return (
    <>
      {meanwhile}
      <Sheets paper={paper} onReady={onReady} />
    </>
  );
}
