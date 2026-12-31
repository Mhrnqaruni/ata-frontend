// The plans page's states (Phase 1.67, S4.1; design §3.1, §4 and §5.1): the sentence under the title, the cards' order,
// which card is yours and its note, the numbers from the catalogue, and no box before launch.
// Area: settings
import test from 'node:test';
import assert from 'node:assert/strict';
import { bundleOf } from './plansBundle.mjs';

const r = await bundleOf(`export * from './src/areas/settings/plans/plansView.js';
export { readPlanMe, readCatalogue } from './src/services/plansService.js';
export { CARDS, INCLUDES } from './src/areas/settings/plans/plansWords.js';`);

const NBSP = ' ';
const personal = r.readCatalogue({
  kind: 'personal',
  plans: [
    {
      code: 'teacher_free',
      name: 'Teacher Free',
      credits: 1000,
      allowances: [],
      features_off: [],
      price_month_pence: null,
    },
    { code: 'teacher_pro', name: 'Teacher Pro', credits: 8000, allowances: [], features_off: [], seats_included: null },
  ],
});
const organization = r.readCatalogue({
  plans: [
    { code: 'department', name: 'Department', credits: 8000, seats_included: 5, allowances: [], features_off: [] },
    { code: 'school', name: 'School', credits: 8000, seats_included: 30, allowances: [], features_off: [] },
  ],
});
const COSTS = { script: 10, assessment: 0, feedback_document: 5, quiz_ai: 5, other: 1 };
const me = (plan, rest = {}) => r.readPlanMe({ plan, costs: COSTS, credits_on: true, ...rest });
const view = (data, space = {}, classes = '') => r.plansView({ me: data, personal, organization, space, classes });
const ids = (v) => v.cards.map((card) => card.id);
const card = (v, id) => v.cards.find((tile) => tile.id === id);
const PRO = { code: 'teacher_pro', name: 'Teacher Pro' };

test('scripts are the credits over one script, down to a multiple of 10, and 0 when the cost is unknown', () => {
  assert.equal(r.scriptsFor(8000, 10), 800);
  assert.equal(r.scriptsFor(1000, 3), 330);
  assert.equal(r.scriptsFor(8000, null), 0);
  assert.equal(r.scriptsFor(8000, 0), 0);
  assert.equal(r.scriptsFor(null, 10), 0);
});

test('the catalogue reader keeps credits, the scripts limit, seats and features, and never a price', () => {
  const [plan] = r.readCatalogue({
    plans: [
      {
        code: 'teacher_pro',
        name: 'Teacher Pro',
        price_month_pence: 899,
        credits: null,
        seats_included: null,
        allowances: [{ unit: 'script', period: 'month', limit: 300, soft: false, ceiling: null }],
        features_off: ['quiz_ai'],
      },
      { name: 'no code' },
    ],
  });
  assert.deepEqual(plan, {
    code: 'teacher_pro',
    name: 'Teacher Pro',
    credits: null,
    scripts: 300,
    seatsIncluded: null,
    featuresOff: ['quiz_ai'],
  });
  assert.equal(r.readCatalogue({}).length, 0);
});

test('Free: the sentence, Free first and yours, "Free for good" in place of a button, and the numbers', () => {
  const v = view(me({ code: 'teacher_free', name: 'Teacher Free', status: 'free' }));
  assert.equal(v.subtitle, 'You have Teacher Free.');
  assert.deepEqual(ids(v), ['free', 'personal', 'organization']);
  const free = card(v, 'free');
  assert.deepEqual(free.chip, { label: 'Your plan', tone: 'accent' });
  assert.equal(free.current, true);
  assert.equal(free.action, 'freeForGood');
  assert.equal(free.note, null); // Free is the plan, so "When Teacher Pro ends" would be wrong (design §3.1, E2)
  assert.deepEqual(free.number, { value: '1,000', unit: 'credits a month', credits: 1000 });
  assert.equal(free.gets, 'Enough to mark about 100 scripts');
  const pro = card(v, 'personal');
  assert.equal(pro.current, false);
  assert.equal(pro.action, 'contact');
  assert.deepEqual(pro.note, { text: "Pricing is being finalised. Contact us and we'll set you up." });
  assert.equal(pro.gets, 'Enough to mark about 800 scripts');
  assert.equal(v.box, true);
});

