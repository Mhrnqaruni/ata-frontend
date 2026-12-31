// Reads an expression of the pages' code into a value (values.mjs): follows a name to where its value is made, into the
// functions that make it and across imports, and a parameter to everyone who calls its function (callers.mjs).
// Area: platform
import { describe, readCall, readNew } from './calls.mjs';
import { changed } from './changes.mjs';
import { callersOf, callsOfBinding } from './callers.mjs';
import { fieldsAdded } from './state.mjs';
import {
  NOTHING,
  SCALAR,
  SELF,
  alternatives,
  bool,
  field,
  func,
  list,
  member,
  object,
  spread,
  text,
  union,
  unknown,
} from './values.mjs';

const DEEPEST = 24; // a longer chain of names and calls than this is given up

export const isCall = (path) => path.isCallExpression() || path.isOptionalCallExpression();
export const isMember = (path) => path.isMemberExpression() || path.isOptionalMemberExpression();
export const start = () => ({ env: new Map(), busy: new Set(), depth: 0 });
export const lazy = (read) => {
  let value;
  return () => (value ??= read());
};
export const itemsOf = (value) =>
  union(alternatives(value).map((alt) => (alt.t === 'arr' ? alt.items : unknown('an item of a list'))));

/** The name a property or method is written with, or null when the code computes it. */
export function keyName(path) {
  const key = path.node.key ?? path.node.property;
  if (path.node.computed) return key.type === 'StringLiteral' || key.type === 'NumericLiteral' ? `${key.value}` : null;
  return key.name ?? `${key.value}`;
}

export function createReader(project) {
  const reader = { project };
  const read = (path, ctx) => {
    if (!path?.node) return NOTHING;
    if (ctx.depth > DEEPEST) return unknown('a chain too long to follow');
    const reading = READERS[path.node.type];
    return reading ? reading(reader, path, ctx) : unknown(`a ${path.node.type}`);
  };
  Object.assign(reader, {
    read,
    exported: (file, name, ctx) => readExport(reader, file, name, ctx),
    binding: (binding, ctx) => readBinding(reader, binding, ctx),
    call: (fn, args, ctx) => callFunction(reader, fn, args, ctx),
    returns: (path, ctx) => returnsOf(reader, path, ctx),
    bind: (params, args, env, ctx) => bind(reader, params, args, env, ctx),
  });
  return reader;
}

const READERS = {
  Identifier: (reader, path, ctx) => {
    const { name } = path.node;
    if (name === 'undefined') return NOTHING;
    const binding = path.scope.getBinding(name);
    return binding ? readBinding(reader, binding, ctx) : unknown(`the global ${name}`);
  },
  StringLiteral: (_reader, path) => text(path.node.value),
  NumericLiteral: () => SCALAR,
  BooleanLiteral: (_reader, path) => bool(path.node.value),
  NullLiteral: () => NOTHING,
  TemplateLiteral: readTemplate,
  ObjectExpression: readObject,
  ArrayExpression: (reader, path, ctx) => {
    const elements = path.get('elements').filter((each) => each.node);
    const values = elements.map((each) =>
      each.isSpreadElement() ? itemsOf(reader.read(each.get('argument'), ctx)) : reader.read(each, ctx)
    );
    // a list written out in full also keeps each place, for `const [method, path] = route(id)`
    const written = !elements.some((each) => each.isSpreadElement());
    return written ? { ...list(union(values)), tuple: values } : list(union(values));
  },
  ConditionalExpression: (reader, path, ctx) => {
    const test = reader.read(path.get('test'), ctx);
    if (test.t === 'bool') return reader.read(path.get(test.v ? 'consequent' : 'alternate'), ctx);
    return union([reader.read(path.get('consequent'), ctx), reader.read(path.get('alternate'), ctx)]);
  },
  LogicalExpression: (reader, path, ctx) => {
    const right = reader.read(path.get('right'), ctx);
    if (path.node.operator === '&&') return union([NOTHING, right]);
    return union([reader.read(path.get('left'), ctx), right]);
  },
  BinaryExpression: (reader, path, ctx) => {
    if (path.node.operator !== '+') return SCALAR;
    const [left, right] = ['left', 'right'].map((side) => reader.read(path.get(side), ctx));
    return left.t === 'str' || right.t === 'str' ? text(`${left.s ?? '{}'}${right.s ?? '{}'}`) : SCALAR;
  },
  UnaryExpression: (reader, path, ctx) => {
    if (path.node.operator === 'void') return NOTHING;
    if (path.node.operator !== '!') return SCALAR;
    const value = reader.read(path.get('argument'), ctx);
    return value.t === 'bool' ? bool(!value.v) : SCALAR;
  },
  AwaitExpression: (reader, path, ctx) => reader.read(path.get('argument'), ctx),
  SequenceExpression: (reader, path, ctx) => reader.read(path.get('expressions').at(-1), ctx),
  AssignmentExpression: (reader, path, ctx) => reader.read(path.get('right'), ctx),
  MemberExpression: readMember,
  OptionalMemberExpression: readMember,
  CallExpression: readCall,
  OptionalCallExpression: readCall,
  NewExpression: readNew,
  ArrowFunctionExpression: (_reader, path, ctx) => func(path, ctx),
  FunctionExpression: (_reader, path, ctx) => func(path, ctx),
};

