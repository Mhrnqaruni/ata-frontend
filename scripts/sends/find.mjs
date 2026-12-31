// Finds every place where the pages send something to the server, and what it can be: the method, the address and the
// body. A send inside a function that takes them as parameters counts once for each of the function's callers.
// Area: platform
import { callersOf, callsOfMember, place } from './callers.mjs';
import { openProject } from './project.mjs';
import { createReader, isCall, isMember, keyName, start } from './read.mjs';
import { alternatives, member, union } from './values.mjs';

const OUTWARD = 3; // how many functions out a send's values are followed one caller at a time
const MAY_SEND = /\.(post|put|patch|request)\b|\bfetch\(|sendBeacon|\.delete\(/;
const SENDS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const CLIENT = 'src/services/api.js';

/**
 * Every send under `root`: { at, via, fn, method, urls, body }, where `body` is a value of values.mjs. A service's command
 * that nothing names is listed as { at, fn, unused: true }.
 */
export function readSends(root) {
  const project = openProject(root);
  const reader = createReader(project);
  const sends = [];
  const visit = (path) => {
    const site = siteOf(reader, path);
    if (site) sends.push(...expand(reader, site));
  };
  for (const [file, entry] of project.files) {
    if (/\.(js|jsx)$/.test(file) && MAY_SEND.test(entry.text)) {
      project.load(file).traverse({ CallExpression: visit, OptionalCallExpression: visit });
    }
  }
  return sends;
}

// What a call sends, as the paths that say so: { method } or { verb } (a path to read), url, body or options.
function siteOf(reader, path) {
  const callee = path.get('callee');
  const args = path.get('arguments');
  if (callee.isIdentifier({ name: 'fetch' }) && !path.scope.getBinding('fetch')) {
    return args[1] ? { path, url: args[0], options: args[1] } : null;
  }
  if (!isMember(callee)) return null;
  const name = keyName(callee);
  if (name === 'sendBeacon') return { path, method: 'POST', url: args[0], body: args[1] };
  if (!isClient(reader, callee.get('object'))) return null;
  if (name === 'post' || name === 'put' || name === 'patch') {
    return { path, method: name.toUpperCase(), url: args[0], body: args[1] };
  }
  if (name === 'delete') return args[1] ? { path, method: 'DELETE', url: args[0], options: args[1] } : null;
  return name === 'request' ? { path, options: args[0] } : null;
}

// The shared client of src/services/api.js, or one made with axios.create().
function isClient(reader, owner) {
  if (!owner.isIdentifier()) return false;
  const binding = owner.scope.getBinding(owner.node.name);
  if (!binding) return false;
  if (binding.kind === 'module') {
    const spec = binding.path.parentPath.node.source.value;
    const file = reader.project.target(reader.project.fileOf(binding.path), spec);
    return file === CLIENT && binding.path.isImportDefaultSpecifier();
  }
  const init = binding.path.isVariableDeclarator() ? binding.path.get('init') : null;
  return Boolean(init?.node && isCall(init) && init.node.callee.property?.name === 'create');
}

function expand(reader, site) {
  const exprs = [site.url, site.body, site.options].filter(Boolean);
  const made = contexts(reader, site.path, exprs, 0);
  if (!made.length) return [{ at: place(reader, site.path), fn: nameOf(site.path), unused: true }];
  return made.flatMap(({ env, via }) => evaluate(reader, site, { ...start(), env }, via));
}

// The ways `exprs`, written at `path`, can be read: once for each caller of the function whose parameters they're made
// from, so that an address and its body stay together.
function contexts(reader, path, exprs, depth) {
  const fn = depth < OUTWARD ? dependsOn(path, exprs) : null;
  const made = fn ? (ofHook(reader, fn) ?? ofCallers(reader, fn, depth)) : [];
  if (made.length) return made;
  // a service's command that nothing names can't be sent: it's checked from the day a page calls it
  return fn && isUnused(reader, fn) ? [] : [{ env: new Map(), via: null }];
}

// Whether the command is named nowhere: not in its own file nor in any that imports it, as `.name` or taken apart.
function isUnused(reader, fn) {
  const property = fn.isObjectMethod() ? fn : fn.parentPath;
  if (!property.isObjectMethod() && !property.isObjectProperty()) return false;
  const name = property.node.key.name;
  const named = new RegExp(`\\.\\s*${name}\\b|(const|let|import)\\s*\\{[^}]*\\b${name}\\b`);
  const { files } = reader.project;
  const file = reader.project.fileOf(fn);
  return ![file, ...files.get(file).importers].some((each) => named.test(files.get(each).code));
}

function ofCallers(reader, fn, depth) {
  return callersOf(reader, fn, start()).flatMap((caller) => {
    const outer = caller.call
      ? contexts(reader, caller.call, caller.call.get('arguments'), depth + 1)
      : [{ env: new Map() }];
    return outer.map(({ env: before }) => {
      const env = new Map(before);
      reader.bind(fn.get('params'), caller.argsIn(new Map(before)), env, { ...start(), env });
      return { env, via: caller.at };
    });
  });
}

// A mutationFn in a hook that returns its mutation: each maker of the hook goes with the `mutate` calls on what it got,
// so that one hook's address never meets another's body.
function ofHook(reader, fn) {
  const call = fn.parentPath.isObjectProperty() && fn.parentPath.node.key.name === 'mutationFn';
  const mutation = call ? fn.parentPath.parentPath.parentPath : null;
  if (!mutation || !isCall(mutation) || !mutation.parentPath.isReturnStatement()) return null;
  const hook = mutation.getFunctionParent();
  return callersOf(reader, hook, start()).flatMap((maker) => {
    if (!maker.call) return [];
    const sites = ['mutate', 'mutateAsync'].flatMap((name) => callsOfMember(reader, maker.call, name, start()));
    return sites.map((site) => {
      const env = new Map();
      reader.bind(hook.get('params'), maker.argsIn(), env, { ...start(), env });
      reader.bind(fn.get('params'), site.argsIn(), env, { ...start(), env });
      return { env, via: site.at };
    });
  });
}

// The innermost function around `path` whose parameters the expressions are made from.
function dependsOn(path, exprs) {
  const around = [];
  for (let at = path.getFunctionParent(); at; at = at.getFunctionParent()) around.push(at);
  const used = new Set();
  const seen = new Set();
  const look = (path) => {
    if (!path?.node) return;
    const visit = (name) => {
      const binding = name.scope.getBinding(name.node.name);
      if (!binding || seen.has(binding)) return;
      seen.add(binding);
      if (binding.kind === 'param') used.add(binding.scope.path.node);
      else if (
        binding.path.isVariableDeclarator() &&
        around.some((fn) => fn.scope === binding.scope.getFunctionParent())
      ) {
        look(binding.path.get('init'));
        for (const ref of binding.referencePaths) filled(ref).forEach(look);
      }
    };
    if (path.isIdentifier()) visit(path);
    else path.traverse({ ReferencedIdentifier: visit });
  };
  exprs.forEach(look);
  return around.find((fn) => used.has(fn.node)) ?? null;
}

// What a later line puts into a local value: `form.append(name, …)` or `body.name = …`.
function filled(ref) {
  const access = ref.parentPath;
  if (!isMember(access) || ref.key !== 'object') return [];
  const use = access.parentPath;
  if (use.isAssignmentExpression() && access.key === 'left') return [use.get('right')];
  return isCall(use) && access.key === 'callee' ? use.get('arguments') : [];
}

// Whether the branch the send sits in can be taken with these values: `edit ? api.patch(…) : api.put(…)`.
function reachable(reader, path, ctx) {
  for (let at = path; at.parentPath && !at.isFunction(); at = at.parentPath) {
    const parent = at.parentPath;
    if (!parent.isConditionalExpression() && !parent.isIfStatement()) continue;
    if (at.key !== 'consequent' && at.key !== 'alternate') continue;
    const test = reader.read(parent.get('test'), ctx);
    if (test.t === 'bool' && test.v !== (at.key === 'consequent')) return false;
  }
  return true;
}

function evaluate(reader, site, ctx, via) {
  if (!reachable(reader, site.path, ctx)) return [];
  const read = (path) => (path?.node ? reader.read(path, ctx) : { t: 'nothing' });
  let { method } = site;
  let url = site.url ? read(site.url) : null;
  let body = read(site.body);
  if (site.options) {
    const options = read(site.options);
    const given = member(options, 'method');
    method ??= given.t === 'str' ? given.s.toUpperCase() : given.t === 'nothing' ? 'GET' : null;
    url ??= member(options, 'url');
    body = union(
      [member(options, 'data'), member(options, 'body')].filter((each, at, all) => at === 0 || each !== all[0])
    );
    body = union(alternatives(body).filter((each, _at, all) => all.length === 1 || each.t !== 'nothing'));
  }
  if (method && !SENDS.has(method)) return [];
  const given = alternatives(url);
  const urls = given
    .filter((each) => given.length === 1 || each.t !== 'nothing')
    .map((each) => (each.t === 'str' ? each.s : null));
  const at = place(reader, site.path);
  return [{ at, via, fn: nameOf(site.path), method, urls, body }];
}

// The name of the function a send is written in, for the report: it stays when lines move.
function nameOf(path) {
  for (let at = path.getFunctionParent(); at; at = at.getFunctionParent()) {
    const name =
      at.node.id?.name ??
      (at.parentPath.isVariableDeclarator() ? at.parentPath.node.id.name : null) ??
      (at.parentPath.isObjectProperty() ? at.parentPath.node.key.name : null) ??
      (at.isObjectMethod() ? at.node.key.name : null);
    if (name) return name;
  }
  return '(file)';
}
