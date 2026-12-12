// Counts the pages of chosen files in the browser (PDFs through pdf.js, loaded only when first needed; an image is one page) and
// remembers each count. The wizard shows them, and a marking upload is checked against the plan with them before it is sent.
// Area: assessments

import { scriptsFor, uploadScripts } from '../areas/settings/scripts';

const keyOf = (file) => `${file.name}:${file.size}:${file.lastModified}`;
const cache = new Map();
let pdfjsPromise = null;

const loadPdfjs = () => {
  if (!pdfjsPromise) {
    pdfjsPromise = Promise.all([import('react-pdf'), import('pdfjs-dist/build/pdf.worker.min.js?url')]).then(
      ([mod, worker]) => {
        mod.pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
        return mod.pdfjs;
      }
    );
  }
  return pdfjsPromise;
};

/** One file's pages, counted now: null when it can't be read (a Word file, or a damaged PDF). */
export const countPages = async (file) => {
  const name = (file.name || '').toLowerCase();
  if (/\.(png|jpe?g|gif|webp|heic)$/.test(name)) return 1;
  if (!name.endsWith('.pdf')) return null;
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  try {
    const doc = await task.promise;
    const pages = doc.numPages;
    await doc.destroy();
    return pages;
  } catch {
    return null;
  }
};

/** What is remembered of a file: its pages, null (unreadable), undefined (not counted yet), via get/has/set. */
export const pageMemory = {
  get: (file) => cache.get(keyOf(file)),
  has: (file) => cache.has(keyOf(file)),
  set: (file, pages) => cache.set(keyOf(file), pages),
};

/** One file's pages from memory, or counted now and remembered; null when it can't be read. */
export async function pagesOfFile(file) {
  if (pageMemory.get(file) !== undefined) return pageMemory.get(file);
  const pages = await countPages(file).catch(() => null);
  pageMemory.set(file, pages);
  return pages;
}

/** The scripts these files count as, from the pages counted so far (a file not read yet counts as one page). */
export const scriptsOf = (files, perScript) =>
  scriptsFor(
    files.map((file) => pageMemory.get(file) ?? null),
    perScript
  );

/** Quick's scripts (D25): all the files' pages counted together, as one upload. */
export const uploadScriptsOf = (files, perScript) =>
  uploadScripts(
    files.map((file) => pageMemory.get(file) ?? null),
    perScript
  );
