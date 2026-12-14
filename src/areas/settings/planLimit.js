// The one plan refusal, 402 PLAN_LIMIT (Phase 1.53, SOT-20.2): reads its body into the app's shape, marks the error so every
// area service passes it on, and holds the one refusal the limit dialog shows. Only the small open/close store isn't pure.
// Area: settings

const REASONS = ['month', 'day', 'total', 'plan_ended', 'feature_off', 'seats'];
const number = (value) => (Number.isFinite(value) ? value : 0);
const names = (value) => (Array.isArray(value) ? value.map(String).filter(Boolean) : []);

/**
 * A 402 body as the dialog holds it: { reason, unit, needed, left, resetsAt, soft, choices, admins, detail, fits, actionUnit,
 * actionCost, flow }, or null when `data` isn't a PLAN_LIMIT. `flow` says which call was refused: 'batch' (marking from the
 * wizard), 'quick' (a Quick upload, whose count is an estimate), 'handoff' (Quick's exact count) or 'prepare_all' (feedback
 * for a whole class); null for the rest. With credits, `unit` is 'credits' and `needed` and `left` are credits.
 */
export function readPlanLimit(data, { flow = null } = {}) {
  if (!data || data.code !== 'PLAN_LIMIT') return null;
  return {
    reason: REASONS.includes(data.reason) ? data.reason : 'month',
    unit: String(data.unit ?? 'script'),
    needed: number(data.needed),
    left: number(data.left),
    resetsAt: typeof data.resets_at === 'string' ? data.resets_at : null,
    soft: Boolean(data.soft),
    choices: names(data.choices),
    admins: names(data.admins),
    detail: typeof data.detail === 'string' ? data.detail : '',
    // Phase 1.61: the whole units of the action's main unit that fit after the ask's other parts, and what that action costs
    fits: Number.isFinite(data.fits) ? data.fits : null,
    actionUnit: typeof data.action_unit === 'string' ? data.action_unit : null,
    actionCost: Number.isFinite(data.action_cost) ? data.action_cost : null,
    flow,
  };
}

/** Whether an error is the plan refusal (api.js marks it), so an area keeps it as it is and shows no message of its own. */
export const isPlanLimit = (error) => Boolean(error?.isPlanLimit);

// ── The refusal the dialog shows ─────────────────────────────────────────────────────────────────

let shown = null;
const listeners = new Set();
const announce = () => listeners.forEach((listener) => listener());

/** The refusal on show, or null. */
export const currentLimit = () => shown;
export const subscribeLimit = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
/** Opens the dialog for a refusal as readPlanLimit holds it. */
export function openLimit(limit) {
  shown = limit;
  announce();
}
export function closeLimit() {
  shown = null;
  announce();
}

/**
 * api.js calls this for every failed call: a 402 PLAN_LIMIT is marked (`isPlanLimit`, `planLimit`, status 402), its
 * message becomes the server's words, and the dialog opens. A call can say which flow it is with `mstPlanFlow`, and that
 * it shows the refusal its own way with `mstQuietLimit` (Phase 1.66: joining an organisation with no free seat, whose
 * joiner can't ask its admins from the dialog), so the dialog stays shut for it. Returns whether it was one.
 */
export function markPlanLimit(error) {
  if (error?.response?.status !== 402) return false;
  const limit = readPlanLimit(error.response.data, { flow: error.config?.mstPlanFlow ?? null });
  if (!limit) return false;
  Object.assign(error, { isPlanLimit: true, planLimit: limit, status: 402 });
  if (limit.detail) error.message = limit.detail;
  if (!error.config?.mstQuietLimit) openLimit(limit);
  return true;
}

/**
 * The refusal in an assistant message, if it carries one: the server marks the reply with code PLAN_LIMIT and its details,
 * on the frame or in its payload. Null for every other message.
 */
export function limitFromMessage(message) {
  const holder = [message, message?.payload].find((part) => part?.code === 'PLAN_LIMIT');
  if (!holder) return null;
  const detail = holder.extra && typeof holder.extra === 'object' ? holder.extra : holder;
  return readPlanLimit({ ...detail, code: 'PLAN_LIMIT', detail: detail.detail ?? holder.message });
}

/**
 * The refusal of a Quick preparation that stopped at the handoff: result.kind "plan_limit", with the exact count over what is
 * left. The numbers come from the result, or from the sentence "Not enough scripts: this needs 40, and you have 25 left."
 */
export function limitFromRecord(record) {
  if (record?.status !== 'needs_input' || record.result?.kind !== 'plan_limit') return null;
  const found = /needs (\d+).*?(\d+) left/.exec(String(record.error ?? ''));
  const result = record.result;
  return readPlanLimit(
    {
      code: 'PLAN_LIMIT',
      reason: result.reason ?? 'month',
      unit: result.unit ?? 'script',
      needed: result.needed ?? Number(found?.[1] ?? 0),
      left: result.left ?? Number(found?.[2] ?? 0),
      resets_at: result.resets_at ?? null,
      soft: result.soft,
      choices: result.choices ?? ['wait'],
      admins: result.admins,
      fits: result.fits,
      action_unit: result.action_unit,
      action_cost: result.action_cost,
      detail: record.error,
    },
    { flow: 'handoff' }
  );
}
