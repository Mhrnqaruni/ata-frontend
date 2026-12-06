// The words of the import window's picker and pages (Phase 1.52 design §3.4, §5): choose a file of the shared library,
// then up to 20 pages of a long PDF. Kept apart from the Library page's words, which the picker doesn't need.
// Area: shared_library

import { KIND_WORDS } from './words';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// The picker (step 1) and the pages box (step 2).
export const PICK = {
  title: 'Import from the shared library',
  search: 'Search files',
  list: 'Files in the shared library',
  next: 'Next',
  back: 'Back',
  cancel: 'Cancel',
  none: 'No files yet',
  noneLine: 'Add one in Library to use it here.',
  noMatch: (text) => `No files match “${text}”`,
  loadFailed: "Couldn't load the library. Try again.",
  tryAgain: 'Try again',
  notImportable: (kind) => `${KIND_WORDS[kind] ?? 'This kind of file'} · PDFs and pictures only`,
  pagesHead: 'Pages',
  from: 'From',
  to: 'to',
  fromLabel: 'From page',
  toLabel: 'To page',
  chosen: (n, cap) => `${plural(n, 'page', 'pages')} chosen · up to ${cap}`,
  empty: (cap) => `Choose up to ${cap} pages`,
  outside: (n) => `This file has ${plural(n, 'page', 'pages')}`,
  order: "The last page can't come before the first",
  tooManyPages: (cap) => `Choose up to ${cap} pages.`,
  onlyPdfAndPictures: 'Only PDFs and pictures can be imported.',
  tooManyQuestions: 'A quiz can have up to 100 questions.',
  gone: 'This file is no longer shared.',
};
