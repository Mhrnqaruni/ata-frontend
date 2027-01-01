// The voucher box (Phase 1.67, S4.2; design §3.2 and §5.2, SOT-4.1 and 4.5): the email link's code, the redeem call and
// its reader, every message under the field with lane 1's values, what a voucher gives, done, and the header's action.
// Area: settings
import test from 'node:test';
import assert from 'node:assert/strict';
import { bundleOf } from './plansBundle.mjs';

const r = await bundleOf(`export * from './src/areas/settings/plans/voucherRules.js';
export * from './src/areas/settings/plans/voucherLink.js';
export { readRedeem, readRefusal, redeemVoucher } from './src/services/vouchersService.js';
export { plansView } from './src/areas/settings/plans/plansView.js';
export { readPlanMe } from './src/services/plansService.js';`);

const NBSP = ' ';
const day = (text) => text.replace(/ /g, NBSP);
const refused = (status, data, headers = {}) => r.readRefusal({ response: { status, data, headers } });
const words = (status, data, context, headers) => r.refusalMessage(refused(status, data, headers), context);
const error = (text) => ({ tone: 'error', text });
const neutral = (text) => ({ tone: 'neutral', text });

test("a link keeps only a code with the code's shape, read as the server reads codes", () => {
  assert.equal(r.codeFromFragment('#voucher=abcd-2345'), 'ABCD2345');
  assert.equal(r.codeFromFragment('#voucher=ab%20cd%2023%2045'), 'ABCD2345');
  assert.equal(r.codeFromFragment('#voucher=XYZ234'), 'XYZ234');
  assert.equal(r.codeFromFragment('#voucher=ABCDEFGI'), ''); // I is never in a code
  assert.equal(r.codeFromFragment('#voucher=ABC23'), ''); // too short
  assert.equal(r.codeFromFragment('#voucher=ABCD23456'), ''); // too long
  assert.equal(r.codeFromFragment('#voucher=%E0%A4%A'), ''); // broken escapes
  assert.equal(r.codeFromFragment('#voucher'), '');
  assert.equal(r.codeFromFragment('#join=ABCD2345'), '');
  assert.equal(r.codeFromFragment(undefined), '');
});

test("at start-up the link's code is kept for the tab and the fragment leaves the address; #voucher alone stays", () => {
  const store = new Map();
  const moves = [];
  globalThis.sessionStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  };
  const open = (hash) => {
    globalThis.window = {
      location: { hash, pathname: '/plans', search: '?x=1' },
      history: { state: { idx: 3 }, replaceState: (state, title, url) => moves.push([state, url]) },
    };
    r.keepVoucherLink();
  };
  try {
    open('#voucher');
    assert.equal(store.size, 0);
    assert.equal(moves.length, 0);
    open('#voucher=abcd-2345');
    assert.equal(r.keptVoucher(), 'ABCD2345');
    assert.deepEqual(moves.at(-1), [{ idx: 3 }, '/plans?x=1']);
    assert.equal(r.voucherLead(), 'Sign in, or create a free account, to use your voucher.');
    r.clearVoucher();
    assert.equal(r.keptVoucher(), '');
    assert.equal(r.voucherLead(), null);
    open('#voucher=not-a-code!');
    assert.equal(r.keptVoucher(), ''); // nothing kept, but the fragment still leaves
    assert.equal(moves.length, 2);
  } finally {
    delete globalThis.sessionStorage;
    delete globalThis.window;
  }
});

test('the check and the use are one call, POST /api/vouchers/redeem { code, space_id, use }', async () => {
  globalThis.apiCalls = [];
  await r.redeemVoucher({ code: 'ABCD2345' });
  await r.redeemVoucher({ code: 'ABCD2345', spaceId: 's1', use: true });
  assert.deepEqual(globalThis.apiCalls, [
    ['post', '/api/vouchers/redeem', { code: 'ABCD2345', space_id: null, use: false }],
    ['post', '/api/vouchers/redeem', { code: 'ABCD2345', space_id: 's1', use: true }],
  ]);
});

