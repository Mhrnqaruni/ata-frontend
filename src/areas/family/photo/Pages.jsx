// The photo as it will be sent (design B3): one page whole, or small pictures side by side. A press shows one big.
// Area: family

import PictureAsPdfRounded from '@mui/icons-material/PictureAsPdfRounded';
import { isPdf } from './files';
import { fileWord } from './fileWords';
import './photo.css';

/** A file as a picture, or as a page with its name when it's a PDF. `url` is empty until it's ready. */
export function Picture({ file, url, ...rest }) {
  if (isPdf(file))
    return (
      <span className="ph-doc" {...rest}>
        <PictureAsPdfRounded aria-hidden />
        <span dir="auto">{file.name}</span>
      </span>
    );
  return url ? <img src={url} {...rest} /> : <span className="ph-wait" />;
}

/** `files` with their `urls`; `onOpen(n)` shows page n big. */
export default function Pages({ files, urls, onOpen }) {
  if (files.length === 1)
    return (
      <button
        type="button"
        className="ph-one"
        aria-label={`See your ${fileWord(files)} big`}
        onClick={() => onOpen(0)}
        data-mst="photo-big"
      >
        <Picture file={files[0]} url={urls[0]} alt="Your photo of the homework" />
      </button>
    );
  return (
    <ul className="ph-row">
      {files.map((file, n) => (
        <li key={urls[n] ?? n}>
          <button type="button" className="ph-small" aria-label={`See page ${n + 1} big`} onClick={() => onOpen(n)}>
            <Picture file={file} url={urls[n]} alt="" />
            <span>Page {n + 1}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
