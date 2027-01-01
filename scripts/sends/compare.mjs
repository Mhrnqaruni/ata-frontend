// Holds what the pages send (find.mjs) against the server's forms (docs/maps/FORMS.json) and names every fault: a field
// the server refuses or throws away, a required one that's never sent, and each send whose fields the code can't show.
// Area: platform
import { alternatives, list, member, merged, union } from './values.mjs';

const REFUSES = 'which the server refuses: the whole request fails with 422';
const THROWS = 'which the server does not know and throws away';

/** { faults: [text], unread: Map(key → why), matched: how many sends have a form to hold them against }. */
export function compare(sends, forms) {
  const report = { faults: new Set(), unread: new Map(), matched: 0, shapes: forms.shapes };
  for (const send of sends.filter((each) => !each.unused)) {
    for (const url of send.urls) checkSend(report, send, url, forms.operations);
  }
  return { faults: [...report.faults].sort(), unread: report.unread, matched: report.matched };
}

const fileOf = (send) => send.at.replace(/:\d+$/, '');

function checkSend(report, send, url, operations) {
  const found = url === null || !send.method ? [] : match(operations, send.method, url);
  const key = `${fileOf(send)} ${send.fn} ${send.method ?? '?'} ${found[0]?.path ?? url ?? '?'}`;
  if (!found.length) {
    report.unread.set(key, 'the address matches no operation of the server');
    return;
  }
  report.matched += 1;
  const body = asOne(send.body);
  for (const { path, form } of found) {
    const where = `${send.method} ${path}  ${send.at}${send.via ? ` (from ${send.via})` : ''}`;
    for (const way of alternatives(body)) checkBody(report, { where, key }, way, form);
  }
}

// The ways a value can be, the objects and the lists each made into one: a field is missing only when no way sends it.
function asOne(value) {
  if (value.t !== 'union') return value;
  const ways = value.alts.filter((way) => way.t !== 'nothing' && way.t !== 'self');
  if (!ways.length) return value.alts[0];
  const objects = ways.filter((way) => way.t === 'obj');
  const lists = ways.filter((way) => way.t === 'arr');
  const rest = ways.filter((way) => !objects.includes(way) && !lists.includes(way));
  const one = objects.length > 1 ? [{ ...merged(objects), form: objects[0].form }] : objects;
  const items = lists.length > 1 ? [list(union(lists.map((each) => each.items)))] : lists;
  return union([...one, ...items, ...rest]);
}

// The operations an address can mean: each `{}` of the page stands for one part of the server's path.
function match(operations, method, url) {
  const parts = url
    .split('?')[0]
    .replace(/^\{\}(?=\/api\/)/, '')
    .split('/');
  const scored = [];
  for (const [name, form] of Object.entries(operations)) {
    const [verb, path] = name.split(' ');
    const fixed = path.split('/');
    if (verb !== method || fixed.length !== parts.length) continue;
    let score = 0;
    const fits = fixed.every((part, at) => {
      if (part.startsWith('{')) {
        if (parts[at] === '{}') score += 1; // the page's `{}` means this part more likely than a fixed word
        return true;
      }
      if (part === parts[at]) return (score += 2) > 0;
      return parts[at] === '{}';
    });
    if (fits) scored.push({ path, form, score });
  }
  const best = Math.max(...scored.map((each) => each.score));
  return scored.filter((each) => each.score === best);
}

function checkBody(report, at, value, form) {
  if (value.t === 'unknown') {
    report.unread.set(at.key, value.why);
    return;
  }
  if (!form.body) {
    const names = value.t === 'obj' ? [...value.fields.keys()] : [];
    if (names.length) report.faults.add(`${at.where}: sends ${names.join(', ')}, but the server takes no body here`);
    return;
  }
  if (value.t === 'nothing') {
    const shape = resolve(report, form.body);
    const needed = Object.entries(shape.fields ?? {}).filter(([, spec]) => spec.required);
    if (needed.length)
      report.faults.add(`${at.where}: sends no body, but the server needs ${needed.map(([n]) => n).join(', ')}`);
    return;
  }
  if (value.t === 'obj' && Boolean(value.form) !== (form.as === 'form')) {
    report.faults.add(`${at.where}: sends ${value.form ? 'a form' : 'JSON'}, but the server takes ${form.as}`);
    return;
  }
  checkValue(report, at, value.t === 'json' ? value.of : value, form.body, '', 0);
}

const resolve = (report, shape) => (shape.ref ? report.shapes[shape.ref] : shape);

