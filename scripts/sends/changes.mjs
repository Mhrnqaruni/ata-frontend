// What is done to a value after it's made: a field set on it, `form.append(…)`, `list.push(…)`, also by a function it's
// handed to. A change behind an `if` or in a loop adds a field that isn't always there.
// Area: platform
import { isCall, isMember, keyName, lazy } from './read.mjs';
import { alternatives, field, list, object, union } from './values.mjs';

/** `value` with everything that's done to the name `binding` added. */
export function changed(reader, binding, value, ctx) {
  const found = changesOf(reader, binding, ctx, new Set());
  if (!found.added.size && !found.pushed.length && !found.open) return value;
  return union(alternatives(value).map((way) => withChanges(way, found)));
}

function withChanges(way, { added, pushed, open }) {
  if (way.t === 'arr' && pushed.length) return list(union([way.items, ...pushed.map((read) => read())]));
  if (way.t !== 'obj') return way;
  return { ...way, fields: new Map([...way.fields, ...added]), open: way.open ?? open };
}

function changesOf(reader, binding, ctx, seen, from = '') {
  const found = { added: new Map(), pushed: [], open: null };
  const key = `${from}/${reader.project.fileOf(binding.path)}:${binding.identifier.start}`;
  if (seen.has(key)) return found;
  seen.add(key);
  for (const use of binding.referencePaths) {
    const parent = use.parentPath;
    if (isMember(parent) && use.key === 'object') memberChange(reader, binding, parent, ctx, found);
    else if (isCall(parent) && use.listKey === 'arguments') handedOn(reader, parent, use.key, ctx, seen, found);
  }
  return found;
}

// `x.name = …`, `x[name] = …`, `x.append(name, …)`, `x.set(name, …)` and `x.push(…)`.
function memberChange(reader, binding, access, ctx, found) {
  const use = access.parentPath;
  const name = keyName(access);
  if (use.isAssignmentExpression() && access.key === 'left') {
    add(found, name, () => reader.read(use.get('right'), ctx), conditional(use, binding));
    return;
  }
  if (!isCall(use) || access.key !== 'callee') return;
  const args = use.get('arguments');
  if ((name === 'append' || name === 'set') && args.length >= 2) {
    const keys = alternatives(reader.read(args[0], ctx));
    // a name with a computed part stays, as `student_{}_files`; a wholly computed one can't be checked
    const known = keys.every((key) => key.t === 'str' && key.s !== '{}') ? keys.map((key) => key.s) : [null];
    const maybe = conditional(use, binding) || known.length > 1;
    for (const key of known) add(found, key, () => reader.read(args[1], ctx), maybe);
  } else if (name === 'push' && args.length) found.pushed.push(lazy(() => reader.read(args[0], ctx)));
}

function add(found, name, read, maybe) {
  if (name === null) found.open = 'a field with a computed name';
  else {
    const before = found.added.get(name);
    found.added.set(name, field(read, before ? before.maybe && maybe : maybe));
  }
}

// The value handed to a function that fills it, like `addSpace(form)`, or `Object.assign(x, more)`.
function handedOn(reader, call, at, ctx, seen, found) {
  const callee = call.get('callee');
  if (isMember(callee) && callee.node.object.name === 'Object' && keyName(callee) === 'assign' && at === 0) {
    for (const source of call.get('arguments').slice(1)) {
      const more = reader.read(source, ctx);
      for (const way of alternatives(more.t === 'obj' || more.t === 'union' ? more : object(new Map(), 'assign'))) {
        if (way.t !== 'obj') continue;
        for (const [name, entry] of way.fields) found.added.set(name, entry);
        found.open ??= way.open;
      }
    }
    return;
  }
  if (!callee.isIdentifier()) return;
  const target = reader.read(callee, ctx);
  if (target.t !== 'func') return;
  const params = target.path.get('params');
  if (!params[at]?.isIdentifier()) return;
  // read with what this call gives it, so that `add(form, 'keys', files)` adds `keys`
  const env = new Map(target.ctx.env);
  const inner = { env, busy: ctx.busy, depth: ctx.depth + 1 };
  const args = call.get('arguments').map((each) => lazy(() => reader.read(each, ctx)));
  reader.bind(params, args, env, inner);
  const filled = target.path.scope.getBinding(params[at].node.name);
  const inside = changesOf(reader, filled, inner, seen, `${call.node.start}`);
  for (const [name, entry] of inside.added) found.added.set(name, entry);
  found.pushed.push(...inside.pushed);
  found.open ??= inside.open;
}

// Whether a change may not happen: it sits behind a condition, in a loop or in a callback.
function conditional(path, binding) {
  for (let at = path; at && at.node !== binding.scope.path.node; at = at.parentPath) {
    if (at.isIfStatement() || at.isConditionalExpression() || at.isLogicalExpression()) return true;
    if (at.isSwitchCase() || at.isLoop() || at.isFunction() || at.isCatchClause()) return true;
  }
  return false;
}
