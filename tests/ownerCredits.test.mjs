// Credits where the owner looks (Phase 1.62, lane C3; design §3.8-3.13, SOT-9.1): a teacher's tile and caption and the
// one-line Limits, the members, the lists' "Credits used", Over fair use's credit rows, and the one running-out colour.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FAIR_USE_EMPTY,
  FAIR_USE_NOW,
  FAIR_USE_SUBTITLE,
  FAIR_USE_TITLE,
  MEMBERS_ID,
  creditLimit,
  creditTile,
  creditsOn,
  extraOf,
  fairUseGrant,
  fairUseMonth,
  fairUseRow,
  memberRows,
  membersNote,
  membersTitle,
  orgCredits,
  orgCreditsUsed,
  percentOf,
  periodLines,
  runningOut,
  toneClass,
  trialEndDay,
  userCreditsUsed,
} from '../src/areas/owner/billing/ownerCredits.js';

const NOW = new Date('2026-11-24T12:00:00Z');
// A teacher's credits row as the owner's space detail carries it (SOT-10): the month's, then a running trial's.
const MONTH = {
  period: 'month',
  limit: 2000,
  used: 1240,
  left: 760,
  held: 0,
  resets_at: '2026-12-01T00:00:00Z',
  ends_at: null,
};
const TRIAL = { ...MONTH, period: 'total', resets_at: null, ends_at: '2026-12-17T23:59:00Z' };
const USAGE = { credits: 1240, tokens: 182400, cost_usd: 12.4, resets_at: '2026-12-01T00:00:00Z' };

test('the running-out rule: used up is bad, 80% to 99% is warn, below that is plain', () => {
  assert.equal(runningOut(100, 500), 'bad');
  assert.equal(runningOut(103, null), 'bad');
  assert.equal(runningOut(50, 0), 'bad');
  assert.equal(runningOut(99, 50), 'warn');
  assert.equal(runningOut(80, 1600), 'warn');
  assert.equal(runningOut(79, 1600), null);
  assert.equal(runningOut(null, null), null);
  assert.equal(runningOut(0), null);
  assert.equal(toneClass('bad'), 'owner-run-bad');
  assert.equal(toneClass('warn'), 'owner-run-warn');
  assert.equal(toneClass(null), undefined);
});

test('a share is a whole percent rounded down, as the server writes it, and none without a limit', () => {
  assert.equal(percentOf(1599, 2000), 79);
  assert.equal(percentOf(1600, 2000), 80);
  assert.equal(percentOf(2100, 2000), 105);
  assert.equal(percentOf(5, null), null);
  assert.equal(percentOf(5, 0), null);
});

test('the tile leads with what is left, and says when the credits renew', () => {
  assert.deepEqual(creditTile(MONTH), {
    label: 'Credits this month',
    value: '760 left',
    context: '1,240 of 2,000 used · renews 1 Dec',
    tone: null,
  });
});

test('on a trial the tile is "Trial credits" and says when the trial ends', () => {
  assert.deepEqual(creditTile(TRIAL), {
    label: 'Trial credits',
    value: '760 left',
    context: '1,240 of 2,000 used · the trial ends 17 Dec',
    tone: null,
  });
});

test('the tile names the day with no year, even across New Year, as the design does; the caption keeps its year', () => {
  // In December the credits renew on 1 Jan 2027: the tile says "renews 1 Jan", and the caption below it "1 Jan 2027".
  const december = new Date('2026-12-09T12:00:00Z');
  const row = { ...MONTH, resets_at: '2027-01-01T00:00:00Z' };
  assert.equal(creditTile(row).context, '1,240 of 2,000 used · renews 1 Jan');
  assert.equal(
    periodLines({ ...USAGE, resets_at: '2027-01-01T00:00:00Z' }, row, december)[0],
    'This month, in UK time. It resets on 1 Jan 2027. Total: 1,240 credits.'
  );
  // The day is London's: a month that renews at midnight in British Summer Time is the 1st there, not the day before.
  assert.equal(
    creditTile({ ...MONTH, resets_at: '2026-06-30T23:00:00Z' }).context,
    '1,240 of 2,000 used · renews 1 Jul'
  );
  assert.equal(
    creditTile({ ...TRIAL, ends_at: '2027-01-05T23:59:00Z' }).context,
    '1,240 of 2,000 used · the trial ends 5 Jan'
  );
});