test('a lapsed Personal plan reads as Teacher Free', () => {
  const v = view(me({ code: 'teacher_pro', name: 'Teacher Free', status: 'lapsed' }));
  assert.equal(card(v, 'free').current, true);
  assert.equal(card(v, 'personal').current, false);
});

test('a trial: until its end, then Teacher Free; the Personal card is yours and says what Contact us is for', () => {
  const v = view(me({ ...PRO, status: 'trial', period_end: '2027-01-15T00:00:00Z' }));
  assert.equal(
    v.subtitle,
    `You have a free trial of Teacher Pro until 14${NBSP}Jan${NBSP}2027, then you'll move to Teacher Free.`
  );
  const pro = card(v, 'personal');
  assert.equal(pro.current, true);
  assert.equal(pro.action, 'contact');
  assert.deepEqual(pro.note, { text: `To keep Teacher Pro after 14${NBSP}Jan${NBSP}2027, contact us.` });
  assert.equal(card(v, 'free').current, false);
  assert.deepEqual(card(v, 'free').note, { text: 'When Teacher Pro ends, you move here. Nothing is deleted.' });
});

test('early access: free until its last day, nothing charged, and its own note', () => {
  const v = view(me({ ...PRO, status: 'early_access' }, { early_access_until: '2027-08-31' }));
  assert.equal(
    v.subtitle,
    `You have Teacher Pro, free in early access until 31${NBSP}Aug${NBSP}2027. Nothing is charged automatically.`
  );
  assert.deepEqual(card(v, 'personal').note, {
    text: `To keep Teacher Pro after 31${NBSP}Aug${NBSP}2027, contact us.`,
  });
});

test('from MySmartTeach or a voucher: until its end, then Teacher Free; with no end, no date and no note', () => {
  const given = view(me({ ...PRO, status: 'owner_given', period_end: '2027-01-31T00:00:00Z' }));
  assert.equal(given.subtitle, `You have Teacher Pro until 30${NBSP}Jan${NBSP}2027, then you'll move to Teacher Free.`);
  assert.deepEqual(card(given, 'personal').note, {
    text: `To keep Teacher Pro after 30${NBSP}Jan${NBSP}2027, contact us.`,
  });
  const open = view(me({ ...PRO, status: 'owner_given' }));
  assert.equal(open.subtitle, 'You have Teacher Pro.');
  assert.equal(card(open, 'personal').note, null);
  assert.equal(card(open, 'personal').current, true);
  assert.deepEqual(card(open, 'free').note, { text: 'When Teacher Pro ends, you move here. Nothing is deleted.' });
});

test('paid by invoice: paid until its end, and the note is to renew', () => {
  // 00:00 on 1 Sep in UK summer time, so the plan's last day is 31 Aug.
  const v = view(me({ ...PRO, status: 'active', payment_source: 'invoice', period_end: '2027-08-31T23:00:00Z' }));
  assert.equal(v.subtitle, `You have Teacher Pro, paid until 31${NBSP}Aug${NBSP}2027.`);
  assert.deepEqual(card(v, 'personal').note, { text: 'To renew, contact us.' });
});

