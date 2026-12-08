// A short list of names for a sentence (Phase 1.59): "a", "a and b", "a, b and c", or "a, b, c and 2 more".
// Area: platform

/** Up to `max` names joined for a sentence, then "and ⟨k⟩ more" for the rest. */
export function shortList(names, max = 3) {
  const shown = names.slice(0, max);
  const rest = names.length - shown.length;
  if (rest > 0) return `${shown.join(', ')} and ${rest} more`;
  if (shown.length < 2) return shown.join('');
  return `${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}`;
}