test("a trial's end reads its last UK day on the tile, as the Plan section's ends_on (QA-162-6)", () => {
  // The API's ends_at is the instant the trial ends, the midnight after its last day: 24 Dec ends at 25 Dec 00:00 UTC.
  const winter = { ...TRIAL, ends_at: '2026-12-25T00:00:00Z' };
  assert.equal(trialEndDay('2026-12-25T00:00:00Z'), '24 Dec');
  assert.equal(creditTile(winter).context, '1,240 of 2,000 used · the trial ends 24 Dec');
  assert.equal(periodLines(USAGE, winter, NOW)[0], 'This month, in UK time. Total: 1,240 credits.'); // the box: D-QD-2
  // In British Summer Time the midnight after 24 Jun is 23:00 UTC on the 24th: still 24 Jun.
  const summer = { ...TRIAL, ends_at: '2026-06-24T23:00:00Z' };
  assert.equal(trialEndDay('2026-06-24T23:00:00Z'), '24 Jun');
  assert.equal(creditTile(summer).context, '1,240 of 2,000 used · the trial ends 24 Jun');
  // The caption keeps the year when the last day is in another year; the tile never shows one.
  assert.equal(trialEndDay('2027-01-01T00:00:00Z', new Date('2026-12-20T12:00:00Z')), '31 Dec');
  assert.equal(trialEndDay('2027-01-06T00:00:00Z', new Date('2026-12-20T12:00:00Z')), '5 Jan 2027');
});

test('extra credits are counted in "left" and named in the used line', () => {
  const row = { ...MONTH, left: 1260 };
  assert.equal(extraOf(row), 500);
  const tile = creditTile(row);
  assert.equal(tile.value, '1,260 left');
  assert.equal(tile.context, '1,240 of 2,000 + 500 extra used · renews 1 Dec');
  assert.equal(extraOf(MONTH), 0);
  // The plan's own credits are spent and the grant is being used: the extra is what is left of it, plus what it covered.
  assert.equal(extraOf({ ...MONTH, used: 2100, left: 400 }), 500);
  assert.equal(extraOf({ ...MONTH, limit: null, left: null }), 0);
});

test('with none left the tile says so in the bad colour and drops the renewal', () => {
  const tile = creditTile({ ...MONTH, used: 2000, left: 0 });
  assert.equal(tile.value, '0 left');
  assert.equal(tile.context, "Can't start new AI work · 2,000 of 2,000 used");
  assert.equal(tile.tone, 'bad');
  // Extra used up as well: the used line still names it.
  assert.equal(
    creditTile({ ...MONTH, used: 2500, left: 0 }).context,
    "Can't start new AI work · 2,500 of 2,000 + 500 extra used"
  );
  assert.equal(creditTile({ ...MONTH, left: -20 }).value, '0 left');
});

test('the tile takes the warn colour from 80% of its room, and the bad colour when nothing is left (D-QD-1)', () => {
  assert.equal(creditTile({ ...MONTH, used: 1700, left: 300 }).tone, 'warn');
  assert.equal(creditTile({ ...MONTH, used: 1999, left: 1 }).tone, 'warn');
  assert.equal(creditTile({ ...MONTH, used: 2000, left: 500 }).tone, 'warn'); // 80% of 2,500 with the extra
  assert.equal(creditTile({ ...MONTH, used: 2000, left: 0 }).tone, 'bad');
  assert.equal(creditTile({ ...MONTH, used: 100, left: 1900 }).tone, null);
});

