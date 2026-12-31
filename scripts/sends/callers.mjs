// Who calls a function of the pages, and with what: the function, and the objects that hold it, are followed wherever
// they go (a name, an import, a property, a prop, another function, what a function returns, a mutation's mutate).
// Each caller found is { at: 'file:line', call: the call when it's one, argsIn(env): [() => value] }.
// Area: platform
import { isCall, isMember, itemsOf, keyName, lazy } from './read.mjs';
import { bool, field, object } from './values.mjs';

const LIST_METHODS = new Set(['map', 'forEach', 'filter', 'some', 'every', 'find', 'flatMap']);
const PASSES_ON = new Set(['invalidateAfter']); // gives back the object it's given, its commands wrapped (queryCache.js)

export const place = (reader, path) => `${reader.project.fileOf(path)}:${path.node.loc.start.line}`;
const fresh = (ctx) => ({ env: new Map(), busy: ctx.busy, depth: ctx.depth + 1 });

export function callersOf(reader, fn, ctx) {
  const search = { reader, ctx, seen: new Set() };
  if (fn.isFunctionDeclaration()) return ofBinding(search, fn.parentPath.scope.getBinding(fn.node.id?.name), []);
  if (fn.isObjectMethod()) return intoObject(search, fn.parentPath, [keyName(fn)]);
  return flowsTo(search, fn, []);
}

/** The calls of the function that a name holds, wherever the name goes. */
export const callsOfBinding = (reader, binding, ctx) => ofBinding({ reader, ctx, seen: new Set() }, binding, []);

/** The calls of `value.name(…)`, where `value` is what the expression at `path` gives. */
export const callsOfMember = (reader, path, name, ctx) => flowsTo({ reader, ctx, seen: new Set() }, path, [name]);

// Every use of what a name holds, here and in the files that import it; `chain` is the property path still to take.
function ofBinding(search, binding, chain) {
  if (!binding) return [];
  const key = `${binding.identifier.start}:${search.reader.project.fileOf(binding.path)}:${chain.join('.')}`;
  if (search.seen.has(key)) return [];
  search.seen.add(key);
  const here = binding.referencePaths.map((ref) => ({ ref, chain }));
  return [...here, ...imported(search, binding, chain)].flatMap(({ ref, chain: left }) => usesOf(search, ref, left));
}

// What happens to the value at `path`: the next property of the chain is taken, the function is called, or it goes on.
function usesOf(search, path, chain) {
  const parent = path.parentPath;
  if (chain.length) {
    if (isMember(parent) && path.key === 'object' && keyName(parent) === chain[0]) {
      return usesOf(search, parent, chain.slice(1));
    }
  } else if (isCall(parent) && path.key === 'callee') return [callSite(search, parent)];
  else if (parent.isJSXOpeningElement() && path.key === 'name') return [tagSite(search, parent)];
  return flowsTo(search, path, chain);
}

// Where the value at `path` goes.
function flowsTo(search, path, chain) {
  const parent = path.parentPath;
  if (parent.isVariableDeclarator() && path.key === 'init') return named(search, parent.get('id'), chain);
  if (parent.isObjectProperty() && path.key === 'value') {
    return intoObject(search, parent.parentPath, [keyName(parent), ...chain]);
  }
  if (parent.isJSXExpressionContainer()) {
    return parent.parentPath.isJSXAttribute() ? ofProp(search, parent.parentPath, chain) : [];
  }
  if (parent.isExportDefaultDeclaration()) {
    return importsOf(search, search.reader.project.fileOf(path), ['default'], chain).flatMap((each) =>
      usesOf(search, each.ref, each.chain)
    );
  }
  if (isCall(parent) && path.listKey === 'arguments') return ofArgument(search, parent, path.key, chain);
  if (parent.isConditionalExpression() || parent.isLogicalExpression()) return flowsTo(search, parent, chain);
  if (parent.isReturnStatement()) return returned(search, path.getFunctionParent(), chain);
  return parent.isArrowFunctionExpression() && path.key === 'body' ? returned(search, parent, chain) : [];
}

// A function gives the value back: it goes wherever the function's calls go.
function returned(search, fn, chain) {
  if (search.seen.has(fn.node)) return [];
  search.seen.add(fn.node);
  return callersOf(search.reader, fn, search.ctx).flatMap((caller) =>
    caller.call ? usesOf(search, caller.call, chain) : []
  );
}

// The value is given a name, or taken apart: `const x = …` and `const { key: name } = …`.
function named(search, id, chain) {
  if (id.isIdentifier()) return ofBinding(search, id.scope.getBinding(id.node.name), chain);
  if (!id.isObjectPattern() || !chain.length) return [];
  const property = id.get('properties').find((each) => !each.isRestElement() && keyName(each) === chain[0]);
  const name = property?.node.value.name ?? property?.node.value.left?.name;
  return name ? ofBinding(search, id.scope.getBinding(name), chain.slice(1)) : [];
}

