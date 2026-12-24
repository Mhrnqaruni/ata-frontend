// The pages in hand, kept in memory while the app is open: a browser's history keeps words but loses files, so the
// router's state carries only their id, as { photos: id }. After a reload they're gone and the page asks for a photo.
// Area: family

const NOTHING = [];
const MOST_KEPT = 20; // lists: more than anybody goes back through
const lists = new Map();
const uploads = new WeakMap();
let count = 0;

/** Keeps a list of files and gives back its id. */
export function hold(files) {
  const id = `photos-${Date.now()}-${(count += 1)}`;
  lists.set(id, files);
  if (lists.size > MOST_KEPT) lists.delete(lists.keys().next().value);
  return id;
}

/** Whether an id's files are still here: what was said about them goes when they do. */
export const isHeld = (id) => lists.has(id);

/** The files of an id, always the same list; none when it isn't known. */
export const held = (id) => lists.get(id) ?? NOTHING;

/** The one upload of a list of files: its id, and the material once it's there, so it's never sent twice. */
export function uploadOf(files) {
  if (!uploads.has(files)) uploads.set(files, { uploadId: crypto.randomUUID(), materialId: '' });
  return uploads.get(files);
}
