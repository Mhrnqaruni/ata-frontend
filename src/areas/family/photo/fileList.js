// The photos and files in the card of "Practise" (follow-up, design C8): each one is sent by itself as soon as it's added,
// and again when it didn't get through. The list lives outside the page, so that all of it is there after "Back".
// Area: family

import { wrongFile } from '../problemWords.js';
import { cardWords, counted, faultOf, kindOf } from './addRules.js';
import { partOf } from './pageRules.js';

const AT_ONCE = 2; // more would make a phone slow while it makes photos smaller
const waitAfter = (misses) => Math.min(30, 3 * 2 ** (misses - 1)) * 1000; // 3, 6, 12, 24 and then every 30 seconds

const same = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

/** The words for a file that the server refused; '' when it only didn't get through, and the same again helps. */
function refusal(error) {
  const status = error?.response?.status;
  return status >= 400 && status < 500 && status !== 429 ? cardWords(error) : '';
}

/**
 * `send(row, { signal, onSent })` sends a row's file, or finds a saved one, and gives what the row says from then on:
 * { pages … }; `cut(id, { materialId, index, first, last })` makes some pages of a file a file of its own. A row: { id, file,
 * name, kind, photos, pages, from, to (typed), state: waiting, sending, ready or later, sent (0 to 1), wrong }; its id is the
 * upload's, too. `rows` and `subscribe` are for useSyncExternalStore.
 */
export default function fileList({ send, cut, wait = waitAfter }) {
  let rows = [];
  let misses = 0; // rounds without a line, one after the other
  let timer = 0; // until the next round
  const looking = new Set(); // whoever shows the list
  const stops = new Map(); // how to stop what's being sent, by the row's id
  const cuts = new Map(); // the ids of chosen pages: the same ones are never kept twice

  function show(next) {
    rows = next;
    looking.forEach((tell) => tell());
  }
  const put = (id, part) => show(rows.map((row) => (row.id === id ? { ...row, ...part } : row)));

  // Nothing begins while nobody looks: it goes on when the page is opened again.
  function goOn() {
    if (!looking.size) return;
    const next = counted(rows).filter(({ state }) => state === 'waiting');
    next.slice(0, Math.max(0, AT_ONCE - stops.size)).forEach(start);
  }

  async function start(row) {
    const stop = new AbortController();
    stops.set(row.id, stop);
    put(row.id, { state: 'sending', sent: 0 });
    let now;
    try {
      const found = await send(row, { signal: stop.signal, onSent: (sent) => put(row.id, { sent }) });
      now = { ...found, state: 'ready' };
      misses = 0;
    } catch (error) {
      const wrong = refusal(error);
      now = wrong ? { wrong } : { state: 'later', missed: true, sent: 0 };
      if (!wrong && !stop.signal.aborted) later();
    }
    stops.delete(row.id);
    put(row.id, now);
    goOn();
  }

  function later() {
    if (timer) return; // the files of one round wait together
    misses += 1;
    timer = setTimeout(again, wait(misses));
    globalThis.window?.addEventListener('online', again, { once: true });
  }
  function again() {
    clearTimeout(timer);
    timer = 0;
    globalThis.window?.removeEventListener('online', again);
    show(rows.map((row) => (row.state === 'later' ? { ...row, state: 'waiting' } : row)));
    goOn();
  }

  function append(more) {
    show([
      ...rows,
      ...more.map((row) => ({ state: 'waiting', sent: 0, photos: 1, from: '', to: '', wrong: '', ...row })),
    ]);
    goOn();
  }

  /** The id of what we read of a row's file. */
  async function read(row) {
    const part = partOf(rows, row);
    if (!part) return row.id;
    const pages = `${row.id} ${part.first} ${part.last}`;
    if (!cuts.has(pages)) cuts.set(pages, crypto.randomUUID());
    await cut(cuts.get(pages), { materialId: row.id, index: 0, ...part });
    return cuts.get(pages);
  }

  return {
    rows: () => rows,
    subscribe(tell) {
      looking.add(tell);
      goOn();
      return () => looking.delete(tell);
    },
    /** Files from this device; the same one counts once. */
    add(files) {
      const fresh = files.filter((file) => !rows.some((row) => row.file && same(row.file, file)));
      append(
        fresh.map((file) => {
          const { name } = file;
          return { id: crypto.randomUUID(), file, name, kind: kindOf(file), wrong: wrongFile({ code: faultOf(file) }) };
        })
      );
    },
    /** Which pages of a long file: { from } or { to }, as typed. */
    choose: put,
    /** For a wish: the ids of all that count, in the order of their rows. Chosen pages become a file of their own now. */
    ids: () => Promise.all(counted(rows).map(read)),
    /** What was saved before, such as a homework, by its ids. */
    addSaved: (ids) => append(ids.map((id) => ({ id, name: '', kind: '' }))),
    takeOut(id) {
      stops.get(id)?.abort();
      show(rows.filter((row) => row.id !== id));
      goOn();
    },
  };
}
