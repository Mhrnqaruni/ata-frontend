// The words of credits on screen (Phase 1.61, design §5): amounts as "8,000", dates as "1 January", and the lines of Usage, the
// price list, the plan card, the Members column and the refusal. One place, so the copy is read and changed together. Pure.
// Area: settings

const UK = 'Europe/London';
const DAY = 24 * 60 * 60 * 1000;
const FAR = 330 * DAY; // a date this far away gets its year

const dayMonth = new Intl.DateTimeFormat('en-GB', { timeZone: UK, day: 'numeric', month: 'long' });
const dayMonthYear = new Intl.DateTimeFormat('en-GB', { timeZone: UK, day: 'numeric', month: 'long', year: 'numeric' });
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** A whole amount as teachers read it: 8000 becomes "8,000" (en-GB). */
export const figure = (n) => (Number.isFinite(n) ? n : 0).toLocaleString('en-GB');

/** "1 credit", "8,000 credits". */
export const creditsOf = (n) => `${figure(n)} ${n === 1 ? 'credit' : 'credits'}`;

// "1 January", with the year only when the day is almost a year away or more. '' for an instant that can't be read.
function show(ms, now) {
  if (!Number.isFinite(ms)) return '';
  const far = Math.abs(ms - now) > FAR;
  return (far ? dayMonthYear : dayMonth).format(new Date(ms));
}

/** The UK day of an instant, for where something starts or renews: "1 January". */
export const creditDate = (iso, now = Date.now()) => show(Date.parse(iso ?? ''), now);

/** The UK day an end closes (the instant less 1 ms, so an end at 00:00 on 7 Jan is the 6th): "6 January". */
export function creditEnd(iso, now = Date.now()) {
  if (typeof iso === 'string' && DATE_ONLY.test(iso)) return show(Date.parse(`${iso}T12:00:00Z`), now);
  return show(Date.parse(iso ?? '') - 1, now);
}

/** "100 extra credits from MySmartTeach (until 31 January)", the end left out when the grant has none. */
const until = (date) => (date ? `until ${date}` : 'no end date');

