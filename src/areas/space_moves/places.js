// Where a teacher's work is, as GET /api/space-moves says it, and what the pages make of it (Phase 1.58; design.md 3.1 to
// 3.4): the offer, the welcome card, the rows of "My work", the line in Personal. Without React, so every case is tested.
// Area: space_moves

import { NOTES, SPACES } from '../organizations/words.js';
import { LINE, OFFER, WORK, askAdmin, listed, sortedNames } from './offerWords.js';

const isMember = (place) => place.kind === 'organization' && place.membership === 'active';
const holdsWork = ({ counts }) => Object.values(counts).some(Boolean);
const say = (...sentences) => sentences.filter(Boolean).join(' ');

/** Whether something can still go back to Personal. */
export const canTakeBack = (moves) => Boolean(moves?.places.some((place) => place.take_back_until));

const NAMED = ['classes', 'assessments', 'quizzes']; // the offer names the first of these that Personal has

/**
 * What an organisation's pages offer, or null:
 * - { kind: 'bring', what, n, plan, first }: `n` of `what` are in Personal; `first` until something was brought;
 * - { kind: 'take_back', place }: Personal is empty, and an organisation they aren't in any more still has their work.
 */
export function offerOf(moves) {
  const here = moves?.places.find(isMember);
  if (!here) return null;
  const [personal] = moves.places;
  const what = NAMED.find((one) => personal.counts[one]);
  if (what) return { kind: 'bring', what, n: personal.counts[what], plan: here.plan, first: !here.bringings.length };
  const place = moves.places.find((other) => other !== here && other.take_back_until);
  return place ? { kind: 'take_back', place } : null;
}

/** The welcome card's line and its two buttons (WelcomeCard.jsx draws them), the first one filled unless `quiet`. */
export function cardOf(offer, isAdmin) {
  if (!offer) return { buttons: isAdmin ? ['invite', 'create'] : ['create', 'shared'] };
  if (offer.kind === 'take_back') return { line: OFFER.elsewhere(offer.place), buttons: ['takeBack', 'create'] };
  const first = `${OFFER.inPersonal(offer)}.`;
  if (offer.plan.active)
    return { line: say(first, OFFER.withResults(offer)), buttons: ['bring', isAdmin ? 'invite' : 'create'] };
  if (isAdmin) return { line: say(first, OFFER.paused), buttons: ['voucher', 'anyway'] };
  return { line: say(first, OFFER.paused, askAdmin(offer.plan.admins)), buttons: ['anyway', 'personal'], quiet: true };
}

/** Whether Home's welcome card, there until the first class, says that the organisation has no plan. */
export function cardSaysNoPlan(moves) {
  const here = moves?.places.find(isMember);
  return offerOf(moves)?.kind === 'bring' && !here.plan.active && !here.counts.classes;
}

/** The organisation that has all their classes, by name, or '': the plan page says there what a plan for Personal is for. */
export function classesIn(moves) {
  const there = moves?.places.find((place) => isMember(place) && place.counts.classes);
  return there && !moves.places[0].counts.classes ? there.name : '';
}

/**
 * The line at the top of Personal's pages, or null: { text, button, to }, where `to` is the organisation the button goes to, or
 * { text, place }, whose button takes the work back from there.
 * - They aren't in the organisation any more: as long as the work there can go back.
 * - Their work is in it now: until Personal has a class again. Who never brought any reads it only while Personal is empty.
 *   While something with no class is still in Personal, it says only where their classes are.
 */
export function lineOf(moves) {
  if (!moves) return null;
  const left = moves.places.find((place) => !isMember(place) && place.take_back_until);
  if (left) return { text: say(LINE.left(left.name), WORK.until('it', left.take_back_until)), place: left };
  const [personal] = moves.places;
  const to = moves.places.find((place) => isMember(place) && holdsWork(place));
  if (!to || personal.counts.classes || (!to.bringings.length && holdsWork(personal))) return null;
  const { classes } = to.counts;
  const text = classes && holdsWork(personal) ? LINE.classesNow(to.name, classes) : LINE.now(to.name);
  return { text, button: NOTES.switchTo(to.name), to: to.id };
}

/** One of several bringings by its classes: in its row of "My work", and in the window that the row opens. */
export const partOf = ({ class_names: names }) => (names.length ? listed(sortedNames(names)) : WORK.noClass);

const broughtLine = ({ brought_on: day, take_back_until: until }, what) =>
  say(`${WORK.brought(day)}.`, until && WORK.until(what, until));

// One of several bringings: a row that belongs to its organisation's, so without a name of its own.
const bringingRow = (place) => (bringing) => {
  const { id, class_names: names, take_back_until: until } = bringing;
  const what = names.length > 1 ? 'them' : 'it';
  return {
    key: id,
    part: true,
    value: partOf(bringing),
    help: broughtLine(bringing, what),
    back: until && { place, bringingId: id, label: WORK.takeBack(what) },
  };
};

// An organisation that has work of theirs. After two bringings each has its own row, the one that ends first on top.
function organizationRows(place) {
  const { id, name, membership, counts, bringings, take_back_until: until } = place;
  const row = { key: id, label: name, value: WORK.numbers(counts) };
  const back = until && { place };
  if (membership === 'deleted')
    return [{ ...row, help: say(WORK.deleted(name), until && WORK.until('your work', until)), back }];
  if (membership === 'ended')
    return [{ ...row, help: say(WORK.notInIt(name), until && WORK.until('it', until)), back }];
  if (bringings.length > 1) return [row, ...[...bringings].reverse().map(bringingRow(place))];
  const [one] = bringings;
  return [{ ...row, help: one && broughtLine(one, 'it'), back }];
}

/** "My work", the places with work first: { key, label or part, value, help, bring, back }; `back`: TakeBackButton's props. */
export function rowsOf({ places: [personal, ...organizations] }) {
  const own = holdsWork(personal);
  return [
    ...organizations.filter(holdsWork).flatMap(organizationRows),
    {
      key: personal.id,
      label: SPACES.personal,
      value: own ? WORK.numbers(personal.counts) : WORK.empty,
      help: own && WORK.onlyYou,
      bring: own && organizations.some(isMember),
    },
    ...organizations
      .filter((place) => !holdsWork(place))
      .map(({ id, name }) => ({ key: id, label: name, value: WORK.nothing })),
  ];
}
