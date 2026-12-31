// What an expression can be, as far as the pages' code shows it: the values that scripts/sends/ works with. An object
// keeps the names of its fields, whether each is always there, and whether there may be more that the code doesn't show.
// Area: platform

export const unknown = (why) => ({ t: 'unknown', why });
export const NOTHING = { t: 'nothing' }; // null or undefined
export const SCALAR = { t: 'scalar' }; // a number or a string whose words don't matter
export const SELF = { t: 'self' }; // a value that is made from itself, such as a state's next one
export const text = (s) => ({ t: 'str', s });
export const bool = (v) => ({ t: 'bool', v });
export const list = (items) => ({ t: 'arr', items });
export const object = (fields = new Map(), open = null) => ({ t: 'obj', fields, open });
export const formData = () => ({ t: 'obj', fields: new Map(), open: null, form: true });
export const json = (of) => ({ t: 'json', of });
export const func = (path, ctx) => ({ t: 'func', path, ctx });

/** A field whose value is read only when a check looks at it; `maybe` says it isn't always there. */
export function field(read, maybe = false) {
  let value;
  return { maybe, get: () => (value ??= read()) };
}

export const alternatives = (value) => (value.t === 'union' ? value.alts : [value]);

const same = (a, b) =>
  a === b || (a.t === b.t && ((a.t === 'str' && a.s === b.s) || (a.t === 'unknown' && a.why === b.why)));

/** One value that can be any of these. */
export function union(values) {
  const alts = [];
  for (const value of values.flatMap(alternatives)) {
    if (!alts.some((other) => same(other, value))) alts.push(value);
  }
  const kept = alts.length > 1 ? alts.filter((value) => value.t !== 'self') : alts;
  if (!kept.length) return NOTHING;
  return kept.length === 1 ? kept[0] : { t: 'union', alts: kept };
}

const MOST = 12; // past this many shapes of one object, they're folded into one

/** `{ ...base, ...value }` for each base and each way the value can be. */
export function spread(bases, value) {
  const made = bases.flatMap((base) => alternatives(value).map((alt) => spreadOne(base, alt)));
  return made.length > MOST ? [fold(made)] : made;
}

function spreadOne(base, value) {
  if (value.t === 'self') return { ...base, self: true };
  if (['nothing', 'scalar', 'bool', 'str', 'func'].includes(value.t)) return base;
  if (value.t !== 'obj') return { ...base, open: base.open ?? `a spread of ${value.why ?? value.t}` };
  const fields = new Map([...base.fields, ...value.fields]);
  return { ...base, fields, open: base.open ?? value.open, self: base.self || value.self };
}

// Several shapes of one object as one: a field that not all of them have is a maybe.
function fold(objects) {
  const fields = new Map();
  for (const each of objects) {
    for (const [name, entry] of each.fields) {
      const everywhere = objects.every((other) => other.fields.has(name) && !other.fields.get(name).maybe);
      if (!fields.has(name)) fields.set(name, { maybe: !everywhere, get: entry.get });
    }
  }
  return object(fields, objects.find((each) => each.open)?.open ?? null);
}

/** Several ways an object can be, as one: every field that any of them has, and each of its values. */
export function merged(objects) {
  const fields = new Map();
  for (const each of objects) {
    for (const name of each.fields.keys()) {
      if (fields.has(name)) continue;
      const having = objects.filter((other) => other.fields.has(name));
      fields.set(
        name,
        field(() => union(having.map((other) => other.fields.get(name).get())))
      );
    }
  }
  return object(fields, objects.find((each) => each.open)?.open ?? null);
}

/** What `value.name` can be. */
export function member(value, name) {
  if (value.t === 'union') return union(value.alts.map((alt) => member(alt, name)));
  if (value.t === 'obj') {
    if (value.fields.has(name)) return value.fields.get(name).get();
    return value.open ? unknown(`a field of ${value.open}`) : NOTHING;
  }
  if (value.t === 'arr' && /^\d+$/.test(name)) return value.tuple?.[name] ?? value.items;
  if (value.t === 'nothing' || value.t === 'self') return NOTHING;
  return unknown(value.why ?? `a field of a ${value.t}`);
}
