// What a React state can be: its first value and what its setter is given. A change made from the state before it, like
// `{ ...before, name }`, adds its fields to the state; any other value is one more shape of it.
// Area: platform
import { alternatives, union } from './values.mjs';

export function fieldsAdded(first, later) {
  const ways = later.flatMap(alternatives);
  const changes = ways.filter((way) => way.t === 'obj' && way.self);
  const added = new Map();
  for (const change of changes) {
    for (const [name, entry] of change.fields) {
      if (!added.has(name)) added.set(name, { maybe: true, get: entry.get });
    }
  }
  const whole = [first, ...ways.filter((way) => !changes.includes(way))].flatMap(alternatives);
  const open = changes.find((change) => change.open)?.open ?? null;
  return union(
    whole.map((way) =>
      way.t === 'obj' ? { ...way, fields: new Map([...added, ...way.fields]), open: way.open ?? open } : way
    )
  );
}
