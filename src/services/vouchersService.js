// Using a voucher (Phase 1.67, SOT-4.1): one call, POST /api/vouchers/redeem, that checks (`use: false`, nothing is
// written) or uses (`use: true`). Its answer and its refusals are read into the app's own shapes here, in one place.
// Area: settings

import api from './api';

const text = (value) => (typeof value === 'string' && value ? value : null);
const num = (value) => (Number.isFinite(value) ? value : null);
const list = (value) => (Array.isArray(value) ? value : []);

const readTarget = (row) => ({
  spaceId: text(row?.space_id) ?? '',
  name: text(row?.name) ?? '',
  personal: row?.personal === true,
});

/**
 * The answer: { kind ('personal' | 'organization'), planName, days, account: { name, email }, targets: [{ spaceId, name,
 * personal }], spaceId, spaceName, endsOn, keptDays, replaces, seats, seatsFree, used, repeat, usedOn }. `endsOn` is the
 * last UK day covered ("2027-01-14"), the one to show; `keptDays` are already inside it. `repeat` says this person
 * already used it for this space, on the UK day `usedOn`. Seats are an organisation's only.
 */
export function readRedeem(data) {
  return {
    kind: data?.kind === 'organization' ? 'organization' : 'personal',
    planName: text(data?.plan_name) ?? '',
    days: num(data?.days),
    account: { name: text(data?.account?.name) ?? '', email: text(data?.account?.email) ?? '' },
    targets: list(data?.targets).map(readTarget),
    spaceId: text(data?.space_id),
    spaceName: text(data?.space_name) ?? '',
    endsOn: text(data?.ends_on),
    keptDays: num(data?.kept_days) ?? 0,
    replaces: text(data?.replaces),
    seats: num(data?.seats),
    seatsFree: num(data?.seats_free),
    used: data?.used === true,
    repeat: data?.repeat === true,
    usedOn: text(data?.used_on),
  };
}

/**
 * A refused call as the box words it: { status, code, detail, values, retryAfter }. `code` is the server's
 * (VOUCHER_INVALID, …), 'TOO_MANY' for 429 with `retryAfter` in seconds, or 'FAILED' for no answer or a server error.
 * `detail` is the server's own sentence; `values` are the fields it sends beside the code (SOT-4.5), as they came.
 */
export function readRefusal(error) {
  const response = error?.response;
  if (!response || response.status >= 500) {
    return { status: response?.status ?? 0, code: 'FAILED', detail: null, values: {}, retryAfter: null };
  }
  const body = response.data && typeof response.data === 'object' ? response.data : {};
  const values = Object.fromEntries(Object.entries(body).filter(([key]) => key !== 'detail' && key !== 'code'));
  const detail = typeof body.detail === 'string' ? body.detail : null;
  if (response.status === 429) {
    const seconds = Number(response.headers?.['retry-after']);
    return { status: 429, code: 'TOO_MANY', detail, values, retryAfter: Number.isFinite(seconds) ? seconds : null };
  }
  return { status: response.status, code: text(body.code) ?? 'FAILED', detail, values, retryAfter: null };
}

/**
 * POST /api/vouchers/redeem { code, space_id, use }: the answer read by readRedeem, or a throw of { refusal } (readRefusal).
 * `spaceId` null lets the server choose: the active space if the voucher can go there, otherwise its first target.
 */
export async function redeemVoucher({ code, spaceId = null, use = false }) {
  try {
    const { data } = await api.post('/api/vouchers/redeem', { code, space_id: spaceId, use });
    return readRedeem(data);
  } catch (error) {
    throw Object.assign(new Error('voucher refused'), {
      refusal: readRefusal(error),
      cancelled: error?.name === 'CanceledError',
    });
  }
}
