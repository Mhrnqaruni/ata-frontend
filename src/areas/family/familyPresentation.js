// Display helpers for the family space: what an activity is based on, material names, safe links, dictation merging.
// Area: family

/** Display metadata never grants source access; actions always use scoped IDs. */
export const activityBasis = (selectedIds, hasConversation) =>
  selectedIds.length ? 'materials' : hasConversation ? 'conversation' : 'topic';
const clean = (value) => String(value || '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '');
export const materialName = (material) =>
  clean(material.files?.length === 1 ? material.files[0].name : material.title) || 'Materials';
// The only numbers an answer may ring: those of parent_words.py's HELP_NOW, for somebody in danger.
const HELP_NUMBERS = ['999', '111', '101', '08001111', '08088005000', '08082000247', '116123'];
export function safeMarkdownUrl(value) {
  if (/^tel:/i.test(value || '')) return HELP_NUMBERS.includes(value.slice(4)) ? `tel:${value.slice(4)}` : '';
  if (!/^https?:\/\//i.test(value || '')) return '';
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

/** Automatic speech insertion is allowed only into the unchanged captured draft. */
export function mergeDictation(current, transcript, captured, automatic = false) {
  const unchanged = captured && captured.text === current;
  if (automatic && !unchanged) return null;
  const left = unchanged ? current.slice(0, captured.start) : current;
  const right = unchanged ? current.slice(captured.end) : '';
  const before = left && !/\s$/.test(left) && !/^[.,!?;:)]/.test(transcript) ? ' ' : '';
  const after = right && !/^[\s.,!?;:)]/.test(right) ? ' ' : '';
  const next = left + before + transcript + after + right;
  return next.length <= 4000 ? next : null;
}
