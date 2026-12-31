// Reads the frontend's src/ folder: each file's header (area and purpose), its imports and importers,
// and the routes declared in src/App.jsx, with the route lists it places.
import fs from 'node:fs';
import path from 'node:path';
import { readHeader } from './areas.mjs';
import { scan } from './scan.mjs';
import { byText } from './text.mjs';

const SOURCE_FILE = /\.(js|jsx|css)$/;
const CODE_FILE = /\.(js|jsx)$/;
const APP = 'src/App.jsx';

// Every import of another file: import … from '…', import '…', export … from '…' and import('…').
const IMPORT_PATTERNS = [
  /\bimport\s+(?:[\w$*{}\s,]+?\s+from\s+)?['"]([^'"\n]+)['"]/g,
  /\bexport\s+(?:\*(?:\s+as\s+[\w$]+)?|\{[^}]*\})\s+from\s+['"]([^'"\n]+)['"]/g,
  /\bimport\(\s*['"]([^'"\n]+)['"]\s*\)/g,
];
// A static import's names: import X from '…', import { a, b as c } from '…' or import X, { a } from '…'.
const BINDING_IMPORT = /\bimport\s+(?:([\w$]+)\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s+['"]([^'"\n]+)['"]/g;
// Components that wrap a route's page and are never the page itself.
const WRAPPERS = new Set(['ProtectedRoute', 'Suspense', 'AppLayout', 'Layout', 'ErrorBoundary']);
const SELF_CLOSING = /\/\s*>$/;

/**
 * Reads src/ under the frontend root. Returns { files, routes }:
 * - files: Map(path → { file, text, code, literals, area, purpose, imports, importers, bindings }), by path;
 * - routes: [{ path, component, page, lazy, guard, reach }] in App.jsx's order, where `reach` holds
 *   every file the page imports, directly or not, and the page itself.
 * Problems (bad headers, routes it can't read) are pushed onto `problems`.
 */
export function readSource(root, problems) {
  const files = new Map();
  for (const file of listFiles(root, 'src').sort(byText)) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    const header = readHeader(file, text, problems);
    const { code, literals } = CODE_FILE.test(file) ? scan(text) : { code: '', literals: [] };
    files.set(file, { file, text, code, literals, ...header, imports: [], importers: new Set(), bindings: [] });
  }
  for (const entry of files.values()) linkImports(files, entry);
  return { files, routes: readRoutes(files, problems) };
}

// Every .js, .jsx and .css file under a folder, as POSIX paths relative to the root.
function listFiles(root, folder) {
  return fs.readdirSync(path.join(root, folder), { withFileTypes: true }).flatMap((entry) => {
    const file = `${folder}/${entry.name}`;
    if (entry.isDirectory()) return listFiles(root, file);
    return SOURCE_FILE.test(entry.name) ? [file] : [];
  });
}

// The file a relative import names, or null for a package (vite.config.js has no path aliases).
function resolveImport(files, from, spec) {
  if (!spec.startsWith('.')) return null;
  const base = path.posix.join(path.posix.dirname(from), spec);
  const candidates = [base, `${base}.jsx`, `${base}.js`, `${base}/index.jsx`, `${base}/index.js`];
  return candidates.find((candidate) => files.has(candidate)) ?? null;
}

// Records a file's imports, adds it to each target's importers, and keeps its static import names.
function linkImports(files, entry) {
  const targets = new Set();
  for (const pattern of IMPORT_PATTERNS) {
    for (const match of entry.code.matchAll(pattern)) {
      const target = resolveImport(files, entry.file, match[1]);
      if (target && target !== entry.file) targets.add(target);
    }
  }
  entry.imports = [...targets].sort(byText);
  for (const target of entry.imports) files.get(target).importers.add(entry.file);
  for (const [, defaultName, named, spec] of entry.code.matchAll(BINDING_IMPORT)) {
    const target = resolveImport(files, entry.file, spec);
    if (target) entry.bindings.push({ target, defaultName: defaultName ?? null, named: parseNamed(named) });
  }
}

// '{ a, b as c }' → [{ imported: 'a', local: 'a' }, { imported: 'b', local: 'c' }]
function parseNamed(list = '') {
  return list
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      const [imported, local = imported] = item.split(/\s+as\s+/);
      return { imported, local };
    });
}

// The routes in src/App.jsx, in order. A <Route> inherits the guard of the pathless route around it. A route list
// that App.jsx places as {someRoutes}, another file's `export const someRoutes = (<>…</>)` such as the quiz area's
// QuizRoutes.jsx (Phase 1.46, SOT-16), adds its routes at that place, with that place's guard.
function readRoutes(files, problems) {
  const app = files.get(APP);
  if (!app) {
    problems.push(`${APP} not found, so the routes can't be read`);
    return [];
  }
  return routesIn(files, app, app.code, 'public', problems);
}

