// Reads the backend's generated maps: the operations in openapi.json, each operation's handler file
// in API.md and each file's module in MODULES.md. The chain stops at the module, never the tables.
import fs from 'node:fs';
import path from 'node:path';

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];
// An API.md row: | METHOD | `path` | … | `handler file` `function` |
const HANDLER_ROW = /^\| (GET|POST|PUT|PATCH|DELETE) \| `([^`]+)` \|.*\| `([^`]+)` `[^`]+` \|$/gm;

/** A path's shape: each {name} becomes {}, so frontend templates and backend paths compare. */
export const shape = (apiPath) => apiPath.replace(/\{[^}]*\}/g, '{}');

/**
 * Reads the backend maps folder, which must exist. Returns Map(shape → [{ method, path, module }]).
 * Throws when a file is missing or its format has drifted, so the check fails loudly.
 */
export function readBackend(dir) {
  const openapi = readJson(dir, 'openapi.json');
  const handlers = new Map();
  for (const [, method, apiPath, file] of readText(dir, 'API.md').matchAll(HANDLER_ROW)) {
    handlers.set(`${method} ${apiPath}`, file);
  }
  const modules = moduleOfFile(readText(dir, 'MODULES.md'));
  if (!openapi.paths || typeof openapi.paths !== 'object') throw new Error('openapi.json has no "paths"');
  if (!handlers.size) throw new Error('API.md has no operation rows with a handler');
  if (!modules.size) throw new Error('MODULES.md lists no files under "## Files"');

  const operations = new Map();
  for (const [apiPath, item] of Object.entries(openapi.paths)) {
    const sameShape = operations.get(shape(apiPath)) ?? [];
    for (const method of METHODS.filter((name) => item[name]).map((name) => name.toUpperCase())) {
      sameShape.push({ method, path: apiPath, module: modules.get(handlers.get(`${method} ${apiPath}`)) ?? null });
    }
    if (sameShape.length) operations.set(shape(apiPath), sameShape);
  }
  return operations;
}

function readText(dir, name) {
  const file = path.join(dir, name);
  if (!fs.existsSync(file)) throw new Error(`${name} is missing`);
  return fs.readFileSync(file, 'utf8');
}

function readJson(dir, name) {
  const text = readText(dir, name);
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${name} isn't valid JSON: ${error.message}`, { cause: error });
  }
}

// MODULES.md's "## Files" section: a "### module" heading, then a table of `file` rows.
function moduleOfFile(markdown) {
  const modules = new Map();
  let current = null;
  for (const line of (markdown.split(/^## Files$/m)[1] ?? '').split('\n')) {
    if (line.startsWith('## ')) break;
    const heading = /^### ([a-z_]+)$/.exec(line);
    if (heading) current = heading[1];
    const row = /^\| `([^`]+)` \|/.exec(line);
    if (row && current) modules.set(row[1], current);
  }
  return modules;
}
