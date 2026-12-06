// A list's filters and its place in the address, as pure functions of the query string; lists page by an opaque cursor.
// `cursor` is this page's and `back` the pages before it, so Previous needs no stored state; a filter change goes to page 1.
// Area: owner

export const PAGE_SIZE = 50;
const PAGING = ['cursor', 'back'];

const copy = (params) => new URLSearchParams(params);
const withoutPaging = (params) => {
  const out = copy(params);
  PAGING.forEach((key) => out.delete(key));
  return out;
};

export const readPaging = (params) => ({ cursor: params.get('cursor') || '', back: params.getAll('back') });

// How many pages come before this one.
export function pagesBefore(params) {
  const { cursor, back } = readPaging(params);
  return cursor ? back.length + 1 : 0;
}

// The address of the next page, whose cursor the server gave.
export function nextPage(params, nextCursor) {
  const { cursor, back } = readPaging(params);
  const out = withoutPaging(params);
  [...back, ...(cursor ? [cursor] : [])].forEach((value) => out.append('back', value));
  out.set('cursor', nextCursor);
  return out;
}

// The address of the page before this one; page 1 stays page 1.
export function previousPage(params) {
  const { cursor, back } = readPaging(params);
  const out = withoutPaging(params);
  if (!cursor) return out;
  back.slice(0, -1).forEach((value) => out.append('back', value));
  if (back.length) out.set('cursor', back[back.length - 1]);
  return out;
}

// Sets or clears filters ({ q: 'sam', plan: null }): an empty, null or false value clears one. The page goes back to 1.
export function withChanges(params, changes) {
  const out = withoutPaging(params);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === undefined || value === '' || value === false) out.delete(key);
    else out.set(key, value === true ? '1' : String(value));
  }
  return out;
}

// "51–100 of 10,000" for the page showing `shown` rows; the total is left out when the server doesn't give it.
export function rangeWords(params, shown, total, size = PAGE_SIZE) {
  if (!shown) return '';
  const first = pagesBefore(params) * size + 1;
  const range = `${first.toLocaleString('en-GB')}–${(first + shown - 1).toLocaleString('en-GB')}`;
  return typeof total === 'number' ? `${range} of ${total.toLocaleString('en-GB')}` : range;
}

// The people filters, from the address: search text, a plan, a status, and the two switches.
export function readFilters(params) {
  return {
    q: params.get('q') || '',
    plan: params.get('plan') || '',
    status: params.get('status') || '',
    trial: params.get('trial') === '1',
    over: params.get('over') === '1',
  };
}

export const hasFilters = (filters) =>
  Boolean(filters.q || filters.plan || filters.status || filters.trial || filters.over);

// The filters and the place as the API's query: "Trials ending in 7 days" and "Usage over 80%" are two thresholds.
export function filterQuery(filters, params) {
  return {
    q: filters.q,
    plan: filters.plan,
    status: filters.status,
    trial_ending_days: filters.trial ? 7 : undefined,
    over_pct: filters.over ? 80 : undefined,
    cursor: readPaging(params).cursor,
  };
}

// What a table's footer needs: where we are, and the two moves. `set` writes a new address.
export function pagerFor(params, data, setParams) {
  const items = data?.items || [];
  return {
    range: rangeWords(params, items.length, data?.total),
    hasPrevious: pagesBefore(params) > 0,
    hasNext: Boolean(data?.next_cursor),
    onPrevious: () => setParams(previousPage(params)),
    onNext: () => setParams(nextPage(params, data.next_cursor)),
  };
}