const PERSONAL = {
  kind: 'personal',
  plan_name: 'Teacher Pro',
  days: 30,
  account: { name: 'Ann Smith', email: 'ann@school.org' },
  targets: [{ space_id: 'p1', name: null, personal: true }],
  space_id: 'p1',
  space_name: null,
  ends_on: '2027-01-14',
  access_until: '2027-01-15T00:00:00Z',
  kept_days: 12,
  replaces: 'trial',
  seats: null,
  seats_free: null,
  used: false,
  repeat: false,
  used_on: null,
};
const ORG = {
  ...PERSONAL,
  kind: 'organization',
  plan_name: 'Department',
  account: { name: null, email: 'ann@school.org' },
  targets: [
    { space_id: 'o1', name: 'Oak Primary School', personal: false },
    { space_id: 'o2', name: 'Elm Academy', personal: false },
  ],
  space_id: 'o1',
  space_name: 'Oak Primary School',
  ends_on: '2027-02-01',
  kept_days: 0,
  replaces: 'ended',
  seats: 6,
  seats_free: 2,
};

test('the answer is read as lane 1 sends it, with nothing guessed', () => {
  const answer = r.readRedeem(PERSONAL);
  assert.equal(answer.kind, 'personal');
  assert.equal(answer.endsOn, '2027-01-14');
  assert.equal(answer.keptDays, 12);
  assert.deepEqual(answer.targets, [{ spaceId: 'p1', name: '', personal: true }]);
  assert.equal(r.readRedeem({}).kind, 'personal');
  assert.equal(r.readRedeem({}).keptDays, 0);
});

test('what a personal voucher gives: where and until when, the trial days kept, and last whose account', () => {
  const view = r.answerView(r.readRedeem(PERSONAL));
  assert.equal(view.title, 'Teacher Pro for 30 days');
  assert.deepEqual(view.lines, [
    `It goes to your Personal space and runs until ${day('14 Jan 2027')}.`,
    'That includes the 12 days left in your trial.',
    'Signed in as Ann Smith (ann@school.org).',
  ]);
  assert.deepEqual(view.choices, []);
  const given = r.answerView(r.readRedeem({ ...PERSONAL, days: 1, kept_days: 1, replaces: 'owner_given' }));
  assert.equal(given.title, 'Teacher Pro for 1 day');
  assert.equal(given.lines[1], 'That includes the 1 day you had left.');
});

test('what an organisation voucher gives: its space, the seats, and a choice when it can go to more than one', () => {
  const view = r.answerView(r.readRedeem(ORG));
  assert.equal(view.title, 'Department plan for 30 days');
  assert.deepEqual(view.lines, [
    `It goes to Oak Primary School and runs until ${day('1 Feb 2027')}.`,
    '6 seats, 2 free.',
    'Signed in as ann@school.org.',
  ]);
  assert.deepEqual(
    view.choices.map((target) => target.name),
    ['Oak Primary School', 'Elm Academy']
  );
  assert.equal(r.answerView(r.readRedeem({ ...ORG, seats_free: 0 })).lines[1], '6 seats, all in use.');
  assert.deepEqual(r.answerView(r.readRedeem({ ...ORG, targets: ORG.targets.slice(0, 1) })).choices, []);
});

test('done: the result is the title, never "Voucher used", with days added or the day of a repeat', () => {
  const until = day('14 Jan 2027');
  const fresh = { ...PERSONAL, kept_days: 0, used: true };
  assert.deepEqual(r.doneView(r.readRedeem(fresh)), { title: `You have Teacher Pro until ${until}`, line: null });
  assert.deepEqual(r.doneView(r.readRedeem({ ...PERSONAL, used: true })), {
    title: `Teacher Pro now runs until ${until}`,
    line: 'Your voucher added 30 days.',
  });
  assert.equal(
    r.doneView(r.readRedeem(fresh), { inOrganisation: true }).title,
    `Your Personal space has Teacher Pro until ${until}`
  );
  assert.equal(
    r.doneView(r.readRedeem({ ...ORG, used: true })).title,
    `Oak Primary School has the Department plan until ${day('1 Feb 2027')}`
  );
  const repeat = r.doneView(r.readRedeem({ ...fresh, repeat: true, replaces: null, used_on: '2026-12-15' }));
  assert.deepEqual(repeat, {
    title: `You have Teacher Pro until ${until}`,
    line: `You used this voucher on ${day('15 Dec 2026')}.`,
  });
});

