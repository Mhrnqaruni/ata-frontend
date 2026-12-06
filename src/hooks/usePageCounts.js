// Gives a component each chosen file's page count, worked out in the browser (PDFs via pdf.js, images as one).
// Area: assessments

// Counts the pages of chosen files in the browser: PDFs are read with pdf.js (loaded only when first needed),
// images count as one page. A file that can't be read simply gets no count. The counting itself is utils/pageCount.js.

import { useEffect, useState } from 'react';
import { countPages, pageMemory } from '../utils/pageCount';

export default function usePageCounts(files = []) {
  const [, force] = useState(0);
  useEffect(() => {
    let alive = true;
    files.forEach((file) => {
      if (pageMemory.has(file)) return;
      pageMemory.set(file, undefined);
      countPages(file)
        .catch(() => null)
        .then((pages) => {
          pageMemory.set(file, pages);
          if (alive) force((n) => n + 1);
        });
    });
    return () => {
      alive = false;
    };
  }, [files]);
  return (file) => {
    const pages = pageMemory.get(file);
    return typeof pages === 'number' ? `${pages} ${pages === 1 ? 'page' : 'pages'}` : null;
  };
}
