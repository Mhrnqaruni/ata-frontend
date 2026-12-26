// What a parent reads when something didn't work (Phase 1.71, design A12, B12): "no internet" when nothing came back, and
// for a refusal only the sentences written here. The server's own ones are for us ("Refresh before sending again").
// Area: family

export const NO_INTERNET = 'This needs the internet. Try again when it’s back.';
export const NOT_YOUR_FAULT = 'That didn’t work, and it’s not your fault. Try again.';
export const NO_ROOM = 'There’s no room for more photos. Write to us, and we make room.'; // with our address beside it
const TOO_BIG = 'This file is too big.';
const GONE = 'We can’t find this any more. Go back to Home.';
const TOO_MANY_TRIES = 'Too many tries. Try again in a few minutes.';

const CANT_OPEN = 'We can’t open this one. A photo of it works, too.';
// What's wrong with a file, or with how many there are, by the server's word for it: for the files of "Practise", for a
// homework and for a test's photos (follow-up, design C8).
const FILES = {
  FILE_PASSWORD: 'It has a password. A photo of it works, too.',
  FILE_EMPTY: CANT_OPEN,
  FILE_BROKEN: CANT_OPEN,
  FILE_KIND: CANT_OPEN,
  FILE_BIG: 'It’s too big. Photos of the pages work, too.',
  TOO_MANY_FILES: 'Ten are the most. Take one out first.',
  NO_ROOM,
};

/** "248 pages. We can read 40 at a time." */
export const overLong = (pages, most) => `${pages} pages. We can read ${most} at a time.`;

/** The words for the server's reply about files, by its `code`; '' when it's about something else. */
export const wrongFile = ({ code, pages, most }) =>
  code === 'TOO_MANY_PAGES' ? `That’s ${overLong(pages, most)}` : (FILES[code] ?? '');

// The server's sentences that are written for parents: shown as they are.
const FOR_PARENTS =
  /^(That's all (the tests |the long files )?for today|Ten things are being made|Your last question is still|We're still reading)/;

// A word of the server's sentence, and what the parent reads. The first that fits counts.
const SAYS = [
  [/storage budget/i, NO_ROOM], // a server from before the codes
  [
    /current reply|original reply/i,
    'Your last question is still being answered. Send this one when the answer is here.',
  ],
  [
    /changed|already saved|another tab|different data|newer marks/i,
    'This changed on another page or phone. Open it again from Home.',
  ],
  [/20 pages|1 to 10|at most 10|at most ten/i, 'That’s too many pages. Add fewer at once.'],
  [/PDF, PNG or JPG/i, 'We can’t open this kind of file. Take a photo with your phone.'],
  [/\bsize\b|\bMB\b|megapixels/i, TOO_BIG],
  [/focused topic|long book|chapter/i, 'That’s a lot at once. Write one thing, like “adding fractions”.'],
  [/usable speech/i, 'We didn’t hear any words. Try again.'],
  [/Uploads are busy/i, 'Many photos are on their way just now. Try again in a minute.'],
  [/Dictation is busy/i, 'We can’t listen just now. You can type instead.'],
];

const BY_STATUS = { 404: GONE, 413: TOO_BIG, 429: TOO_MANY_TRIES };

/** The words for a failed call. */
export function problemWords(error) {
  const reply = error?.response;
  if (!reply) return error?.isAxiosError ? NO_INTERNET : NOT_YOUR_FAULT;
  const file = wrongFile(reply.data ?? {});
  if (file) return file;
  const said = typeof reply.data?.detail === 'string' ? reply.data.detail : '';
  if (FOR_PARENTS.test(said)) return said;
  if (reply.status >= 500) return NOT_YOUR_FAULT;
  const found = reply.status === 404 ? null : SAYS.find(([words]) => words.test(said));
  return found?.[1] ?? BY_STATUS[reply.status] ?? NOT_YOUR_FAULT;
}
