// The number that was typed into a small field, also in Arabic or Persian digits.
// Area: family

/** A whole number from 1 to `most`; null for anything else. */
export function numberIn(typed, most) {
  const digits = typed.trim().replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (digit) => digit.charCodeAt(0) & 15);
  const number = /^\d+$/.test(digits) ? Number(digits) : 0;
  return number >= 1 && number <= most ? number : null;
}
