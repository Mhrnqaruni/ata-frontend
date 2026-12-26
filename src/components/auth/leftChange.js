// The left half's change on the way in (design K3 of Phase 1.71's second follow-up): the marking picture turns into "At home"
// and "At school", and back. Plain Web Animations; only transform and opacity move.
// Area: identity

const ALL = 1150; // ms, the way to the cards
const BACK = 1.6; // so much quicker is the way back
const SOFT = 'cubic-bezier(.2, .75, .25, 1)'; // quick away, soft landing
const POP = 'cubic-bezier(.3, 1.45, .5, 1)'; // a little too far, then right
const AWAY = 'ease-in-out';

const middle = (el) => {
  const { left, top, width, height } = el.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2, width };
};

/** Puts a part of a drawing where `place` is on the page; a pixel of the page isn't a unit of the drawing. */
function from(el, place, size) {
  const own = middle(el);
  const unit = 1 / el.ownerSVGElement.getScreenCTM().a;
  return `translate(${(place.x - own.x) * unit}px, ${(place.y - own.y) * unit}px) scale(${size})`;
}

/** All movements of a change, on the way to the cards. Each lasts `ALL` with its waiting, so that they turn round together. */
function movements(marking, cards) {
  const list = [];
  const move = (el, frames, delay, duration, more) =>
    list.push(
      el.animate(frames, { delay, duration, endDelay: ALL - delay - duration, fill: 'both', easing: SOFT, ...more })
    );
  const tile = marking.querySelector('[data-gl="tile"]');
  const star = middle(marking.querySelector('.gl-tile-box'));
  const teacher = middle(marking.querySelector('[data-gl="st-teacher"] circle'));

  // The marking picture fades, each part from what it shows at this moment. Its tile goes at once: the new two start there.
  const fade = (el, duration) =>
    move(el, [{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }], 0, duration, { easing: AWAY });
  fade(tile, 1);
  marking.querySelectorAll('.gl-top, .gl-caption').forEach((el) => fade(el, 220));
  for (const group of marking.querySelectorAll('.gl-svg > g')) {
    const parts = group.contains(tile) ? [...group.children].filter((el) => el !== tile) : [group];
    parts.forEach((el) => fade(el, 340));
  }

  cards.querySelectorAll('li').forEach((card, index) => {
    const late = index * 80;
    const part = (name) => card.querySelector(name);
    const size = star.width / middle(part('.gl-tile-box')).width;
    move(part('.bs-tile'), [{ transform: from(part('.bs-tile'), star, size) }, { transform: 'none' }], 60 + late, 560);
    const out = { transform: from(part('.bs-in'), teacher, 0.25), opacity: 0 };
    const there = { transform: 'none', opacity: 1 };
    move(part('.bs-in'), [out, { opacity: 1, offset: 0.3 }, there], 140 + late, 580);
    move(card, [{ opacity: 0 }, { opacity: 1 }], 240 + late, 400, { pseudoElement: '::before' }); // its surface
    const under = { opacity: 0, transform: 'translateY(8px)' };
    card.querySelectorAll('h2, p').forEach((el) => move(el, [under, there], 420 + late, 340));
    const left = { opacity: 0, transform: 'translateX(-14px)' };
    card.querySelectorAll('.bs-way').forEach((el, k) => move(el, [left, there], 620 + k * 100 + late, 220));
    const small = { opacity: 0, transform: 'scale(.6)' };
    move(part('.bs-out'), [small, { opacity: 1, offset: 0.5 }, there], 780 + late, 290, { easing: POP });
  });
  return list;
}

/**
 * One star tile becomes two, the sheets leave the teacher and land in both cards, and the cards come up behind them. The way
 * back is the same movement, backwards and quicker, so a press in the middle turns it round where it is.
 *
 * Gives `turn(half, toCards)`, which turns one picture into the other, or turns a change round that is on its way. It gives
 * back null where nothing is to move: with "less movement" switched on, while a picture hasn't come yet, or in a browser too
 * old for it. Otherwise a promise for the end of the change: of `end()`, which takes the movements away again, or of null if
 * it was turned round.
 */
export default function leftChange() {
  let now = null; // the change that is on its way: { list, toCards }
  return function turn(half, toCards) {
    if (!now) {
      if (!half?.animate) return null;
      const marking = half.querySelector('[data-picture="marking"] > .gl');
      const cards = half.querySelector('[data-picture="cards"] > .bs');
      if (!marking || !cards || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
      now = { list: movements(marking, cards) };
      if (!toCards) now.list.forEach((one) => (one.currentTime = ALL));
    }
    const mine = now;
    mine.toCards = toCards;
    for (const one of mine.list) {
      one.updatePlaybackRate(toCards ? 1 : -BACK);
      one.play();
    }
    return Promise.all(mine.list.map((one) => one.finished)).then(() => {
      if (now !== mine || mine.toCards !== toCards) return null;
      now = null;
      return () => mine.list.forEach((one) => one.cancel());
    });
  };
}