test('a teacher with no limit reads "No limit", and credits off give no tile at all', () => {
  const tile = creditTile({ ...MONTH, limit: null, left: null });
  assert.equal(tile.value, 'No limit');
  assert.equal(tile.context, '1,240 used · renews 1 Dec');
  assert.equal(creditTile(null), null);
  assert.equal(creditTile(undefined), null);
});

test('This period keeps its caption with the credit total, and the AI calls move to a line of their own (D12)', () => {
  assert.deepEqual(periodLines(USAGE, MONTH, NOW), [
    'This month, in UK time. It resets on 1 Dec. Total: 1,240 credits.',
    'AI calls this month (every AI call, including any before credits started): 182,400 tokens · $12.40',
  ]);
});

test("on a trial the box still says This month, with the same second line: the trial is the tile's (D-QD-2)", () => {
  assert.deepEqual(periodLines(USAGE, TRIAL, NOW), [
    'This month, in UK time. Total: 1,240 credits.',
    'AI calls this month (every AI call, including any before credits started): 182,400 tokens · $12.40',
  ]);
  assert.equal(
    periodLines(USAGE, { ...TRIAL, ends_at: null }, NOW)[0],
    'This month, in UK time. Total: 1,240 credits.'
  );
});

test("This period's Total is the table's own sum, the month's, while the tile has the trial's (QA-162-5, D-QD-2)", () => {
  // QA's trial teacher: 32 credits in this month's ledger from before credits started, none counted against the trial.
  const early = { ...USAGE, credits: 32 };
  const trial = { ...TRIAL, used: 0, left: 2300 };
  assert.deepEqual(periodLines(early, trial, NOW), [
    'This month, in UK time. Total: 32 credits.',
    'AI calls this month (every AI call, including any before credits started): 182,400 tokens · $12.40',
  ]);
  assert.equal(creditTile(trial).context, '0 of 2,000 + 300 extra used · the trial ends 17 Dec');
  // A month's row counts the whole UK month, so its Total is the ledger's and the words stay as they were.
  assert.deepEqual(periodLines(USAGE, MONTH, NOW), [
    'This month, in UK time. It resets on 1 Dec. Total: 1,240 credits.',
    'AI calls this month (every AI call, including any before credits started): 182,400 tokens · $12.40',
  ]);
  // The Total is always the table's sum, whatever the row's used.
  assert.equal(
    periodLines(USAGE, { ...MONTH, used: 900 }, NOW)[0],
    'This month, in UK time. It resets on 1 Dec. Total: 1,240 credits.'
  );
});

test("without credits the caption is today's single line, units and all", () => {
  assert.deepEqual(periodLines(USAGE, null, NOW), [
    'This month, in UK time. It resets on 1 Dec. Total: 1,240 credits · 182,400 tokens · $12.40 estimated cost.',
  ]);
  assert.deepEqual(periodLines({ ...USAGE, cost_usd: null }, undefined, NOW), [
    'This month, in UK time. It resets on 1 Dec. Total: 1,240 credits · 182,400 tokens · — estimated cost.',
  ]);
});

test('Limits is one line, "from the plan", and says what a change did and until when', () => {
  const plan = { month: 2000 };
  assert.deepEqual(creditLimit({ plan, row: MONTH }, NOW), {
    lead: 'Credits a month: 2,000',
    rest: 'from the plan',
  });
  const change = { unit: 'credits', period: 'month', value: 2500, expires_at: '2026-12-31T00:00:00Z', user_id: null };
  assert.equal(
    creditLimit({ plan, row: { ...MONTH, limit: 2500 }, overrides: [change] }, NOW).rest,
    'from the plan · 2,500 with a change until 31 Dec'
  );
  // No end date: the change simply has no "until"; a limit removed reads "No limit".
  assert.equal(
    creditLimit({ plan, row: { ...MONTH, limit: 2500 }, overrides: [{ ...change, expires_at: null }] }, NOW).rest,
    'from the plan · 2,500 with a change'
  );
  assert.equal(
    creditLimit({ plan, row: { ...MONTH, limit: null, left: null }, overrides: [{ ...change, value: null }] }, NOW)
      .rest,
    'from the plan · No limit with a change until 31 Dec'
  );
  // Another member's change, or another unit's, isn't this account's.
  assert.equal(
    creditLimit({ plan, row: { ...MONTH, limit: 2500 }, overrides: [{ ...change, user_id: 'u1' }] }, NOW).rest,
    'from the plan · 2,500 with a change'
  );
});