test('every refusal has design §5.2\'s words, and the "not now" ones are neutral', () => {
  const ask = 'Ask whoever gave it to you for a new one.';
  assert.deepEqual(words(404, { code: 'VOUCHER_INVALID' }), error("We can't find that code. Check it and try again."));
  assert.deepEqual(
    words(410, { code: 'VOUCHER_EXPIRED', valid_until: '2027-01-15T00:00:00Z', use_by: '2027-01-14' }),
    error(`This voucher expired on ${day('14 Jan 2027')}. ${ask}`)
  );
  assert.deepEqual(words(410, { code: 'VOUCHER_OFF' }), error(`This voucher has been switched off. ${ask}`));
  assert.deepEqual(
    words(409, { code: 'VOUCHER_USED_UP' }),
    error(`This voucher has been used as many times as it allows. ${ask}`)
  );
  const used = { code: 'VOUCHER_ALREADY_USED', space_id: 'o2', space_name: 'Elm Academy' };
  assert.deepEqual(words(409, { ...used, by: 'you' }), neutral("You've already used this voucher, for Elm Academy."));
  assert.deepEqual(words(409, { ...used, by: 'organization' }), neutral('Elm Academy has already used this voucher.'));
  assert.deepEqual(
    words(409, { code: 'VOUCHER_WRONG_SPACE' }),
    error("This voucher is for an organisation. Only an organisation's admin can use it.")
  );
  assert.deepEqual(
    words(409, { code: 'VOUCHER_WRONG_SPACE' }, { sentSpace: true }),
    error("This voucher can't go to that space. Check the code again to see where it can go.")
  );
  assert.deepEqual(
    words(403, { code: 'ADMIN_ONLY', space_id: 'o1', space_name: 'Oak' }),
    error('Only an admin of Oak can use this voucher. Send the code to one of them.')
  );
  const none = error("You have no Personal space, so you can't use a personal voucher.");
  assert.deepEqual(words(403, { code: 'VOUCHER_NO_PERSONAL_SPACE' }), none);
  assert.deepEqual(words(403, { code: 'SPACE_ACCESS_ENDED' }), none);
  assert.deepEqual(words(403, { code: 'VOUCHER_ACCOUNT_CHECK' }), {
    tone: 'error',
    before: "This account can't use vouchers. ",
    link: 'Contact us',
    after: " and we'll help.",
  });
  // A plan already on is "not now", with Contact us as a link (design §5.2, N4 and N5)
  const differs = { code: 'VOUCHER_PLAN_DIFFERS', space_id: 'o1', space_name: 'Oak', plan_name: 'School' };
  assert.deepEqual(words(409, { ...differs, until: '2027-07-31' }), {
    tone: 'neutral',
    before: `Oak has the School plan until ${day('31 Jul 2027')}. `,
    link: 'Contact us',
    after: ' to change your plan.',
  });
  assert.equal(words(409, differs).before, 'Oak has the School plan. ');
  assert.deepEqual(
    words(409, { code: 'VOUCHER_TOO_FAR', plan_name: 'Teacher Pro', until: '2027-12-31', usable_from: '2027-10-02' }),
    neutral(
      `You already have Teacher Pro until ${day('31 Dec 2027')}. This voucher can be used from ${day('2 Oct 2027')}.`
    )
  );
  assert.deepEqual(words(409, { code: 'VOUCHER_BUSY' }), error("That didn't go through. Try again in a moment."));
});

test('early access (D17): keep the voucher for after, with or without its use-by day, or not needed at all', () => {
  const until = day('31 Aug 2027');
  const early = (useBy) => words(409, { code: 'VOUCHER_EARLY_ACCESS', until: '2027-08-31', use_by: useBy });
  assert.deepEqual(
    early('2027-12-31'),
    neutral(
      `You already have Teacher Pro free until ${until}. Keep this voucher and use it after then, by ${day('31 Dec 2027')}.`
    )
  );
  assert.deepEqual(
    early(null),
    neutral(`You already have Teacher Pro free until ${until}. Keep this voucher and use it after then.`)
  );
  assert.deepEqual(
    early('2027-08-31'),
    neutral(
      `You already have Teacher Pro free until ${until}, and this voucher can only be used until ${until}, so you don't need it.`
    )
  );
});

