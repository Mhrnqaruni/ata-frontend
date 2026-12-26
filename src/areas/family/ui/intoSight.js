// What a press brought comes into sight, between the bar on top and the bar at the foot.
// Area: family

const TOP_BAR = 76; // px: its height and a little air

export default function intoSight(element, foot) {
  // Not scrollIntoView: it takes for visible what the bar covers.
  const { top, bottom } = element.getBoundingClientRect();
  const hidden = bottom + 16 - foot.getBoundingClientRect().top;
  // The bar on top covers what's under it where it stays on the screen; on a computer it goes away with the page.
  const covered = Math.max(0, document.querySelector('.pa-top')?.getBoundingClientRect().bottom ?? 0);
  if (hidden > 0 || top < covered) window.scrollBy(0, Math.min(Math.max(hidden, 0), top - TOP_BAR));
}
