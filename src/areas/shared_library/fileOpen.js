// Opening and downloading a library file (design §3.3, SOT-3): it comes as a blob through the API client, so its sign-in and
// space go with it. A PDF or picture shows from an object URL in a new tab; Word and PowerPoint download instead.
// Area: shared_library

import saveBlob from '../../utils/saveBlob';
import { getFileContent } from '../../services/sharedLibraryService';
import { downloadName, opensInTab } from './fileRules';

/** The object URL stays for this long, so the tab can load it (and a reload soon after still works). */
const KEEP_MS = 5 * 60 * 1000;
// The only types shown in a tab, by kind: a blob URL belongs to this site, so anything else is saved instead.
const SHOWN = { pdf: ['application/pdf'], picture: ['image/png', 'image/jpeg'] };

/** The type to show a file as, or null when the reply isn't the kind of file it should be (so it's saved, not shown). */
export function shownType(kind, type) {
  const plain = String(type ?? '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  return (SHOWN[kind] ?? []).includes(plain) ? plain : null;
}

/** Saves the file on the teacher's computer, named as its library name and kind say. */
export async function downloadFile(file) {
  saveBlob(await getFileContent(file.id), downloadName(file));
}

/**
 * Opens the file: a PDF or picture in a new tab (a PDF at `page` when it's given), anything else as a download. The tab
 * opens at once, inside the click, because a browser blocks one that opens after the file has loaded; when it's blocked
 * anyway, the file downloads.
 */
export async function openFile(file, { page } = {}) {
  if (!opensInTab(file)) return downloadFile(file);
  const tab = window.open('', '_blank');
  if (!tab) return downloadFile(file);
  tab.opener = null;
  try {
    const response = await getFileContent(file.id, { inline: true });
    const type = shownType(file.kind, response.data?.type);
    if (!type) {
      tab.close();
      return saveBlob(response, downloadName(file));
    }
    const url = URL.createObjectURL(new Blob([response.data], { type }));
    tab.location.replace(page && file.kind === 'pdf' ? `${url}#page=${page}` : url);
    setTimeout(() => URL.revokeObjectURL(url), KEEP_MS);
    return undefined;
  } catch (error) {
    tab.close();
    throw error;
  }
}