test('on a trial, Limits says "Credits for the trial"', () => {
  assert.deepEqual(creditLimit({ plan: { total: 2000 }, row: TRIAL }, NOW), {
    lead: 'Credits for the trial: 2,000',
    rest: 'from the plan',
  });
});

// An organisation's usage block as the owner's space detail carries it (SOT-10): the month's credits, the teachers with
// use (uncapped) and those with none left, and each member's credits row, which the owner reads on the member's own row.
const member = (name, used, limit, left, pct, extra = {}) => ({
  user_id: `u-${name}`,
  name,
  email: `${name.toLowerCase()}@example.test`,
  units: {},
  pct,
  credits: { used, limit, left },
  ...extra,
});
const MEMBERS = [
  member('Priya', 6420, 8000, 1580, 80),
  member('Tom', 8000, 8000, 0, 100),
  member('Omar', 4100, 8000, 3900, 51),
  member('Leah', 7950, 8000, 50, 99),
];
const ORG = { credits: 61200, members: MEMBERS, members_total: 33, none_left: 2 };

test('an organisation reads "Credits this month: 61,200 used by 33 teachers", and what each one gets', () => {
  assert.deepEqual(orgCredits(ORG, { month: 8000 }), {
    title: 'Credits this month: 61,200 used by 33 teachers',
    line: '8,000 a month for each teacher',
    noneLeft: '2 have none left',
  });
});

test('"none left" is left out at 0, and says "has" for one; one teacher is "1 teacher"', () => {
  assert.equal(orgCredits({ ...ORG, none_left: 0 }, { month: 8000 }).noneLeft, null);
  assert.equal(orgCredits({ ...ORG, none_left: undefined }, { month: 8000 }).noneLeft, null);
  assert.equal(orgCredits({ ...ORG, none_left: 1 }, { month: 8000 }).noneLeft, '1 has none left');
  assert.equal(
    orgCredits({ ...ORG, members_total: 1 }, { month: 8000 }).title,
    'Credits this month: 61,200 used by 1 teacher'
  );
  // Nobody used any: no "by 0 teachers". Without the count the list's length stands in for it.
  assert.equal(
    orgCredits({ ...ORG, credits: 0, members_total: 0 }, { month: 8000 }).title,
    'Credits this month: 0 used'
  );
  assert.equal(
    orgCredits({ ...ORG, members_total: undefined }, { month: 8000 }).title,
    'Credits this month: 61,200 used by 4 teachers'
  );
});

test("an organisation's trial says what each teacher gets for the trial, and never a school total", () => {
  assert.equal(orgCredits(ORG, { total: 2000 }).line, '2,000 for the trial for each teacher');
  assert.ok(!/school/i.test(orgCredits(ORG, { month: 8000 }).line));
});

test("an organisation's Limits reads per teacher, and a change to the whole organisation is named", () => {
  const plan = { month: 8000 };
  assert.deepEqual(creditLimit({ plan, organization: true }, NOW), {
    lead: 'Credits a month: 8,000 for each teacher',
    rest: 'from the plan',
  });
  const change = { unit: 'credits', period: 'month', value: 9000, expires_at: '2026-12-31T00:00:00Z', user_id: null };
  assert.equal(
    creditLimit({ plan, overrides: [change], organization: true }, NOW).rest,
    'from the plan · 9,000 with a change until 31 Dec'
  );
  // A change that matches the plan, or one for a single member (it shows on the member's row), adds nothing.
  assert.equal(
    creditLimit({ plan, overrides: [{ ...change, value: 8000 }], organization: true }, NOW).rest,
    'from the plan'
  );
  assert.equal(
    creditLimit({ plan, overrides: [{ ...change, user_id: 'u1' }], organization: true }, NOW).rest,
    'from the plan'
  );
  assert.equal(
    creditLimit({ plan, overrides: [{ ...change, value: null }], organization: true }, NOW).rest,
    'from the plan · No limit with a change until 31 Dec'
  );
});

