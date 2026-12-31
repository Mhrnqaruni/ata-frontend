// Finds the backend calls in the frontend's code and matches each one to the backend's operations,
// then works out which operations each route's page reaches through the service functions it uses.
import { shape } from './backend.mjs';
import { escapeRegex, sortedBy } from './text.mjs';

const CLIENT = 'src/services/api.js';
const CLIENT_METHODS = 'get|post|put|patch|delete';
const LOOK_BACK = 80; // how many characters before a literal can hold its client call or assignment
const ASSIGNED = /\b(?:const|let|var)\s+([\w$]+)\s*=\s*$/;
const JSX_PROP = /\s[\w$-]+=\{\s*$/; // just before a literal handed to a component, as in base={`/api/…`}
const NO_CONSTANTS = new Map();
// Lines that help name the function around a call (see callerName).
const CLOSER = /^\s*[)\]}]/;
const PROPERTY =
  /^\s+(?:async\s+)?(?!(?:if|for|while|switch|catch|function|return|await|typeof|default)\b)([\w$]+)\s*(?::|\([^()]*\)\s*\{)/;
const DECLARATION =
  /^(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function\s*\*?\s*([\w$]+)|(?:const|let|var|class)\s+([\w$]+))/;

/** A service file: anything in src/services/, and any *Service.js file elsewhere. */
export const isService = (file) => file.startsWith('src/services/') || file.endsWith('Service.js');

/**
 * Every backend call in the code: { file, fn, method, path, raw, kind, operations }. `kind` is
 * 'operation' (with the matched operations), 'websocket' or 'stale' (it matches no operation).
 * `method` is null when the code doesn't show it where the path is written.
 */
export function findApiCalls(source, operations) {
  const calls = [];
  for (const entry of source.files.values()) {
    for (const call of callsInFile(entry)) {
      const match = matchCall(call, operations);
      if (match.kind !== 'definition') calls.push({ ...call, ...match });
    }
  }
  return calls;
}

// The API paths written in one file: each literal holding '/api/', and each client call's first argument.
// A call through a same-file constant, api.put(path, …), takes the constant's path and the call's method;
// the constant is then only a definition, as is a constant used as a template's ${prefix}.
function callsInFile(entry) {
  if (!entry.literals.length) return [];
  const client = clientPattern(entry);
  const methodBefore = client && new RegExp(`${client}\\(\\s*$`);
  const constants = apiConstants(entry);
  const prefixes = new Set(entry.literals.map(leadingName));
  const found = [];
  for (const literal of entry.literals) {
    const before = entry.code.slice(Math.max(0, literal.start - LOOK_BACK), literal.start);
    const { path, unresolved } = literalPath(literal, constants);
    const method = methodBefore ? (methodBefore.exec(before)?.[1].toUpperCase() ?? null) : null;
    if (!path.includes('/api/') && !method) continue;
    const assignedTo = ASSIGNED.exec(before)?.[1] ?? null;
    const prop = JSX_PROP.test(before);
    const definition = assignedTo !== null && prefixes.has(assignedTo);
    found.push({
      position: literal.start,
      method,
      path: path.split('?')[0],
      raw: path,
      unresolved,
      assignedTo,
      prop,
      definition,
    });
  }
  if (client) {
    for (const match of entry.code.matchAll(new RegExp(`${client}\\(\\s*([\\w$]+)\\s*[,)]`, 'g'))) {
      // The nearest constant of that name above the call.
      const constant = found.filter((call) => call.assignedTo === match[2] && call.position < match.index).at(-1);
      if (!constant) continue;
      constant.definition = true;
      found.push({
        ...constant,
        position: match.index,
        method: match[1].toUpperCase(),
        assignedTo: null,
        definition: false,
      });
    }
  }
  const lines = entry.text.split('\n');
  return found
    .filter((call) => !call.definition)
    .map(({ position, method, path, raw, unresolved, assignedTo, prop }) => ({
      file: entry.file,
      fn: callerName(lines, lineIndex(entry.text, position), isService(entry.file)),
      method,
      path,
      raw,
      unresolved,
      assignedTo,
      prop,
    }));
}

// The regex source of a client call, api.get(, from the names this file imports src/services/api.js as.
function clientPattern(entry) {
  const names = entry.bindings
    .filter((b) => b.target === CLIENT && b.defaultName)
    .map((b) => escapeRegex(b.defaultName));
  return names.length ? `(?<![\\w$.])(?:${names.join('|')})\\s*\\.\\s*(${CLIENT_METHODS})` : null;
}

// Same-file constants that hold an API path, const base = '/api/…'. A second, different value makes one ambiguous.
function apiConstants(entry) {
  const constants = new Map();
  for (const literal of entry.literals) {
    const name = ASSIGNED.exec(entry.code.slice(Math.max(0, literal.start - LOOK_BACK), literal.start))?.[1];
    const { path } = literalPath(literal, NO_CONSTANTS);
    if (!name || !path.startsWith('/api/')) continue;
    constants.set(name, constants.has(name) && constants.get(name) !== path ? '{ambiguous}' : path);
  }
  return constants;
}

// The name in a template's leading ${name}, as `base` in `${base}/items`, or null.
const leadingName = (literal) =>
  (literal.kind === 'template' && literal.parts[0].text === '' && literal.parts[1]?.expr) || null;

// A literal's path: each ${…} becomes {}, and a leading ${name} becomes the same-file constant's path.
// A leading ${name} with no such constant stays as it is and is reported as `unresolved`.
function literalPath(literal, constants) {
  if (literal.kind === 'string') return { path: literal.value, unresolved: null };
  let text = '';
  let unresolved = null;
  literal.parts.forEach((part, index) => {
    if ('text' in part) text += part.text;
    else if (index === 1 && text === '' && /^[\w$.]+$/.test(part.expr)) {
      if (constants.has(part.expr)) text += constants.get(part.expr);
      else {
        unresolved = part.expr;
        text += `\${${part.expr}}`;
      }
    } else text += '{}';
  });
  return { path: text, unresolved };
}

// Matches a call to the backend's operations; with the call's method known, only that method counts.
function matchCall(call, operations) {
  if (/^wss?:/.test(call.raw) || /\$\{(?:[\w$]+\.)*ws/.test(call.raw) || call.path.includes('/ws/')) {
    return { kind: 'websocket', operations: [] };
  }
  const shapes = candidateShapes(call, operations);
  if (shapes === null) return { kind: 'definition' };
  const found = shapes
    .flatMap((key) => operations.get(key))
    .filter((operation) => !call.method || operation.method === call.method);
  return found.length ? { kind: 'operation', operations: found } : { kind: 'stale', operations: [] };
}

// The operation shapes a call can mean: the exact shape (with or without a final '/'), else the shapes
// where its {} segments stand for fixed segments, as in `/api/${prefix}/quiz/${id}/latest`. A leading
// ${prop} matches when exactly one shape ends with the rest. Returns null for a definition: a component
// prop that other paths continue, or a constant that only holds the start of operations' paths.
function candidateShapes(call, operations) {
  const shapes = [...operations.keys()];
  if (call.unresolved) {
    const rest = shape(call.path.replace(/^\$\{[^}]*\}/, ''));
    const found = shapes.filter((key) => key.endsWith(rest));
    return found.length === 1 ? found : [];
  }
  const wanted = shape(call.path);
  if (call.prop && shapes.some((key) => key.startsWith(`${wanted}/`))) return null;
  const exact = [wanted, wanted.replace(/\/$/, ''), `${wanted}/`].find((key) => operations.has(key));
  if (exact) return [exact];
  const segments = wanted.split('/').map((part) => (part === '{}' ? '[^/]+' : escapeRegex(part)));
  const pattern = new RegExp(`^${segments.join('/')}$`);
  const found = shapes.filter((key) => pattern.test(key));
  if (found.length) return found;
  return call.assignedTo && shapes.some((key) => key.startsWith(wanted)) ? null : [];
}

const lineIndex = (text, position) => text.slice(0, position).split('\n').length - 1;
const indentOf = (line) => line.length - line.trimStart().length;

// The function a call sits in, read from the indentation Prettier gives the code: in a service file the
// service method (the outermost object property around the call), elsewhere the top-level declaration.
function callerName(lines, index, service) {
  const chain = enclosingLines(lines, index);
  const property = service ? chain.map((line) => PROPERTY.exec(line)?.[1]).filter(Boolean) : [];
  if (property.length) return property.at(-1);
  const declaration = DECLARATION.exec(chain.at(-1));
  return declaration ? (declaration[1] ?? declaration[2]) : null;
}

// The call's own line, then each line that opens a block around it, out to the top level. A line that
// starts with a closer, like '}) => {', is skipped: its opener above, at the same indent, comes next.
function enclosingLines(lines, index) {
  const chain = [lines[index]];
  let indent = indentOf(lines[index]);
  for (let k = index - 1; k >= 0 && indent > 0; k--) {
    const line = lines[k];
    if (!line.trim() || indentOf(line) >= indent || CLOSER.test(line)) continue;
    chain.push(line);
    indent = indentOf(line);
  }
  return chain;
}

/**
 * For each route, the operations its page reaches: [{ route, rows: [{ operation, call }] }]. A call counts
 * when its file is one the page reaches; a service file's call only when those files use its function.
 */
export function pageOperations(source, calls) {
  const aliases = serviceAliases(source);
  return source.routes.map((route) => {
    const used = serviceFunctionsUsed(source, route.reach, aliases);
    const rows = [];
    for (const call of calls) {
      if (call.kind !== 'operation' || !route.reach.has(call.file)) continue;
      const names = used.get(call.file);
      if (isService(call.file) && (!names || (call.fn !== null && !names.has(call.fn)))) continue;
      for (const operation of call.operations) rows.push({ operation, call });
    }
    const key = ({ operation, call }) => [operation.path, operation.method, call.file, call.fn ?? ''].join('\n');
    return { route, rows: sortedBy(rows, key) };
  });
}

// Service exports that only rename a function: export const renameActivity = commands.rename.
function serviceAliases(source) {
  const aliases = new Map();
  for (const entry of [...source.files.values()].filter((file) => isService(file.file))) {
    const renames = new Map();
    for (const [, exported, fn] of entry.code.matchAll(
      /^export\s+const\s+([\w$]+)\s*=\s*[\w$]+\.([\w$]+)\s*;?\s*$/gm
    )) {
      renames.set(exported, fn);
    }
    aliases.set(entry.file, renames);
  }
  return aliases;
}

// Per service file, the function names the non-service files in `reach` use: named imports (and the
// function a renaming export points at), and name.fn on a default or named import.
function serviceFunctionsUsed(source, reach, aliases) {
  const used = new Map();
  for (const file of [...reach].filter((name) => !isService(name))) {
    const entry = source.files.get(file);
    for (const binding of entry.bindings.filter((b) => isService(b.target))) {
      const names = used.get(binding.target) ?? new Set();
      used.set(binding.target, names);
      const locals = binding.defaultName ? [binding.defaultName] : [];
      for (const { imported, local } of binding.named) {
        names.add(imported);
        if (aliases.get(binding.target)?.has(imported)) names.add(aliases.get(binding.target).get(imported));
        locals.push(local);
      }
      for (const local of locals) {
        // Prettier may break a chain, putting .fn on the next line.
        for (const match of entry.code.matchAll(
          new RegExp(`(?<![\\w$.])${escapeRegex(local)}\\s*\\.\\s*([\\w$]+)`, 'g')
        )) {
          names.add(match[1]);
        }
      }
    }
  }
  return used;
}
