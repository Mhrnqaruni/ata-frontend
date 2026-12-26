// The answers of a sign-up that isn't finished (Phase 1.71, D11; SOT A-2): name, email, child, year, class, the tick and
// when the code was sent, so a reload or a look into the emails loses nothing. Never the password. Kept for one hour.
// Area: identity

const KEY = 'mst.sign-up';
const HOUR = 60 * 60 * 1000;
const FIELDS = [
  'name',
  'email',
  'childName',
  'year',
  'childId',
  'className',
  'terms',
  'sentAt',
  'again',
  'lasts',
  'invited',
];

let here = null; // for a browser that keeps nothing: the answers then last until a reload

function stored() {
  try {
    return JSON.parse(globalThis.localStorage.getItem(KEY) || 'null');
  } catch {
    return here;
  }
}

/** The kept answers, {} for none. */
export function readDraft(now = Date.now()) {
  const kept = stored();
  if (!kept || typeof kept !== 'object' || !(now - kept.at < HOUR)) return {};
  return Object.fromEntries(FIELDS.filter((name) => name in kept).map((name) => [name, kept[name]]));
}

/** Adds to the kept answers; the hour starts again. */
export function keepDraft(answers, now = Date.now()) {
  here = { ...readDraft(now), ...answers, at: now };
  try {
    globalThis.localStorage.setItem(KEY, JSON.stringify(here));
  } catch {
    /* see `here` */
  }
}

export function clearDraft() {
  here = null;
  try {
    globalThis.localStorage.removeItem(KEY);
  } catch {
    /* nothing was kept there */
  }
}

const clean = (address) =>
  String(address ?? '')
    .trim()
    .toLowerCase();

/** Somebody signed in: answers with another address are somebody else's and go (design A6). */
export function keepDraftFor(email) {
  const kept = readDraft().email;
  if (kept && clean(kept) !== clean(email)) clearDraft();
}

// A password typed on an invitation's form, for the code page that may follow: in this page's memory only, taken once.
let password = '';
export const typedPassword = {
  keep: (typed) => {
    password = typed;
  },
  take: () => {
    const typed = password;
    password = '';
    return typed;
  },
};

/** Whether a code was sent that may still work; after a reload the code page then shows again. */
export const codeIsOut = ({ sentAt, lasts = 10 }, now = Date.now()) =>
  Number.isFinite(sentAt) && now - sentAt < lasts * 60 * 1000;
