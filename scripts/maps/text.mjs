// Small helpers shared by the map scripts: code-point sorting and regex escaping.
// Sorting by code point, never localeCompare, keeps the maps identical on every machine.

/** Compares two strings by code point. */
export const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** The distinct values, sorted by code point. */
export const sortedUnique = (values) => [...new Set(values)].sort(byText);

/** The items sorted by code point on a text key. */
export const sortedBy = (items, keyOf) => [...items].sort((a, b) => byText(keyOf(a), keyOf(b)));

/** The text with every regex special character escaped. */
export const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