test("Members are in order of credits left, fewest first, with each one's own share", () => {
  const rows = memberRows(MEMBERS);
  assert.deepEqual(
    rows.map((row) => [row.name, row.used, row.left, row.tone]),
    [
      ['Tom', '8,000 (100%)', '0', 'bad'],
      ['Leah', '7,950 (99%)', '50', 'warn'],
      ['Priya', '6,420 (80%)', '1,580', 'warn'],
      ['Omar', '4,100 (51%)', '3,900', null],
    ]
  );
  assert.equal(rows[0].user_id, 'u-Tom');
  assert.equal(rows[0].email, 'tom@example.test');
  // The name opens the member's own page, with the id made safe for an address; "2 have none left" scrolls to the table.
  assert.equal(rows[0].to, '/owner/users/u-Tom');
  assert.equal(memberRows([member('A/B c', 1, 8000, 7999, 0)])[0].to, '/owner/users/u-A%2FB%20c');
  assert.equal(MEMBERS_ID, 'members');
  assert.equal(memberRows(MEMBERS).length, 4);
});

test('a member with the same left keeps the server order, and one with no credits row or limit comes last', () => {
  const tie = [member('A', 100, 8000, 7900, 1), member('B', 100, 8000, 7900, 1), member('C', 0, 8000, 100, 0)];
  assert.deepEqual(
    memberRows(tie).map((row) => row.name),
    ['C', 'A', 'B']
  );
  const odd = [
    member('NoRow', 0, 0, 0, null, { credits: null }),
    member('NoLimit', 500, null, null, null),
    member('Low', 700, 800, 100, 87),
  ];
  const rows = memberRows(odd);
  assert.deepEqual(
    rows.map((row) => row.name),
    ['Low', 'NoRow', 'NoLimit']
  );
  assert.deepEqual(
    rows.map((row) => [row.used, row.left, row.tone]),
    [
      ['700 (87%)', '100', 'warn'],
      ['—', '—', null],
      ['500', 'No limit', null],
    ]
  );
});

test("a member's share comes from their credits when the row has no share, and the name falls back to the email", () => {
  const [row] = memberRows([
    { user_id: 'u1', name: null, email: 'x@example.test', credits: { used: 1600, limit: 2000, left: 400 } },
  ]);
  assert.equal(row.name, 'x@example.test');
  assert.equal(row.email, null);
  assert.equal(row.used, '1,600 (80%)');
  assert.equal(row.tone, 'warn');
});

test('the title counts every teacher with use, and a capped list says so in its last line', () => {
  assert.equal(membersTitle(ORG), 'Members (33)');
  assert.equal(membersTitle({ ...ORG, members_total: undefined }), 'Members (4)');
  assert.equal(membersNote({ ...ORG, members_total: 4 }), null);
  assert.equal(membersNote(ORG), 'The 4 with the fewest credits left are shown.');
  const hundred = { members: new Array(100).fill(MEMBERS[0]), members_total: 150 };
  assert.equal(membersNote(hundred), 'The 100 with the fewest credits left are shown.');
});

