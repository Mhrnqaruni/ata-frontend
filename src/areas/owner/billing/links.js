// Where a row of a billing list opens: an account's page, a plan, or the settings. A space is a teacher's Personal
// space or an organisation; a teacher's page is the better place for the first, when the row names the teacher.
// Area: owner

const enc = encodeURIComponent;

// A space's page, from a row's kind, space id and teacher: an organisation's page, a teacher's page, or the space's own.
export function spaceLink({ kind, space_id: spaceId, user_id: userId }) {
  if (kind === 'organization') return spaceId ? `/owner/organizations/${enc(spaceId)}` : null;
  if (userId) return `/owner/users/${enc(userId)}`;
  return spaceId ? `/owner/organizations/${enc(spaceId)}` : null;
}

const ON_AI_MODELS = ['set_ai_model', 'set_claude'];

// What a recorded change was done to: its account, person, plan or voucher (Phase 1.67), the settings, or AI models
// (Phase 1.70).
export function changeLink(change) {
  switch (change.target_kind) {
    case 'space':
      return `/owner/organizations/${enc(change.target_id)}`;
    case 'user':
      return `/owner/users/${enc(change.target_id)}`;
    case 'plan':
      return `/owner/plans/${enc(change.target_id)}`;
    case 'settings':
      return ON_AI_MODELS.includes(change.action) ? '/owner/ai-models' : '/owner/plan-settings';
    case 'voucher':
      return `/owner/vouchers/${enc(change.target_id)}`;
    default:
      return null;
  }
}
