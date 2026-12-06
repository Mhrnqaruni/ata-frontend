// The Share dialog's rules, with no UI (Phase 1.52 S4.1; design §3.1): who has an item, what was chosen, whether it can be
// saved, when access is taken away, which teachers are listed, and the words that name who has it. Pure, so each is tested.
// Area: organizations

import { SHARE } from './shareWords';

export const MAX_PEOPLE = 50; // a share with chosen teachers holds up to 50; the server refuses more (RECIPIENTS_INVALID)
export const SEARCH_OVER = 6; // the checklist gets a search field when there are more teachers than this
export const CHOICES = { none: 'none', people: 'people', everyone: 'everyone' };

/**
 * Who has an item, from the server's `shared_with` ({ kind, people: [{ user_id, name }] }, or null when nobody):
 * null, or { kind: 'everyone' | 'people', people: [{ id, name }] }. A "people" share whose teachers have all left is
 * { kind: 'people', people: [] }.
 */
export function readSharedWith(value) {
  if (!value || (value.kind !== CHOICES.everyone && value.kind !== CHOICES.people)) return null;
  const people = (Array.isArray(value.people) ? value.people : [])
    .map((person) => ({ id: person?.user_id ?? person?.id, name: String(person?.name ?? '') }))
    .filter((person) => person.id);
  return { kind: value.kind, people };
}

/** The choice the dialog opens on: what it is now, so it always shows who has the item. */
export const choiceOf = (current) => current?.kind ?? CHOICES.none;
/** The ids ticked when it opens: the chosen teachers who are still in. */
export const pickedOf = (current) =>
  current?.kind === CHOICES.people ? current.people.map((person) => person.id) : [];

/** Whether anyone but the owner (and the admins) can see it now: everyone, or at least one chosen teacher still in. */
export const hasViewers = (current) =>
  current?.kind === CHOICES.everyone || (current?.kind === CHOICES.people && current.people.length > 0);

/** Whether the choice (and the ticks, for specific teachers) differ from what it is now. */
export function isChanged(current, choice, picked) {
  if (choice !== choiceOf(current)) return true;
  if (choice !== CHOICES.people) return false;
  const before = new Set(pickedOf(current));
  return picked.length !== before.size || picked.some((id) => !before.has(id));
}

/** Whether Save can be pressed: something changed, and specific teachers has 1 to 50 ticked. */
export const canSave = (current, choice, picked) =>
  isChanged(current, choice, picked) &&
  (choice !== CHOICES.people || (picked.length >= 1 && picked.length <= MAX_PEOPLE));

/** The main button: 'share' while nothing is shared, and for a shared item 'stop' when it goes back to only the owner, else 'save'. */
export function primaryOf(current, choice) {
  if (!current) return 'share';
  return choice === CHOICES.none ? 'stop' : 'save';
}

/** True when the pending change takes access away from someone who has it now: Only you, an unticked teacher, All to Specific. */
export function losesAccess(current, choice, picked) {
  if (!hasViewers(current) || choice === CHOICES.everyone) return false;
  if (choice === CHOICES.none || current.kind === CHOICES.everyone) return true;
  return current.people.some((person) => !picked.includes(person.id));
}

/** Ticks or unticks one teacher; the 50th is the last that can be ticked. */
export function toggled(picked, id) {
  if (picked.includes(id)) return picked.filter((one) => one !== id);
  return picked.length >= MAX_PEOPLE ? picked : [...picked, id];
}

// The owner among the teachers: by id when the app knows it, or by name when that picks exactly one (a namesake stays).
function isOwner(person, owner, teachers) {
  if (!owner) return false;
  if (owner.id) return person.id === owner.id;
  return person.name === owner.name && teachers.filter((one) => one.name === owner.name).length === 1;
}

/**
 * The teachers to list: the organisation's `people` ([{ id, name }]) without the owner, plus anyone who has the item now
 * and isn't there (the caller, who the server leaves out of the list). Those who have it now come first, then everyone
 * by name; the order is worked out once, when the dialog opens, so a tick never moves a row.
 */
export function listTeachers(people, current, owner = null) {
  const have = new Set(pickedOf(current));
  const byId = new Map((people ?? []).map((person) => [person.id, person]));
  for (const person of current?.kind === CHOICES.people ? current.people : []) {
    if (!byId.has(person.id)) byId.set(person.id, person);
  }
  const all = [...byId.values()];
  return all
    .filter((person) => !isOwner(person, owner, all))
    .sort((a, b) => Number(have.has(b.id)) - Number(have.has(a.id)) || a.name.localeCompare(b.name, 'en-GB'));
}

/** The teachers whose names have every word of the search in them, in any case; no search keeps them all. */
export function filterTeachers(teachers, text) {
  const words = String(text ?? '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  return words.length
    ? teachers.filter((one) => words.every((word) => one.name.toLowerCase().includes(word)))
    : teachers;
}

/** The message after a save, from the choice and the names of the teachers ticked. */
export function savedMessage(choice, names, orgName) {
  if (choice === CHOICES.none) return SHARE.noLonger;
  if (choice === CHOICES.everyone) return SHARE.sharedAll(orgName);
  return names.length === 1 ? SHARE.sharedOne(names[0]) : SHARE.sharedMany(names.length);
}

/** The Shared chip's tooltip: who has it. '' when it isn't shared. */
export function whoHasIt(sharedWith, orgName) {
  if (!sharedWith) return '';
  if (sharedWith.kind === CHOICES.everyone) return SHARE.chipAll(orgName);
  const names = sharedWith.people.map((person) => person.name);
  if (!names.length) return SHARE.chipNobody;
  return names.length === 1 ? SHARE.chipOne(names[0]) : SHARE.chipMore(names[0], names.length - 1);
}

/** The words for a share the server refused, or '' to show the dialog's own "Couldn't save". `code` is the server's. */
export const refusalFor = (code, orgName) => (code === 'RECIPIENTS_INVALID' ? SHARE.chosenGone(orgName) : '');
