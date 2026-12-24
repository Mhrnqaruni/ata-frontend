// What we call what a parent added (follow-up, design C8): "your photo", "your photos", and as soon as one of them isn't a
// photo, "your file", "your files". Tested in tests/familyFiles.test.mjs.
// Area: family

import { kindOf } from './addRules.js';

/** The ids of all the files that something was made from, in their order. An old row says "None" where there's none. */
export const materialsOf = ({ materialId, materialIds }) =>
  (materialIds?.length ? materialIds : [materialId]).filter((id) => id && id !== 'None');

/**
 * What a new thing takes over from one that exists: all its files, its chapters, and `title` (its own, unless another is
 * given) as the topic. With chapters that's no topic: a title from chapters is only their names, our own words.
 */
export function sourceOf(thing, title = thing.title) {
  const chapters = thing.sourceChapters?.map(({ id }) => id) ?? [];
  return { materialIds: materialsOf(thing), chapters, title: chapters.length ? '' : (title ?? '') };
}

const isPhoto = ({ kind, mime, type, name = '' }) => (kind || kindOf({ type: mime || type || '', name })) === 'photo';
const countOf = (files) => files.reduce((sum, { photos }) => sum + (photos || 1), 0);

/** "photo", "photos", "file" or "files". `files` are rows of fileList.js, the server's sourceFiles or a phone's own. */
export const fileWord = (files) => `${files.every(isPhoto) ? 'photo' : 'file'}${countOf(files) > 1 ? 's' : ''}`;

/** On the button that puts another one in this one's place. */
export const takeAgain = (file) => (isPhoto(file) ? 'Take it again' : 'Choose another file');

/** "this photo" or "these 3 files". */
export const theseFiles = (files) =>
  countOf(files) > 1 ? `these ${countOf(files)} ${fileWord(files)}` : `this ${fileWord(files)}`;