test('a paid plan names its space, and the Personal space by its own words, with Contact us', () => {
  const paid = (values) => words(409, { code: 'VOUCHER_PAID_PLAN', ...values }, { personalId: 'p1' });
  assert.equal(
    paid({ space_id: 'p1', space_name: null }).before,
    "Your Personal space already has a paid plan, so it doesn't need this voucher. "
  );
  assert.equal(
    paid({ space_id: 'o1', space_name: 'Oak' }).before,
    "Oak already has a paid plan, so it doesn't need this voucher. "
  );
  assert.equal(paid({ space_id: 'o1', space_name: 'Oak' }).link, 'Contact us');
  assert.equal(paid({ space_id: 'o1', space_name: 'Oak' }).tone, 'neutral'); // nothing is wrong with the code (N4)
});

test("too many tries: a minute or an hour, from Retry-After when the browser can read it, else the server's words", () => {
  const minute = error('Too many tries. Try again in a minute.');
  const hour = error('Too many tries. Try again in an hour.');
  assert.deepEqual(words(429, { detail: 'Wait a minute, then try again.' }), minute);
  assert.deepEqual(words(429, { detail: 'Wait an hour, then try again.' }), hour);
  assert.deepEqual(words(429, { detail: 'Wait an hour, then try again.' }, {}, { 'retry-after': '60' }), minute);
  assert.deepEqual(words(429, {}, {}, { 'retry-after': '3600' }), hour);
});

test("no answer, a server error, or a body the box can't read: \"We couldn't check your code.\"; other codes keep the server's words", () => {
  const failed = error("We couldn't check your code. Check your connection and try again.");
  assert.deepEqual(r.refusalMessage(r.readRefusal(new Error('Network Error'))), failed);
  assert.deepEqual(words(500, { detail: 'Internal error' }), failed);
  assert.deepEqual(words(422, { detail: [{ loc: ['body', 'space_id'] }] }), failed);
  assert.deepEqual(
    words(409, { code: 'SOMETHING_NEW', detail: 'Something new happened.' }),
    error('Something new happened.')
  );
});

test("the box: an empty press sends nothing, and the hint shows only in an organisation's space", () => {
  assert.equal(r.blankCode(''), true);
  assert.equal(r.blankCode('  -- '), true);
  assert.equal(r.blankCode('a'), false);
  assert.equal(r.hintFor({ id: null }), null);
  assert.equal(
    r.hintFor({ id: 'o1', name: 'Oak', admin: true }),
    'Vouchers for Oak change its plan. Personal ones go to your Personal space.'
  );
  assert.equal(
    r.hintFor({ id: 'o1', name: 'Oak', admin: false }),
    'A voucher you use here goes to your Personal space.'
  );
  // all their classes are in the organisation (Phase 1.58): it says once that a plan for Personal doesn't count there
  assert.equal(
    r.hintFor({ id: 'o1', name: 'Oak', admin: true }, 'Oak'),
    'Vouchers for Oak change its plan. Personal ones go to your Personal space and don’t count here.'
  );
  assert.equal(
    r.hintFor({ id: 'o1', name: 'Oak', admin: false }, 'Oak'),
    'A voucher you use here goes to your Personal space and doesn’t count in Oak.'
  );
  assert.equal(r.hintFor({ id: null }, 'Oak'), 'Your classes are in Oak. A plan for Personal doesn’t count there.');
});

test('the header\'s "Use a voucher" is outlined with the box, contained when paused, for admins only', () => {
  const action = (plan, space) => r.plansView({ me: r.readPlanMe({ plan }), space }).voucherAction;
  const oak = (admin) => ({ id: 'o1', name: 'Oak', admin });
  assert.equal(action({ code: 'teacher_free', status: 'free' }), 'outlined');
  assert.equal(action({ code: 'teacher_pro', status: 'trial' }), 'outlined');
  assert.equal(action({ code: 'teacher_pro', status: 'active' }), null);
  assert.equal(action({ code: 'teacher_pro', status: 'past_due' }), null);
  // A paused organisation: the page's main action for its admins, as on Settings' paused card (design §3.1, K2).
  assert.equal(action({ code: 'department', status: 'ended' }, oak(true)), 'contained');
  // A member's voucher goes to their Personal space, so it wouldn't unpause the school: no header action (S4).
  assert.equal(action({ code: 'department', status: 'ended' }, oak(false)), null);
  assert.equal(action({ code: 'department', status: 'trial' }, oak(false)), null);
  assert.equal(action({ code: 'department', status: 'trial' }, oak(true)), 'outlined');
  assert.equal(r.plansView({ me: r.readPlanMe({ launched: false }) }).voucherAction, null);
});
