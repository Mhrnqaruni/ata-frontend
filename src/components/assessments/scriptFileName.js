// The name the marking review's "Download script" link saves a script under: who, then what, then the UK day, as in
// "Sara Ahmed - Year 6 science test - Script - 2026-12-09.pdf" (Phase 1.63, SOT-4 #17).
// Area: assessments

// The browser builds this name, by the rules of the server's download_name() (app/core/downloads.py), because the link saves a
// blob, and a blob carries no file name from the server.

// What Windows refuses in a file name, and the marks that can make text read in another order than it is written.
const REFUSED = /[<>:"/\\|?*]/g;
const HIDDEN = /[\p{Cc}\p{Cs}\u202A-\u202E\u2066-\u2069]/gu;
// Windows' device names, which a file may not be called.
const DEVICE = /^(?:CON|PRN|AUX|NUL|(?:COM|LPT)[1-9])$/;
const PART_LIMIT = 60;
// The UK day, as the app counts it (the plans' clock).
const UK_DAY = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// One part of a name, safe on every computer: control and bidi characters go, a refused character becomes a space, runs of
// whitespace become one space, and spaces and dots are trimmed at both ends. It is cut to 60 characters, and a device name
// gets " file". Letters of every script stay.
function cleanPart(text) {
  const kept = String(text ?? '')
    .replace(HIDDEN, (char) => (/\s/.test(char) ? char : ''))
    .replace(REFUSED, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[ .]+|[ .]+$/g, '');
  // Cut by whole characters, so a picture character is never split, and no space or dot is left at the cut.
  const letters = Array.from(kept).slice(0, PART_LIMIT);
  const cut = letters.join('').replace(/[ .]+$/, '');
  return DEVICE.test(cut.toUpperCase()) ? `${cut} file` : cut;
}

// Today in the UK, as 2026-12-09.
function ukDay(now) {
  const parts = UK_DAY.formatToParts(now);
  const pick = (type) => parts.find((part) => part.type === type).value;
  return `${pick('year')}-${pick('month')}-${pick('day')}`;
}

/** The parts cleaned and joined with " - ", then the UK day, then the extension. An empty part is left out. */
export function buildFileName(parts, extension, now = new Date()) {
  const named = parts.map((part) => cleanPart(part)).filter(Boolean);
  return `${[...named, ukDay(now)].join(' - ')}.${extension}`;
}

// A script is a PDF or a picture, saved as it is, so its own type gives the extension (any other picture keeps today's .png).
const EXTENSIONS = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg' };

/** The saved name of a student's script. `mime` is the script's type, from the review's source information. */
export const scriptFileName = (mime, studentName, assessmentName, now) =>
  buildFileName([studentName, assessmentName, 'Script'], EXTENSIONS[mime] ?? 'png', now);