function readTemplate(reader, path, ctx) {
  const { quasis } = path.node;
  let ways = [quasis[0].value.raw];
  path.get('expressions').forEach((expression, at) => {
    const words = alternatives(reader.read(expression, ctx)).map((value) => (value.t === 'str' ? value.s : '{}'));
    ways = [...new Set(ways.flatMap((head) => words.map((word) => `${head}${word}${quasis[at + 1].value.raw}`)))];
    if (ways.length > 8) ways = [`${ways[0]}`];
  });
  return union(ways.map(text));
}

function readObject(reader, path, ctx) {
  let shapes = [object()];
  for (const property of path.get('properties')) {
    if (property.isSpreadElement()) {
      shapes = spread(shapes, reader.read(property.get('argument'), ctx));
      continue;
    }
    const name = keyName(property);
    if (name === null) {
      shapes = shapes.map((shape) => ({ ...shape, open: shape.open ?? 'a computed name' }));
      continue;
    }
    const entry = field(() =>
      property.isObjectMethod() ? func(property, ctx) : reader.read(property.get('value'), ctx)
    );
    shapes = shapes.map((shape) => ({ ...shape, fields: new Map(shape.fields).set(name, entry) }));
  }
  return union(shapes);
}

function readMember(reader, path, ctx) {
  const space = namespaceOf(reader, path.get('object'));
  let name = keyName(path);
  if (space && name !== null) return readExport(reader, space, name, ctx);
  if (name === null) {
    const key = reader.read(path.get('property'), ctx);
    name = key.t === 'str' && !key.s.includes('{}') ? key.s : '[any]';
  }
  const owner = reader.read(path.get('object'), ctx);
  if (name === '[any]') return itemsOf(owner);
  return member(owner, name);
}

function callFunction(reader, fn, args, ctx) {
  if (ctx.depth > DEEPEST || ctx.busy.has(fn.path.node)) return SELF;
  const env = new Map(fn.ctx.env);
  const inner = { env, busy: new Set(ctx.busy).add(fn.path.node), depth: ctx.depth + 1 };
  bind(reader, fn.path.get('params'), args, env, inner);
  return returnsOf(reader, fn.path, inner);
}

// Everything a function returns, one way or another.
function returnsOf(reader, path, ctx) {
  if (path.isIdentifier()) {
    const value = reader.read(path, ctx);
    return value.t === 'func' ? callFunction(reader, value, [], ctx) : unknown('what a function gives');
  }
  const body = path.get('body');
  if (!body.isBlockStatement()) return reader.read(body, ctx);
  const found = [];
  body.traverse({
    Function: (inner) => inner.skip(),
    ReturnStatement: (at) => {
      if (at.node.argument) found.push(at.get('argument'));
    },
  });
  return union(found.map((each) => reader.read(each, ctx)));
}

// Gives each name in a function's parameters its value, through defaults and destructuring.
function bind(reader, params, args, env, ctx) {
  params.forEach((param, at) => {
    if (param.isRestElement()) {
      const rest = lazy(() => list(union(args.slice(at).map((each) => each()))));
      assign(reader, param.get('argument'), rest, env, ctx);
    } else assign(reader, param, args[at] ?? (() => NOTHING), env, ctx);
  });
}

function assign(reader, pattern, value, env, ctx) {
  if (pattern.isIdentifier()) env.set(pattern.node, value);
  else if (pattern.isAssignmentPattern()) {
    const filled = lazy(() => {
      const ways = alternatives(value());
      if (!ways.some((way) => way.t === 'nothing')) return value();
      return union([...ways.filter((way) => way.t !== 'nothing'), reader.read(pattern.get('right'), ctx)]);
    });
    assign(reader, pattern.get('left'), filled, env, ctx);
  } else if (pattern.isObjectPattern()) assignObject(reader, pattern, value, env, ctx);
  else if (pattern.isArrayPattern()) {
    pattern.get('elements').forEach((element, at) => {
      if (element.node)
        assign(
          reader,
          element,
          lazy(() => member(value(), `${at}`)),
          env,
          ctx
        );
    });
  }
}

function assignObject(reader, pattern, value, env, ctx) {
  const taken = pattern.get('properties').filter((each) => !each.isRestElement());
  const names = new Set(taken.map(keyName));
  for (const property of pattern.get('properties')) {
    if (property.isRestElement()) {
      const rest = lazy(() =>
        union(
          alternatives(value()).map((way) =>
            way.t === 'obj' ? { ...way, fields: new Map([...way.fields].filter(([name]) => !names.has(name))) } : way
          )
        )
      );
      assign(reader, property.get('argument'), rest, env, ctx);
    } else {
      const got = lazy(() => member(value(), keyName(property)));
      assign(reader, property.get('value'), got, env, ctx);
    }
  }
}