// The value is a property of an object written at `path`: follow the object.
function intoObject(search, path, chain) {
  const holder = path.parentPath;
  if (isCall(holder) && holder.node.callee.name === 'useMutation' && chain[0] === 'mutationFn') {
    return ['mutate', 'mutateAsync'].flatMap((method) => flowsTo(search, holder, [method]));
  }
  return usesOf(search, path, chain);
}

// The value is handed to another function: a list's method calls it with an item; else follow the parameter it fills.
function ofArgument(search, call, at, chain) {
  const { reader, ctx } = search;
  const callee = call.get('callee');
  if (PASSES_ON.has(callee.node.name) && at === 0) return flowsTo(search, call, chain);
  if (callee.node.name === 'useCallback' && at === 0) return flowsTo(search, call, chain);
  const inner = fresh(ctx);
  if (isMember(callee) && LIST_METHODS.has(keyName(callee)) && at === 0 && !chain.length) {
    const item = lazy(() => itemsOf(reader.read(callee.get('object'), inner)));
    return [{ at: place(reader, call), argsIn: () => [item] }];
  }
  const target = reader.read(callee, inner);
  if (target.t !== 'func') return [];
  const param = target.path.get('params')[at];
  if (!param) return [];
  return named(search, param.isAssignmentPattern() ? param.get('left') : param, chain);
}

// The value is a component's prop: follow the component's own name for it.
function ofProp(search, attribute, chain) {
  const tag = attribute.parentPath.node.name;
  // an element of the page (lowercase) calls its handlers with events, which are never a body
  if (tag.type !== 'JSXIdentifier' || !/^[A-Z]/.test(tag.name)) return [];
  const binding = attribute.scope.getBinding(tag.name);
  const component = binding && search.reader.binding(binding, fresh(search.ctx));
  const param = component?.t === 'func' ? component.path.get('params')[0] : null;
  if (!param) return [];
  return named(search, param, [attribute.node.name.name, ...chain]);
}

function callSite(search, call) {
  const { reader, ctx } = search;
  const argsIn = (env = new Map()) => {
    const inner = { ...fresh(ctx), env };
    return call.get('arguments').map((each) => lazy(() => reader.read(each, inner)));
  };
  return { at: place(reader, call), call, argsIn };
}

// `<Form name={…} />` calls Form with { name: … }.
function tagSite(search, opening) {
  const { reader, ctx } = search;
  const inner = fresh(ctx);
  const props = new Map();
  let open = null;
  for (const attribute of opening.get('attributes')) {
    if (attribute.isJSXSpreadAttribute()) {
      open = 'a spread of props';
      continue;
    }
    const value = attribute.get('value');
    const read = () => {
      if (!value.node) return bool(true);
      return reader.read(value.isJSXExpressionContainer() ? value.get('expression') : value, inner);
    };
    props.set(attribute.node.name.name, field(read));
  }
  const all = object(props, open);
  return { at: place(reader, opening), argsIn: () => [() => all] };
}

// The names under which a file exports this binding.
function exportedNames(program, binding) {
  const { name } = binding.identifier;
  const names = [];
  for (const statement of program.get('body')) {
    const { declaration, specifiers, source } = statement.node;
    if (statement.isExportDefaultDeclaration()) {
      if ((declaration.name ?? declaration.id?.name) === name) names.push('default');
    } else if (statement.isExportNamedDeclaration() && !source) {
      const declared = declaration ? Object.values(statement.get('declaration').getBindingIdentifiers()) : [];
      if (declared.includes(binding.identifier)) names.push(name);
      for (const each of specifiers) if (each.local.name === name) names.push(each.exported.name);
    }
  }
  return names;
}

// The references to it in the files that import it.
function imported(search, binding, chain) {
  if (!binding.scope.path.isProgram()) return [];
  const { project } = search.reader;
  const file = project.fileOf(binding.path);
  const names = exportedNames(project.load(file), binding);
  return names.length ? importsOf(search, file, names, chain) : [];
}

// Where files import these names of `file`: each reference, with the chain still to take (`* as x` adds the name).
function importsOf(search, file, names, chain) {
  const { project } = search.reader;
  const found = [];
  for (const importer of project.files.get(file).importers) {
    for (const statement of project.load(importer).get('body')) {
      if (!statement.isImportDeclaration() || project.target(importer, statement.node.source.value) !== file) continue;
      for (const specifier of statement.get('specifiers')) {
        const { referencePaths } = specifier.scope.getBinding(specifier.node.local.name);
        if (specifier.isImportNamespaceSpecifier()) {
          for (const name of names) found.push(...referencePaths.map((ref) => ({ ref, chain: [name, ...chain] })));
        } else {
          const name = specifier.isImportDefaultSpecifier() ? 'default' : specifier.node.imported.name;
          if (names.includes(name)) found.push(...referencePaths.map((ref) => ({ ref, chain })));
        }
      }
    }
  }
  return found;
}
