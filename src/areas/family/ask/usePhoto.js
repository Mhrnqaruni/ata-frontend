// What goes with the next question (Phase 1.71, design B4, B12): a photo or file goes up as soon as it's picked, can be sent
// again when that didn't work, and stays until the question it belongs to is sent or it's removed.
// Area: family

import { useEffect, useRef, useState } from 'react';
import { familyApi } from '../familyApi';
import { sendProblem, withPages } from '../photo/photoRules';
import { smaller } from '../photo/smaller';

const NONE = { id: '', url: '' };
const revoke = ({ url }) => url && URL.revokeObjectURL(url);

/**
 * `first`: the ids of what is up already. { attached, pick(files), retry(), remove(), clear(), keep(ids) }. `attached.ids`
 * is the one that was picked, or all the files that a question came with; `attached.files` are this device's own, so that
 * we know what to call them, and missing after a reload.
 */
export default function usePhoto(childId, first = []) {
  const [attached, setAttached] = useState(first.length ? { ids: first, state: 'ready' } : null);
  const current = useRef(first.join()); // what stands there now, by its ids
  const preview = useRef(NONE); // the picked picture, shown before the server has it
  useEffect(() => () => void revoke(preview.current), []);
  const shownFor = (id) => (preview.current.id === id ? preview.current.url : '');
  const forget = () => {
    revoke(preview.current);
    preview.current = NONE;
  };

  // What the chip shows, unless another photo was picked or this one removed meanwhile.
  const show = (id, next) => current.current === id && setAttached({ ids: [id], preview: shownFor(id), ...next });

  async function upload(id, files, note = '') {
    show(id, { files, state: 'sending' });
    const form = new FormData();
    form.append('title', '');
    form.append('purpose', 'learning');
    files.forEach((file) => form.append('files', file));
    try {
      const saved = await familyApi.uploadMaterial(childId, id, form);
      const pages = (saved.files || []).reduce((sum, file) => sum + (file.pages || 1), 0);
      show(id, { files, state: 'ready', pages, problem: note });
    } catch (error) {
      const { words, fix } = sendProblem(error, files);
      show(id, { files, state: 'failed', problem: words, fix });
    }
  }

  /** It has gone with a question; its picture is kept in case the send doesn't work. */
  function clear() {
    current.current = '';
    setAttached(null);
  }

  return {
    attached,
    clear,
    // Photos are made smaller first, once: a second send carries the very same files.
    async pick(picked) {
      forget();
      const id = crypto.randomUUID();
      current.current = id;
      const { files, problem } = withPages([], picked);
      if (!files.length) return show(id, { state: 'failed', problem, fix: 'other' });
      if (files[0].type.startsWith('image/')) preview.current = { id, url: URL.createObjectURL(files[0]) };
      show(id, { files, state: 'sending' });
      const ready = await Promise.all(files.map((file) => smaller(file)));
      if (current.current === id) await upload(id, ready, problem);
    },
    // The same id, so that a photo that did arrive isn't stored twice.
    retry: () => attached?.files && void upload(attached.ids[0], attached.files),
    remove() {
      forget();
      clear();
    },
    /** What came with the question stays with its words when the send didn't work. */
    keep(ids) {
      const those = ids.join();
      if (!those || current.current === those) return;
      current.current = those;
      setAttached({ ids, preview: shownFor(those), state: 'ready' });
    },
  };
}
