// Tidies an assistant message before it is shown (Phase 1.64, R6; SOT-6): a closing sentence written straight after a
// list gets its own paragraph instead of joining the last bullet, and an HTML line break becomes a real one. Pure.
// Area: chat

const ITEM = /^\s*(?:[-*+]|\d{1,9}[.)])\s+/; // a list item, nested or numbered
const OTHER_BLOCK = /^\s*(?:>|\||#{1,6}\s|[-*_]{3,}\s*$|<)/; // a quote, table row, heading, rule or HTML line
const FENCE = /^\s*(`{3,}|~{3,})/;
const TABLE_ROW = /^\s*\|/;
const BREAK = /\s*<br\s*\/?>\s*/gi;

// An unindented line of ordinary text: what CommonMark joins to a list item that comes straight before it.
const isPlain = (line) => line.trim() !== '' && !/^\s/.test(line) && !ITEM.test(line) && !OTHER_BLOCK.test(line);

// The line with each <br> made a line break, apart from any inside `inline code`.
const withBreaks = (line) =>
  line
    .split('`')
    .map((part, index) => (index % 2 ? part : part.replace(BREAK, '\n')))
    .join('`')
    .replace(/^\n+|\n+$/g, '');

// Whether the plain text that starts at `from` closes the list (a blank line, another kind of block or the end comes
// next) and not sits between two of its items, where it explains the item above and is left joined to it.
function endsList(lines, from) {
  for (let index = from; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.trim() === '' || FENCE.test(line)) return true;
    if (ITEM.test(line)) return false;
    if (!isPlain(line) && !/^\s/.test(line)) return true;
  }
  return true;
}

/**
 * A blank line goes where unindented plain text follows a list item and closes the list, and `<br>` becomes a line
 * break. Code fences (also one opened inside a list), tables, quotes, headings, indented continuation lines and the
 * lists themselves, nested or numbered, are never changed. Only the assistant's messages go through this.
 */
export function tidyMarkdown(text) {
  if (typeof text !== 'string' || text === '') return text;
  const lines = text.split('\n');
  const out = [];
  let fence = null; // the marker that opened the code block we are in
  let inList = false; // the line before belongs to a list item: the item itself, or lines indented under it
  lines.forEach((line, index) => {
    if (fence) {
      out.push(line);
      const closing = line.trim();
      if (closing.length >= fence.length && closing === fence[0].repeat(closing.length)) fence = null;
      return;
    }
    const opening = FENCE.exec(line);
    if (opening) {
      fence = opening[1];
      inList = false; // a sentence after a code block is its own paragraph already
      out.push(line);
      return;
    }
    if (inList && isPlain(line) && endsList(lines, index + 1)) out.push('');
    out.push(TABLE_ROW.test(line) ? line : withBreaks(line));
    if (ITEM.test(line)) inList = true;
    else if (line.trim() === '' || !/^\s/.test(line)) inList = false; // an indented line stays with its item
  });
  return out.join('\n');
}
