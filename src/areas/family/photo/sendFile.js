// How a row of fileList.js reaches the server (follow-up, design C8): one upload for each file, a photo made smaller first.
// Something that was saved before is only looked up. And the call that makes some pages of a long file a file of its own.
// Area: family

import { familyApi } from '../familyApi';
import { smaller } from './smaller';

const light = new WeakMap(); // each photo is made smaller once: a second try sends the very same file

function toSend(file) {
  if (!light.has(file)) light.set(file, smaller(file));
  return light.get(file);
}

const isPicture = ({ mime }) => mime.startsWith('image/');

/** What a saved upload's row says; several photos of one homework have one row together. Only one PDF can be cut. */
function described({ files }) {
  const [{ name }] = files;
  const photo = files.every(isPicture);
  return {
    kind: photo ? 'photo' : files.length === 1 ? 'pdf' : '',
    photos: photo ? files.length : 0,
    name: files.length > 1 ? `${name} and ${files.length - 1} more` : name,
  };
}

const pagesIn = ({ files }) => files.reduce((sum, { pages }) => sum + pages, 0);

/** fileList's `send` for a child's files. */
export const sendFor =
  (childId) =>
  async ({ id, file }, { signal, onSent }) => {
    if (!file) {
      const saved = await familyApi.material(childId, id, { signal });
      return { ...described(saved), pages: pagesIn(saved) };
    }
    const ready = await toSend(file);
    const form = new FormData();
    form.append('title', '');
    form.append('purpose', 'practice');
    form.append('files', ready);
    const kept = await familyApi.uploadMaterial(childId, id, form, ({ loaded, total }) => onSent(loaded / total), {
      signal,
      timeout: 120_000 + ready.size / 50, // ms: two minutes, and a second more for every 50 KB
    });
    return { pages: pagesIn(kept) };
  };

/** fileList's `cut` for a child's files. */
export const cutFor = (childId) => (id, pages) => familyApi.choosePages(childId, id, pages);
