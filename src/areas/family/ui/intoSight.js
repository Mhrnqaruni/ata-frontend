// What a press brought comes into sight over the bar at the foot: on a small phone it would be under it.
// Area: family

const TOP_BAR = 76; // px: its height and a little air

export default function intoSight(element, foot) {
  // Not scrollIntoView: it takes for visible what the bar covers.
  const { top, bottom } = element.getBoundingClientRect();
  const hidden = bottom + 16 - foot.getBoundingClientRect().top;
  if (hidden > 0) window.scrollBy(0, Math.min(hidden, top - TOP_BAR));
}