test("an organisation's admin: the organisation's card first and theirs, with Get a quote and its dated note", () => {
  const space = { id: 'org1', name: 'Oak Primary School', admin: true };
  const v = view(
    me({ code: 'school', name: 'School', status: 'owner_given', period_end: '2027-06-30T23:00:00Z' }),
    space
  );
  assert.equal(v.subtitle, `Oak Primary School is on the School plan until 30${NBSP}Jun${NBSP}2027.`);
  assert.deepEqual(ids(v), ['organization', 'free', 'personal']);
  const org = card(v, 'organization');
  assert.equal(org.current, true);
  assert.deepEqual(org.chip, { label: 'Your plan', tone: 'accent' });
  assert.equal(org.action, 'quote');
  // From MySmartTeach, the plan ends then, so the note says how to keep it (design §3.1, L5).
  assert.deepEqual(org.note, { text: `To keep the School plan after 30${NBSP}Jun${NBSP}2027, get a quote.` });
  assert.deepEqual(org.number, { value: '8,000', unit: 'credits a month for each teacher', credits: 8000 });
  assert.equal(org.gets, 'For 5 or more teachers, in one shared space');
  // Free and Personal are the teacher's own, not this space's (design §3.1, K3).
  for (const id of ['free', 'personal']) {
    assert.equal(card(v, id).current, false);
    assert.deepEqual(card(v, id).note, { text: 'For your own Personal space.' });
  }
  const trial = view(
    me({ code: 'department', name: 'Department', status: 'trial', period_end: '2027-01-08T00:00:00Z' }),
    space
  );
  assert.equal(
    trial.subtitle,
    `Oak Primary School is on a free trial of the Department plan until 7${NBSP}Jan${NBSP}2027.`
  );
  // A trial isn't renewed (L5).
  assert.deepEqual(card(trial, 'organization').note, {
    text: `To keep the Department plan after 7${NBSP}Jan${NBSP}2027, get a quote.`,
  });
  const invoice = view(me({ code: 'school', name: 'School', status: 'active', payment_source: 'invoice' }), space);
  assert.equal(invoice.subtitle, 'Oak Primary School is on the School plan.');
  assert.deepEqual(card(invoice, 'organization').note, { text: 'To add teachers or renew, get a quote.' });
  const open = view(me({ code: 'school', name: 'School', status: 'owner_given' }), space);
  assert.deepEqual(card(open, 'organization').note, { text: 'To add teachers, get a quote.' });
});

test("an organisation's member: their admins look after the plan, in the button's place, with no note", () => {
  const v = view(me({ code: 'school', name: 'School', status: 'owner_given', period_end: '2027-07-01T00:00:00Z' }), {
    id: 'org1',
    name: 'Oak Primary School',
    admin: false,
  });
  const org = card(v, 'organization');
  assert.equal(org.action, 'admins');
  assert.equal(org.note, null);
  assert.equal(org.current, true);
  assert.deepEqual(card(v, 'personal').note, { text: 'For your own Personal space.' });
  assert.equal(r.CARDS.admins, 'Your admins look after this plan.');
  assert.equal(r.INCLUDES.costs, 'See credits per task');
});

test('a paused organisation (D18): the Paused chip, no accent edge, and for admins the voucher link', () => {
  const plan = { code: 'department', name: 'Department', status: 'ended' };
  const admin = view(me(plan), { id: 'org1', name: 'Oak', admin: true });
  assert.equal(
    admin.subtitle,
    'AI work is paused for every teacher in Oak until it has a plan. Students carry on as normal.'
  );
  const org = card(admin, 'organization');
  assert.deepEqual(org.chip, { label: 'Paused', tone: 'bad' });
  assert.equal(org.current, false);
  assert.equal(org.action, 'quote');
  assert.deepEqual(org.note, {
    before: 'Or start now with ',
    link: 'an organisation voucher',
    after: '.',
    to: 'voucher',
  });
  const member = view(me(plan), { id: 'org1', name: 'Oak', admin: false });
  assert.equal(
    member.subtitle,
    'AI work is paused for every teacher in Oak until an admin chooses a plan. Students carry on as normal.'
  );
  assert.equal(card(member, 'organization').action, 'admins');
  assert.equal(card(member, 'organization').note, null);
  // Personal's Contact us isn't a way to unpause the school (K3).
  assert.deepEqual(card(member, 'personal').note, { text: 'For your own Personal space.' });
  assert.deepEqual(card(member, 'free').note, { text: 'For your own Personal space.' });
});