test('Users reads "1,240 (62%)" in the running-out colours, and a dash for a parent or while credits are off', () => {
  assert.deepEqual(userCreditsUsed({ credits_used: 1240, usage_pct: 62 }), { text: '1,240 (62%)', tone: null });
  assert.deepEqual(userCreditsUsed({ credits_used: 1700, usage_pct: 85 }), { text: '1,700 (85%)', tone: 'warn' });
  assert.deepEqual(userCreditsUsed({ credits_used: 1600, usage_pct: 80 }), { text: '1,600 (80%)', tone: 'warn' });
  assert.deepEqual(userCreditsUsed({ credits_used: 500, usage_pct: 100 }), { text: '500 (100%)', tone: 'bad' });
  assert.deepEqual(userCreditsUsed({ credits_used: 2100, usage_pct: 105 }), { text: '2,100 (105%)', tone: 'bad' });
  assert.deepEqual(userCreditsUsed({ credits_used: 0, usage_pct: 0 }), { text: '0 (0%)', tone: null });
  assert.deepEqual(userCreditsUsed({ credits_used: 500, usage_pct: null }), { text: '500', tone: null });
  // A parent has no plan block, and credits off gives no credits number: both are a dash.
  assert.equal(userCreditsUsed(null), null);
  assert.equal(userCreditsUsed({ credits_used: null, usage_pct: 40 }), null);
  assert.equal(userCreditsUsed({ usage_pct: 40 }), null);
});

test('Organizations reads "61,200 used · fullest teacher 99%", or "0 used", and the fullest teacher takes the colour', () => {
  assert.deepEqual(orgCreditsUsed({ credits_used: 61200, usage_pct: 99 }), {
    used: '61,200 used',
    fullest: 'fullest teacher 99%',
    tone: 'warn',
  });
  assert.deepEqual(orgCreditsUsed({ credits_used: 9100, usage_pct: 100 }), {
    used: '9,100 used',
    fullest: 'fullest teacher 100%',
    tone: 'bad',
  });
  assert.deepEqual(orgCreditsUsed({ credits_used: 1240, usage_pct: 62 }), {
    used: '1,240 used',
    fullest: 'fullest teacher 62%',
    tone: null,
  });
  // Nobody used any: just "0 used". With no share known, the line is the used part alone.
  assert.deepEqual(orgCreditsUsed({ credits_used: 0, usage_pct: 0 }), { used: '0 used', fullest: null, tone: null });
  assert.deepEqual(orgCreditsUsed({ credits_used: 0, usage_pct: null }), { used: '0 used', fullest: null, tone: null });
  assert.deepEqual(orgCreditsUsed({ credits_used: 800, usage_pct: null }), {
    used: '800 used',
    fullest: null,
    tone: null,
  });
  // Credits off: no number, so a dash. There is never a school share in the line.
  assert.equal(orgCreditsUsed({ credits_used: null, usage_pct: 12 }), null);
  assert.equal(orgCreditsUsed({}), null);
  assert.ok(!/school/i.test(orgCreditsUsed({ credits_used: 61200, usage_pct: 99 }).fullest));
});

// An Over fair use row while credits are on (SOT-10, lane A2): unit "credits", no soft limit, and left, plan_name and status.
const FAIR = {
  space_id: 's1',
  user_id: 'u1',
  kind: 'organization',
  label: 'Oak Primary School',
  user_label: 'Leah Reed',
  unit: 'credits',
  used: 7950,
  limit: 8000,
  soft: false,
  ceiling: null,
  pct: 99,
  left: 50,
  plan_name: 'School',
  status: 'active',
};

test('Over fair use: the subtitle and empty line, and a row as the credits table shows it', () => {
  assert.equal(FAIR_USE_SUBTITLE, 'Teachers who have used 80% or more of their credits.');
  assert.equal(FAIR_USE_EMPTY, 'Nobody has used 80% of their credits.');
  assert.ok(!/this month/i.test(FAIR_USE_SUBTITLE));
  assert.deepEqual(fairUseRow(FAIR), {
    account: 'Leah Reed · Oak Primary School',
    plan: 'School',
    used: '7,950',
    allowance: '8,000',
    left: '50',
    share: '99%',
    tone: 'warn',
  });
});