function readBinding(reader, binding, ctx) {
  const id = binding.identifier;
  if (ctx.busy.has(id)) return SELF;
  const inner = { ...ctx, busy: new Set(ctx.busy).add(id), depth: ctx.depth + 1 };
  if (binding.kind === 'module') return readImport(reader, binding, inner);
  const bound = ctx.env.get(id);
  let value;
  if (bound) value = bound();
  else if (binding.kind === 'param') value = readParam(reader, binding, inner);
  else value = readDeclared(reader, binding, inner);
  return changed(reader, binding, value, inner);
}

function readImport(reader, binding, ctx) {
  const specifier = binding.path;
  const spec = specifier.parentPath.node.source.value;
  const file = importedFile(reader, specifier);
  if (!file) return unknown(`the package ${spec}`);
  if (specifier.isImportNamespaceSpecifier()) return unknown(`all of ${file}`);
  return readExport(reader, file, specifier.isImportDefaultSpecifier() ? 'default' : specifier.node.imported.name, ctx);
}

const importedFile = (reader, specifier) =>
  reader.project.target(reader.project.fileOf(specifier), specifier.parentPath.node.source.value);

// The file that `owner` stands for, when it's `import * as owner from …`.
function namespaceOf(reader, owner) {
  const binding = owner.isIdentifier() ? owner.scope.getBinding(owner.node.name) : null;
  return binding?.path.isImportNamespaceSpecifier() ? importedFile(reader, binding.path) : null;
}

function readExport(reader, file, name, ctx) {
  const found = reader.project.exportOf(file, name);
  if (!found) return unknown(`what ${file} exports as ${name}`);
  const fresh = { ...ctx, env: new Map() };
  return found.binding ? readBinding(reader, found.binding, fresh) : reader.read(found.expression, fresh);
}

// A parameter is whatever anyone who calls the function gives it.
function readParam(reader, binding, ctx) {
  const fn = binding.scope.path;
  const params = fn.get('params');
  const sites = callersOf(reader, fn, ctx);
  if (!sites.length) {
    const where = `${reader.project.fileOf(fn)}:${binding.identifier.loc.start.line}`;
    return unknown(`a parameter (${binding.identifier.name}, ${where}) whose callers can't be seen`);
  }
  return union(
    sites.map((site) => {
      const env = new Map();
      bind(reader, params, site.argsIn(), env, ctx);
      return env.get(binding.identifier)?.() ?? NOTHING;
    })
  );
}

function readDeclared(reader, binding, ctx) {
  const at = binding.path;
  if (at.isFunctionDeclaration()) return func(at, ctx);
  if (!at.isVariableDeclarator()) return unknown(`a ${at.type}`);
  const id = at.get('id');
  const init = at.get('init');
  if (id.isArrayPattern() && isStateCall(init)) return stateOf(reader, at, binding, ctx);
  const loop = at.parentPath.parentPath;
  let value;
  if (loop.isForOfStatement() && loop.node.left === at.parentPath.node) {
    value = itemsOf(reader.read(loop.get('right'), ctx));
  } else value = init.node ? reader.read(init, ctx) : NOTHING;
  if (!id.isIdentifier()) {
    const env = new Map();
    const whole = value;
    assign(reader, id, () => whole, env, ctx);
    value = env.get(binding.identifier)?.() ?? unknown('a part of a pattern');
  }
  const later = binding.constantViolations.filter((change) => change.isAssignmentExpression());
  return later.length ? union([value, ...later.map((change) => reader.read(change.get('right'), ctx))]) : value;
}

const isStateCall = (init) =>
  init.node && isCall(init) && ['useState', 'React.useState'].includes(describe(init.get('callee')));

// A state is what it starts as and what its setter is given; a change like `{ ...before, name }` adds its fields to the
// state instead of being one more shape of it.
function stateOf(reader, at, binding, ctx) {
  const [shown, setter] = at.get('id').get('elements');
  if (!shown?.node || binding.identifier !== shown.node) return unknown('a state setter');
  const init = at.get('init').get('arguments')[0];
  let first = NOTHING;
  if (init) first = init.isFunction() ? reader.returns(init, ctx) : reader.read(init, ctx);
  const sites = setter?.node ? callsOfBinding(reader, at.scope.getBinding(setter.node.name), ctx) : [];
  const later = sites.map((site) => {
    const value = site.argsIn()[0]?.() ?? NOTHING;
    return value.t === 'func' ? callFunction(reader, value, [() => SELF], ctx) : value;
  });
  return fieldsAdded(first, later);
}