test('all their classes are in the organisation (Phase 1.58): each page says once that a plan for Personal doesn’t count there', () => {
  const there = 'It doesn’t count in Oak.';
  const said = (v) =>
    [v.subtitle, ...v.cards.map((tile) => tile.note?.text ?? '')].join(' ').split('count in Oak').length - 1;
  const own = view(me({ code: 'teacher_free', name: 'Teacher Free', status: 'free' }), {}, 'Oak');
  assert.equal(own.subtitle, 'You have Teacher Free. A plan for Personal doesn’t count in Oak.');
  const space = { id: 'org1', name: 'Oak', admin: false };
  const here = view(me({ code: 'school', name: 'School', status: 'owner_given' }), space, 'Oak');
  assert.equal(here.subtitle, 'Oak is on the School plan.');
  assert.deepEqual(card(here, 'personal').note, { text: `For your own Personal space. ${there}` });
  assert.deepEqual(card(here, 'free').note, { text: 'For your own Personal space.' });
  for (const v of [own, here]) assert.equal(said(v), 1);
});

test('before plans launch: "Plans start soon.", no card is yours, and no voucher box', () => {
  const v = view(r.readPlanMe({ launched: false, contact: 'help@example.org' }));
  assert.equal(v.subtitle, 'Plans start soon.');
  assert.equal(v.box, false);
  assert.ok(v.cards.every((tile) => !tile.current && !tile.chip));
});

test('the Organisation card links the free pilot, and shows a range when its plans differ', () => {
  const differ = r.readCatalogue({
    plans: [
      { code: 'department', credits: 6000, seats_included: 5 },
      { code: 'school', credits: 8000, seats_included: 30 },
    ],
  });
  const v = r.plansView({ me: me({ code: 'teacher_free', status: 'free' }), personal, organization: differ });
  const org = card(v, 'organization');
  assert.equal(org.number.value, '6,000 to 8,000');
  // The whole phrase is the link, so its icon comes at the end and never splits it (design §3.1, amended 19:00).
  assert.deepEqual(org.note, {
    before: 'Or start with ',
    link: `a free pilot of 2${NBSP}to${NBSP}4${NBSP}weeks`,
    after: '.',
    to: 'pilot',
  });
});

test('while credits are off, the number is the marked-scripts limit and "Enough to mark" is left out', () => {
  const off = r.readCatalogue({
    plans: [
      { code: 'teacher_free', credits: null, allowances: [{ unit: 'script', period: 'month', limit: 30 }] },
      { code: 'teacher_pro', credits: null, allowances: [{ unit: 'script', period: 'month', limit: 300 }] },
    ],
  });
  const data = r.readPlanMe({ plan: { code: 'teacher_free', status: 'free' } }); // no costs while credits are off
  const v = r.plansView({ me: data, personal: off, organization: [] });
  assert.deepEqual(card(v, 'personal').number, { value: '300', unit: 'marked scripts a month', credits: null });
  assert.equal(card(v, 'personal').gets, null);
  assert.equal(card(v, 'organization').number, null);
  assert.equal(card(v, 'organization').gets, null);
});

test('a plan that leaves a feature out says so on its card', () => {
  const some = r.readCatalogue({
    plans: [{ code: 'teacher_free', features_off: ['quiz_ai'] }, { code: 'teacher_pro' }],
  });
  const v = r.plansView({ me: me({ code: 'teacher_free', status: 'free' }), personal: some, organization });
  assert.equal(card(v, 'free').off, 'Not included: quiz ai');
  assert.equal(card(v, 'personal').off, null);
});
