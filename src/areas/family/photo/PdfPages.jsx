// A PDF's pages, drawn one under the other, for the big view of a photo or file (design B6, "the photo big").
// Area: family

import { useEffect, useRef, useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.js?url';
import { Shape } from '../ui/parts';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export default function PdfPages({ url }) {
  const box = useRef(null);
  const [width, setWidth] = useState(0);
  const [count, setCount] = useState(0);
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  return (
    <div ref={box} className="ph-pdf">
      {url ? (
        <Document
          file={url}
          loading={<Shape />}
          error={<p>We can’t show this just now.</p>}
          onLoadSuccess={({ numPages }) => setCount(numPages)}
        >
          {Array.from({ length: width ? count : 0 }, (_, n) => (
            <Page key={n} pageNumber={n + 1} width={width} renderTextLayer={false} renderAnnotationLayer={false} />
          ))}
        </Document>
      ) : null}
    </div>
  );
}