test('Over fair use: a teacher in their own space reads once, a trial says so, and used up is bad', () => {
  const own = {
    ...FAIR,
    kind: 'personal',
    label: 'Ravi Cole',
    user_label: 'Ravi Cole',
    used: 500,
    limit: 500,
    pct: 100,
    left: 0,
    plan_name: 'Teacher Free',
    status: 'free',
  };
  assert.deepEqual(fairUseRow(own), {
    account: 'Ravi Cole',
    plan: 'Teacher Free',
    used: '500',
    allowance: '500',
    left: '0',
    share: '100%',
    tone: 'bad',
  });
  const trial = {
    ...own,
    label: 'Priya Farah',
    user_label: 'Priya Farah',
    used: 1640,
    limit: 2000,
    pct: 82,
    left: 360,
  };
  assert.equal(fairUseRow({ ...trial, plan_name: 'Teacher Pro', status: 'trial' }).plan, 'Teacher Pro · trial');
  assert.equal(fairUseRow({ ...trial, plan_name: 'Teacher Pro', status: 'trial' }).tone, 'warn');
  // Used up by what is left alone (the share lags), or by a limit changed down below what was used: bad, never negative.
  assert.equal(fairUseRow({ ...FAIR, pct: 97, left: 0 }).tone, 'bad');
  assert.deepEqual(
    [
      fairUseRow({ ...FAIR, used: 2100, limit: 2000, pct: 105, left: -100 }).left,
      fairUseRow({ ...FAIR, left: -100 }).tone,
    ],
    ['0', 'bad']
  );
});

test('Over fair use: 80% is warn, a missing share is worked out, and what is not known is a dash', () => {
  assert.equal(fairUseRow({ ...FAIR, pct: undefined, used: 6400, limit: 8000, left: 1600 }).share, '80%');
  assert.equal(fairUseRow({ ...FAIR, pct: 79, left: 1700 }).tone, null);
  const bare = fairUseRow({ ...FAIR, left: null, plan_name: null, status: null, pct: null, limit: null });
  assert.deepEqual([bare.left, bare.plan, bare.share, bare.allowance, bare.tone], ['—', '—', '—', 'No limit', null]);
});

test("Low on credits (design §3.19): the new name, and Grant extra opens on the row's space with its teacher", () => {
  assert.equal(FAIR_USE_TITLE, 'Low on credits');
  // an organisation: titled with the school, its teacher chosen, as a Members row opens it
  assert.deepEqual(fairUseGrant(FAIR), {
    spaceId: 's1',
    kind: 'organization',
    label: 'Oak Primary School',
    initial: { user_id: 'u1' },
  });
  // a teacher's own space: titled with the teacher, and no member to choose
  const own = { ...FAIR, kind: 'personal', space_id: 's2', label: 'Personal', user_label: 'Priya Farah' };
  assert.deepEqual(fairUseGrant(own), { spaceId: 's2', kind: 'personal', label: 'Priya Farah', initial: undefined });
  assert.equal(fairUseGrant({ ...own, user_label: null }).label, 'Personal', 'no teacher name: the space reads');
});

test('Low on credits asks for this month while credits are on, whatever the address says (QA-162-4)', () => {
  // Its credit rows are worked out for now, so an earlier month in the address would show today's numbers under it.
  assert.equal(fairUseMonth(true, '2026-11', '2026-12'), '2026-12');
  assert.equal(fairUseMonth(true, '2026-12', '2026-12'), '2026-12');
  // With credits off the stepper stays, and the address's month is the one asked for.
  assert.equal(fairUseMonth(false, '2026-11', '2026-12'), '2026-11');
  assert.equal(FAIR_USE_NOW, 'Now');
});

test('credits are on while the plan settings hold amounts, and taken as on until they are known', () => {
  assert.equal(creditsOn(undefined), true);
  assert.equal(creditsOn({ credit_amounts: { teacher_pro: 8000, school: 8000 } }), true);
  assert.equal(creditsOn({ credit_amounts: {} }), false);
  assert.equal(creditsOn({ credit_amounts: null }), false);
});

