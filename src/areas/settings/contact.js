// The owner's support contact as a link (Phase 1.53, SOT-20.11 #56 and SOT-21.5 #159): an email or an https address.
// "Talk to us" and "contact us" links use it, and are hidden while it is empty. Pure, so it is tested.
// Area: settings

/** The link to open for the support contact, or '' when there is none (or it isn't a mailto: or https: address). */
export function contactHref(value) {
  const text = String(value ?? '').trim();
  if (/^mailto:\S+@\S+$/i.test(text) || /^https:\/\/\S+$/i.test(text)) return text;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return `mailto:${text}`; // a bare email is read as one
  return '';
}