export const CREDITS = {
  // ── The line under the Usage title (design §3.4)
  headerMonth: (limit) => (limit === null ? 'No credit limit' : `${figure(limit)} credits a month`),
  headerTrial: (date) => (date ? `Trial until ${date}` : 'Trial'),

  // ── "Your credits"
  title: 'Your credits',
  leftWord: 'credits left',
  meterMonth: 'Credits used this month',
  meterTrial: 'Credits used',
  usedMonth: (used, limit) => `${figure(used)} of ${figure(limit)} credits used this month`,
  usedTrial: (used, limit) => `${figure(used)} of ${figure(limit)} credits used`,
  usedOnly: (used) => `${figure(used)} credits used`,
  renew: (date) => `Credits renew on ${date}`,
  runningLow: 'Running low',
  noneLeft: 'None left',
  waitsMonth: (date) => `When they run out, you can't start new AI work until ${date}.`,
  waitsTrial: (date) => `When they run out, you can't start new AI work until your trial ends on ${date}.`,
  noneMonth: (date) => `You can't start new AI work until ${date}.`,
  noneTrial: (date) => `You can't start new AI work until your trial ends on ${date}.`,
  trial: (limit, end, after) =>
    `Your trial: ${figure(limit)} credits${end ? ` · ends ${end}` : ''}${
      after?.plan && after.limit !== null ? ` · then ${figure(after.limit)} a month on ${after.plan}` : ''
    }`,
  trialUnused: (end) => `Unused trial credits end on ${end}.`,
  orgTrialMember: (end, admin) =>
    `Your organisation's trial ends on ${end}. Ask an admin${admin ? ` (${admin})` : ''} about what comes next.`,
  orgTrialAdmin: (end, org) => `After ${end}, AI work in ${org || 'your organisation'} pauses until it has a plan. `,
  contactUs: 'Contact us',
  ended: "This organisation's plan has ended, so new AI work is paused.",
  firstClass: (n) => `Includes ${figure(n)} credits for your first class (no end date)`,
  extra: (n, date) => `Includes ${figure(n)} extra credits from MySmartTeach (${until(date)})`,
  held: (n) => `${figure(n)} held for work in progress`,
  seeMembers: "See each teacher's usage in Members",

  // ── A teacher's credits in an organisation: the Members column and the teacher pop-up's stat (design §3.3)
  memberMonth: 'Credits this month',
  memberTrial: 'Credits in the trial',
  memberOf: (n) => `of ${figure(n)}`,
  memberCell: (used, limit) => `${figure(used)} of ${figure(limit)}`,

  // ── Plan and billing (design §3.8): the allowance line, and the organisation's per-teacher line
  planMonth: (limit, date) => `${figure(limit)} credits a month${date ? ` · credits renew on ${date}` : ''}`,
  planTrial: (limit, end) => `${figure(limit)} credits for your trial${end ? ` · ends ${end}` : ''}`,
  perTeacher: (limit) => `${figure(limit)} credits a month for each teacher`,
  seeUsage: 'See your usage →',
  runningLowTail: ' · running low',

  // ── The refusal (design §3.7, §5)
  refusalTitle: 'Not enough credits',
  needs: (n, atLeast) => `This needs ${atLeast ? 'at least ' : ''}${creditsOf(n)}.`,
  haveLeft: (n) => `You have ${figure(n)} left.`,
  haveLeftIn: (n, org) => `You have ${creditsOf(n)} left in ${org}.`,
  backMonth: (date) => `Your credits renew on ${date}.`,
  backTrial: (limit, end, after) =>
    `You've used your trial's ${figure(limit)} credits. Your trial ends on ${end}.${
      after?.plan && after.limit !== null
        ? ` Then you get ${figure(after.limit)} credits a month on ${after.plan}.`
        : ''
    }`,
  // Quick paused at its last check (Phase 1.62, SOT-7): the papers stay, and it goes on once the credits are there
  handoffKept: 'Your papers are kept. Quick carries on from here when you have enough credits.',
  askAdmin: (who) => `Ask an admin (${who}) for more.`,
  fewerTitle: (n) => `Grade up to ${n} ${n === 1 ? 'paper' : 'papers'} now`,
  fewerLine: 'Remove papers until they fit, then start grading',
  prepareTitle: (n) => `Prepare for ${n} ${n === 1 ? 'student' : 'students'} now`,
  prepareLine: (n) => `The first ${n} waiting ${n === 1 ? 'student' : 'students'}, in this list's order`,
  contactTitle: 'Contact us',
  contactLine: 'Ask the MySmartTeach team for more credits',
  upgradeTitle: 'Upgrade',
  upgradeLine: 'See the plans and choose one',

  // ── The cost before the action (design §3.7)
  costAbout: 'About ',
  costAtLeast: 'At least ',
  costCredits: ' credits',
  costYouHave: ' · you have ',
  costNotEnough: ' · not enough for all of these',

  // ── "What things cost" (SOT-1.9: every kind of AI work once, with its cost or why it is free)
  costsTitle: 'What things cost',
  costRows: [
    { key: 'script', name: 'Marking', hint: (pages) => `per ${pages} pages of a student's paper` },
    { key: 'feedback_document', name: 'A feedback document for one student' },
    { key: 'quiz_ai', name: 'A quiz made with AI or imported' },
    { key: 'assessment', name: 'Starting an assessment' },
    {
      key: 'other',
      name: 'Other AI help',
      hint: () => 'a Smart toolkit request, an Assistant message, reading a class list',
    },
  ],
  free: "Free: AI feedback on students' homework and quiz answers, and results analysis.",
  repeats: 'Doing something again costs the same as the first time. Work that fails costs nothing.',

  // ── "Where your credits went"
  wentTitle: 'Where your credits went',
  last12: 'Last 12 months',
  noneYet: 'No credits used yet this month.',
  actions: {
    script: { name: 'Marking scripts', count: (n) => `${figure(n)} ${n === 1 ? 'script' : 'scripts'}` },
    feedback_document: {
      name: 'Feedback documents',
      count: (n) => `${figure(n)} ${n === 1 ? 'document' : 'documents'}`,
    },
    quiz_ai: { name: 'Quizzes made with AI or imported', count: (n) => `${figure(n)} ${n === 1 ? 'quiz' : 'quizzes'}` },
    assessment: {
      name: 'Starting assessments',
      count: (n) => `${figure(n)} ${n === 1 ? 'assessment' : 'assessments'}`,
    },
    other: { name: 'Other AI help', count: (n) => `${figure(n)} ${n === 1 ? 'request' : 'requests'}` },
  },
};
