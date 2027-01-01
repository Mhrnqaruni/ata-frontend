// The calls whose meaning is known without reading them (JSON, Object, the list and text methods, React's hooks), and
// every other call, which is read through the function it names.
// Area: platform
import { isMember, itemsOf, keyName, lazy } from './read.mjs';
import {
  NOTHING,
  SCALAR,
  alternatives,
  field,
  formData,
  json,
  list,
  object,
  spread,
  text,
  union,
  unknown,
} from './values.mjs';

export function readNew(reader, path, ctx) {
  const { name } = path.node.callee;
  if (name === 'FormData') return formData();
  if (name !== 'URLSearchParams') return unknown(`a new ${name}`);
  const given = path.get('arguments')[0];
  if (!given) return formData();
  return union(alternatives(reader.read(given, ctx)).map((value) => ({ ...value, form: true })));
}

const KEEPS = new Set(['filter', 'slice', 'sort', 'toSorted', 'reverse', 'concat', 'flat']);
const PLAIN = new Set([
  'join',
  'trim',
  'toString',
  'toLowerCase',
  'toUpperCase',
  'replace',
  'includes',
  'indexOf',
  'some',
  'every',
  'startsWith',
  'endsWith',
  'toISOString',
  'toFixed',
  'padStart',
]);

export function readCall(reader, path, ctx) {
  const callee = path.get('callee');
  const args = path.get('arguments');
  const arg = (at) => (args[at] ? reader.read(args[at], ctx) : NOTHING);
  const thunks = () => args.map((each) => lazy(() => reader.read(each, ctx)));
  if (isMember(callee)) {
    const found = methodCall(reader, callee, args, arg, ctx);
    if (found) return found;
  } else if (callee.isIdentifier()) {
    const found = plainCall(reader, callee, args, arg, ctx);
    if (found) return found;
  }
  const ways = alternatives(reader.read(callee, ctx));
  const functions = ways.filter((each) => each.t === 'func');
  if (!functions.length) return unknown(`what ${describe(callee)}() gives`);
  return union(functions.map((each) => reader.call(each, thunks(), ctx)));
}

// Calls of a method whose meaning is known without reading it: JSON, Object and the list and text methods.
function methodCall(reader, callee, args, arg, ctx) {
  const owner = callee.get('object');
  const name = keyName(callee);
  if (owner.isIdentifier() && !owner.scope.getBinding(owner.node.name)) {
    const global = `${owner.node.name}.${name}`;
    if (global === 'JSON.stringify') return json(arg(0));
    if (global === 'JSON.parse') {
      return union(alternatives(arg(0)).map((way) => (way.t === 'json' ? way.of : unknown('what JSON.parse() gives'))));
    }
    if (global === 'Object.fromEntries') return object(new Map(), 'Object.fromEntries');
    if (global === 'Object.assign') {
      return union(args.slice(1).reduce((shapes, _each, at) => spread(shapes, arg(at + 1)), alternatives(arg(0))));
    }
    if (owner.node.name === 'Math') return SCALAR;
    if (owner.node.name === 'Object' || owner.node.name === 'Array') return list(unknown(`${global}()`));
  }
  if (name === 'map') {
    const make = arg(0);
    const item = lazy(() => itemsOf(reader.read(owner, ctx)));
    return list(make.t === 'func' ? reader.call(make, [item], ctx) : unknown('a list made by another'));
  }
  if (name === 'find') return itemsOf(reader.read(owner, ctx));
  if (KEEPS.has(name)) return reader.read(owner, ctx);
  if (name === 'split') return list(SCALAR);
  return PLAIN.has(name) ? SCALAR : null;
}

// React's hooks and the plain global functions.
function plainCall(reader, callee, args, arg, ctx) {
  const { name } = callee.node;
  if (name === 'useMemo' && args[0]) return reader.returns(args[0], ctx);
  if (name === 'useCallback') return arg(0);
  if (name === 'useRef') return object(new Map([['current', field(() => arg(0))]]));
  if (callee.scope.getBinding(name)) return null;
  if (name === 'encodeURIComponent') return text('{}');
  return ['String', 'Number', 'Boolean', 'parseInt', 'parseFloat'].includes(name) ? SCALAR : null;
}

export const describe = (path) =>
  path.isIdentifier()
    ? path.node.name
    : isMember(path)
      ? `${describe(path.get('object'))}.${keyName(path) ?? '[…]'}`
      : 'a function';