// Whether the server's form names fields there that could be held against; a free object names none.
function checkable(report, given, depth = 0) {
  if (!given || depth > 6) return false;
  const shape = resolve(report, given);
  if (shape.fields) return true;
  if (shape.items || shape.map) return checkable(report, shape.items ?? shape.map, depth + 1);
  return (shape.anyOf ?? []).some((each) => checkable(report, each, depth + 1));
}

// A send the code can't show: the whole body under the send's key, a part of it under `key (part)`.
function unread(report, at, prefix, why) {
  report.unread.set(prefix ? `${at.key} (${prefix.replace(/\.$/, '')})` : at.key, why);
}

function checkValue(report, at, value, given, prefix, depth) {
  if (!given || depth > 8) return;
  const shape = resolve(report, given);
  if (value.t === 'union') {
    for (const way of alternatives(asOne(value))) {
      if (way.t !== 'nothing' && way.t !== 'self') checkValue(report, at, way, shape, prefix, depth + 1);
    }
    return;
  }
  if (value.t === 'unknown') {
    if (!prefix || checkable(report, shape)) unread(report, at, prefix, value.why);
    return;
  }
  if (shape.anyOf) {
    checkValue(report, at, value, closest(report, value, shape.anyOf), prefix, depth + 1);
    return;
  }
  if (value.t === 'arr') checkValue(report, at, value.items, shape.items, `${prefix.replace(/\.$/, '')}[].`, depth + 1);
  if (value.t !== 'obj') return;
  if (shape.map) {
    for (const entry of value.fields.values()) checkValue(report, at, entry.get(), shape.map, `${prefix}*.`, depth + 1);
  }
  if (shape.fields) checkFields(report, at, value, shape, prefix, depth);
}

// Of several shapes a value may have, the one that knows the most of its fields.
function closest(report, value, shapes) {
  if (value.t !== 'obj') return shapes.find((each) => resolve(report, each).items) ?? shapes[0];
  const known = (each) => [...value.fields.keys()].filter((name) => resolve(report, each).fields?.[name]).length;
  return shapes.reduce((best, each) => (known(each) > known(best) ? each : best), shapes[0]);
}

function checkFields(report, at, value, shape, prefix, depth) {
  if (value.open) unread(report, at, prefix, value.open);
  for (const [name, entry] of value.fields) {
    const spec = shape.fields[name];
    if (!spec) {
      // `{}` in a name is a part the code computes, such as a pupil's id
      const named = shape.patterns?.some((pattern) => new RegExp(pattern).test(name.replaceAll('{}', 'student')));
      if (!named && shape.extra !== 'allow') {
        const how = shape.extra === 'forbid' ? REFUSES : THROWS;
        report.faults.add(`${at.where}: sends ${prefix}${name}, ${how}`);
      }
      continue;
    }
    if (spec.shape && !spec.by) checkValue(report, at, entry.get(), spec.shape, `${prefix}${name}.`, depth + 1);
    if (spec.json) {
      for (const way of alternatives(entry.get())) {
        if (way.t === 'json') checkValue(report, at, way.of, spec.json, `${prefix}${name}.`, depth + 1);
        else if (way.t !== 'nothing')
          unread(report, at, `${prefix}${name}.`, way.why ?? 'not made with JSON.stringify');
      }
    }
    if (spec.by) checkByName(report, at, value, entry.get(), spec.by, `${prefix}${name}.`, depth);
  }
  if (value.open) return;
  for (const [name, spec] of Object.entries(shape.fields)) {
    if (spec.required && !value.fields.has(name))
      report.faults.add(`${at.where}: never sends ${prefix}${name}, which is required`);
  }
}

// One of several forms, whichever it is: a field is known when any has it, and required when all require it.
function either(forms) {
  const fields = Object.assign({}, ...forms.map((form) => form.fields));
  for (const name of Object.keys(fields)) {
    if (!forms.every((form) => form.fields[name]?.required)) fields[name] = {};
  }
  return { fields };
}

// A part whose form depends on another field, like a tool's settings on its `tool_id`.
function checkByName(report, at, owner, value, by, prefix, depth) {
  const names = alternatives(member(owner, by.field)).map((way) => (way.t === 'str' ? way.s : null));
  if (!names.every((name) => by.forms[name])) unread(report, at, prefix, `which ${by.field} it is`);
  else {
    const forms = names.map((name) => by.forms[name]);
    checkValue(report, at, value, forms.length === 1 ? forms[0] : either(forms), prefix, depth + 1);
  }
}