// The routes in `code`, which is a file's code or one route list in it, with `outerGuard` around them.
function routesIn(files, entry, code, outerGuard, problems) {
  const components = pageComponents(files, entry);
  const routes = [];
  const guards = []; // the guard of each open <Route>…</Route>, innermost last
  for (const tag of code.matchAll(/<Route\b|<\/Route>|\{\s*([\w$]+Routes)\s*\}/g)) {
    if (tag[1]) {
      const list = routeList(files, entry, tag[1], problems);
      if (list) routes.push(...routesIn(files, list.entry, list.code, guards.at(-1) ?? outerGuard, problems));
      continue;
    }
    if (tag[0] === '</Route>') {
      guards.pop();
      continue;
    }
    const element = code.slice(tag.index, openingTagEnd(code, tag.index) + 1);
    const route = readRoute(element, guards.at(-1) ?? outerGuard);
    const selfClosing = SELF_CLOSING.test(element);
    if (!selfClosing) guards.push(route.guard);
    if (!route.path) {
      if (selfClosing) problems.push(`${entry.file}: a self-closing <Route> has no path="…", so the map can't read it`);
      continue;
    }
    const found = components.get(route.component);
    if (!found?.page) {
      const what = route.component ? `<${route.component}>` : 'no page component';
      problems.push(`${entry.file}: can't resolve the page file of route "${route.path}" (${what})`);
    }
    const page = found?.page ?? null;
    routes.push({ ...route, page, lazy: found?.lazy ?? false, reach: page ? reachFrom(files, page) : new Set() });
  }
  return routes;
}

// The route list `local` that `entry` imports by name: { entry, code } for its file's `export const … =`, up to
// that file's next export. Null, with a problem, when it can't be found.
function routeList(files, entry, local, problems) {
  const binding = entry.bindings.find((item) => item.named.some((name) => name.local === local));
  const imported = binding?.named.find((name) => name.local === local).imported;
  const target = binding ? files.get(binding.target) : null;
  const start = target ? target.code.search(new RegExp(`\\bexport\\s+const\\s+${imported}\\b`)) : -1;
  if (start < 0) {
    problems.push(`${entry.file}: can't find the route list {${local}} in the files it imports`);
    return null;
  }
  const next = target.code.slice(start + 1).search(/\bexport\s/);
  return { entry: target, code: target.code.slice(start, next < 0 ? undefined : start + 1 + next) };
}

// Page components a route file imports: import X from './…' or const X = lazyPage(() => import('./…')) (or lazy).
function pageComponents(files, entry) {
  const components = new Map();
  for (const [, name, spec] of entry.code.matchAll(/\bimport\s+([\w$]+)\s+from\s+['"](\.[^'"]+)['"]/g)) {
    components.set(name, { page: resolveImport(files, entry.file, spec), lazy: false });
  }
  const lazyImport = /\bconst\s+([\w$]+)\s*=\s*lazy(?:Page)?\(\s*\(\)\s*=>\s*import\(\s*['"](\.[^'"]+)['"]\s*\)\s*\)/g;
  for (const [, name, spec] of entry.code.matchAll(lazyImport)) {
    components.set(name, { page: resolveImport(files, entry.file, spec), lazy: true });
  }
  return components;
}

// The index of the '>' that ends the opening tag at `start`: the first one outside any {…}.
function openingTagEnd(code, start) {
  let depth = 0;
  for (let k = start + '<Route'.length; k < code.length; k++) {
    if (code[k] === '{') depth++;
    else if (code[k] === '}') depth--;
    else if (code[k] === '>' && depth === 0) return k;
  }
  return code.length - 1;
}

// A <Route …> opening tag's path, page component (the last capitalised tag that isn't a wrapper) and guard.
function readRoute(element, inheritedGuard) {
  const role = /\brequiredRole\s*=\s*["']([^"']+)["']/.exec(element)?.[1];
  const components = [...element.matchAll(/<([A-Z][\w$]*)/g)]
    .map((match) => match[1])
    .filter((name) => name !== 'Route' && !WRAPPERS.has(name));
  return {
    path: /\bpath\s*=\s*["']([^"']+)["']/.exec(element)?.[1] ?? null,
    component: components.at(-1) ?? null,
    guard: /<ProtectedRoute\b/.test(element) ? (role ?? 'signed-in') : inheritedGuard,
  };
}

// The files `start` reaches through its imports, itself included.
function reachFrom(files, start) {
  const reached = new Set([start]);
  const queue = [start];
  while (queue.length) {
    for (const target of files.get(queue.shift()).imports) {
      if (reached.has(target)) continue;
      reached.add(target);
      queue.push(target);
    }
  }
  return reached;
}