test('one rule paints every page: the same share is the same colour on the tile, Members, Users, Organizations and Over fair use', () => {
  // [share, colour] on an allowance of 2,000, from nothing used to over the limit.
  const cases = [
    [0, null],
    [50, null],
    [79, null],
    [80, 'warn'],
    [99, 'warn'],
    [100, 'bad'],
    [120, 'bad'],
  ];
  for (const [pct, tone] of cases) {
    const used = pct * 20;
    const left = Math.max(0, 2000 - used);
    const [row] = memberRows([member('M', used, 2000, left, pct)]);
    const tones = [
      creditTile({ ...MONTH, used, left, limit: 2000 }).tone,
      row.tone,
      userCreditsUsed({ credits_used: used, usage_pct: pct }).tone,
      orgCreditsUsed({ credits_used: used + 1, usage_pct: pct }).tone,
      fairUseRow({ ...FAIR, used, limit: 2000, pct, left }).tone,
    ];
    assert.deepEqual(tones, new Array(5).fill(tone), `${pct}%`);
  }
  // Nothing left is bad on every page that knows it, even where the share rounds below 100.
  assert.equal(creditTile({ ...MONTH, used: 1999, left: 0 }).tone, 'bad');
  assert.equal(memberRows([member('M', 1999, 2000, 0, 99)])[0].tone, 'bad');
  assert.equal(fairUseRow({ ...FAIR, used: 1999, limit: 2000, pct: 99, left: 0 }).tone, 'bad');
});

test("extra credits count in the tile's and the Members colour: no red right after a grant (D-QD-1)", () => {
  // 2,000 of 2,000 used and 300 extra: 87% of the room, so warn, not bad; with no extra it stays bad.
  assert.equal(creditTile({ ...MONTH, used: 2000, left: 300 }).tone, 'warn');
  assert.equal(creditTile({ ...MONTH, used: 2000, left: 0 }).tone, 'bad');
  assert.equal(creditTile({ ...MONTH, used: 2000, left: 2000 }).tone, null); // 50% of the room
  const [row] = memberRows([member('M', 2000, 2000, 300, 100)]);
  assert.equal(row.tone, 'warn');
  assert.equal(row.used, '2,000 (100%)'); // the share shown is still of the plan's amount
});

test('singulars read "1 credit", "1 token" and "1 teacher", and the plural otherwise', () => {
  const one = { ...USAGE, credits: 1, tokens: 1 };
  assert.equal(
    periodLines(one, null, NOW)[0],
    'This month, in UK time. It resets on 1 Dec. Total: 1 credit · 1 token · $12.40 estimated cost.'
  );
  assert.deepEqual(periodLines(one, { ...MONTH, used: 1 }, NOW), [
    'This month, in UK time. It resets on 1 Dec. Total: 1 credit.',
    'AI calls this month (every AI call, including any before credits started): 1 token · $12.40',
  ]);
  assert.equal(
    periodLines({ ...USAGE, credits: 0 }, MONTH, NOW)[0],
    'This month, in UK time. It resets on 1 Dec. Total: 0 credits.'
  );
  assert.equal(
    periodLines({ ...USAGE, credits: 8000 }, TRIAL, NOW)[0],
    'This month, in UK time. Total: 8,000 credits.'
  );
  assert.equal(
    orgCredits({ ...ORG, members_total: 1 }, { month: 8000 }).title,
    'Credits this month: 61,200 used by 1 teacher'
  );
  assert.equal(
    orgCredits({ ...ORG, members_total: 2 }, { month: 8000 }).title,
    'Credits this month: 61,200 used by 2 teachers'
  );
  assert.equal(orgCredits({ ...ORG, none_left: 1 }, { month: 8000 }).noneLeft, '1 has none left');
  assert.equal(orgCredits({ ...ORG, none_left: 2 }, { month: 8000 }).noneLeft, '2 have none left');
  // Where the count is not known the line keeps its dash and its plural, as before.
  assert.equal(
    periodLines({ ...USAGE, credits: null, tokens: null }, null, NOW)[0],
    'This month, in UK time. It resets on 1 Dec. Total: — credits · — tokens · $12.40 estimated cost.'
  );
});
