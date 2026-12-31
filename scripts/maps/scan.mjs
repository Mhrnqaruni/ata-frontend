// A small JavaScript and JSX scanner: it blanks the comments and records every string and template
// literal, which is enough to find imports and API paths without a parser.

// A '/' starts a regex only after one of these characters or words. After '<' it is JSX ('</Tag>').
const REGEX_AFTER = new Set('(,=:[!&|?{};+-*%~^'.split(''));
const REGEX_AFTER_WORD = /(?:^|[^\w$])(?:return|typeof|case|do|else|in|of|new|delete|void|throw)$/;

/**
 * Scans a file's text. Returns { code, literals }:
 * - code: the text with every comment blanked, keeping the newlines, so positions still match;
 * - literals: { kind: 'string', start, end, value } or { kind: 'template', start, end, parts },
 *   where a template's parts alternate { text } and { expr }, starting with { text }.
 * Known limits: a quoted string ends at a newline, so a JSX apostrophe can't swallow more than its
 * line, and a backtick in JSX text would mislead it.
 */
export function scan(text) {
  const code = text.split('');
  const literals = [];
  let i = 0;
  while (i < text.length) {
    const char = text[i];
    const next = text[i + 1];
    if (char === '/' && (next === '/' || next === '*')) {
      const end = next === '/' ? lineEnd(text, i) : blockCommentEnd(text, i);
      for (let k = i; k < end; k++) if (code[k] !== '\n') code[k] = ' ';
      i = end;
    } else if (char === "'" || char === '"') {
      const close = closingQuote(text, i);
      if (text[close] === char)
        literals.push({ kind: 'string', start: i, end: close + 1, value: text.slice(i + 1, close) });
      i = close + 1;
    } else if (char === '`') {
      const { end, parts } = readTemplate(text, i);
      literals.push({ kind: 'template', start: i, end, parts });
      i = end;
    } else if (char === '/' && startsRegex(code, i)) {
      i = regexEnd(text, i);
    } else {
      i++;
    }
  }
  return { code: code.join(''), literals };
}

function lineEnd(text, start) {
  const end = text.indexOf('\n', start);
  return end < 0 ? text.length : end;
}

function blockCommentEnd(text, start) {
  const end = text.indexOf('*/', start + 2);
  return end < 0 ? text.length : end + 2;
}

// The index of the quote that closes the string at `start`, or of the newline or end that cuts it short.
function closingQuote(text, start) {
  const quote = text[start];
  let k = start + 1;
  while (k < text.length && text[k] !== quote && text[k] !== '\n') k += text[k] === '\\' ? 2 : 1;
  return k;
}

// Reads the template literal at `start` (a backtick): { end, parts }.
function readTemplate(text, start) {
  const parts = [];
  let buffer = '';
  let k = start + 1;
  while (k < text.length) {
    const char = text[k];
    if (char === '\\') {
      buffer += text.slice(k, k + 2);
      k += 2;
    } else if (char === '`') {
      parts.push({ text: buffer });
      return { end: k + 1, parts };
    } else if (char === '$' && text[k + 1] === '{') {
      const close = expressionEnd(text, k + 2);
      parts.push({ text: buffer }, { expr: text.slice(k + 2, close).trim() });
      buffer = '';
      k = close + 1;
    } else {
      buffer += char;
      k++;
    }
  }
  parts.push({ text: buffer });
  return { end: text.length, parts };
}

// The index of the '}' that closes a template's ${ expression, past nested braces, strings and templates.
function expressionEnd(text, start) {
  let depth = 1;
  let k = start;
  while (k < text.length) {
    const char = text[k];
    if (char === '{') depth++;
    else if (char === '}' && --depth === 0) return k;
    else if (char === '`') {
      k = readTemplate(text, k).end;
      continue;
    } else if (char === "'" || char === '"') k = closingQuote(text, k);
    k++;
  }
  return text.length;
}

// Whether the '/' at `slash` starts a regex literal, judged by the code before it (comments blanked).
function startsRegex(code, slash) {
  let p = slash - 1;
  while (p >= 0 && /\s/.test(code[p])) p--;
  if (p < 0 || REGEX_AFTER.has(code[p])) return true;
  return REGEX_AFTER_WORD.test(code.slice(Math.max(0, p - 10), p + 1).join(''));
}

// The index just past the regex literal at `slash`. A regex never spans lines.
function regexEnd(text, slash) {
  let k = slash + 1;
  let inClass = false;
  while (k < text.length && text[k] !== '\n') {
    const char = text[k];
    if (char === '\\') {
      k += 2;
      continue;
    }
    if (char === '[') inClass = true;
    else if (char === ']') inClass = false;
    else if (char === '/' && !inClass) break;
    k++;
  }
  return k + 1;
}
