// The words for files a drop zone didn't add (Phase 1.59, SOT-4): which ones, and why. UploadDropzone shows them in
// its default warning when the page has no refusal handling of its own.
// Area: platform

import { shortList } from '../../utils/shortList.js';

// The react-dropzone codes with a reason the teacher can act on; any other code just names the files (design.md §5).
const WRONG_TYPE = 'Use a file type listed above.';
const ONE_AT_A_TIME = 'Add one file at a time.';

/**
 * The warning for react-dropzone's rejections (`[{ file, errors: [{ code }] }]`), or '' when none: "1 file not
 * added: a.heic." or "5 files not added: a, b, c and 2 more.", then the reason. When reasons mix, the type words win.
 */
export function refusedFiles(rejections = []) {
  if (!rejections.length) return '';
  const names = rejections.map(({ file }) => file.name);
  const codes = new Set(rejections.flatMap(({ errors = [] }) => errors.map((error) => error.code)));
  const reason = codes.has('file-invalid-type') ? WRONG_TYPE : codes.has('too-many-files') ? ONE_AT_A_TIME : '';
  const count = names.length === 1 ? '1 file' : `${names.length} files`;
  return `${count} not added: ${shortList(names)}.${reason ? ` ${reason}` : ''}`;
}
