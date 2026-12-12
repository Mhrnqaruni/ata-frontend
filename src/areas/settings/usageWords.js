// The words of Settings → Usage (Phase 1.53, design §3.5 and §5, with design §0: a "Today" row for each daily limit, "34 of 30
// used", units held by work in progress, and "Resets at midnight UK time"). One place, so the copy is read and changed together.
// Area: settings

export const USAGE = {
  units: {
    script: 'Marked scripts',
    assessment: 'Assessments started',
    feedback_document: 'Feedback documents',
    quiz_ai: 'Quizzes made with AI',
    other: 'Smart toolkit, Assistant and more',
    credits: 'Credits',
  },
  inAll: (label) => `${label} in all`,
  thisMonth: 'This month',
  today: 'Today',
  header: (plan, reset) => (reset ? `${plan} · resets on ${reset}` : plan),
  // `days` is null when it isn't known: no days then, never "0 days left"; on the last day, "ends today".
  headerTrial: (plan, reset, days) => {
    const left = days === null ? '' : days === 0 ? ', ends today' : `, ${days} ${days === 1 ? 'day' : 'days'} left`;
    return `${plan}, free trial${left}${reset ? ` · resets on ${reset}` : ''}`;
  },
  headerEarly: (plan, reset) => `${plan}, early access${reset ? ` · resets on ${reset}` : ''}`,
  used: (used, limit) => `${used} of ${limit} used`,
  usedOnly: (used) => `${used} used`,
  usedIncluded: (used, included) => `${used} used · ${included} included`,
  noLimit: 'No limit',
  left: (n) => `${n} left`,
  leftMonth: (n, all) => `${n} left this month · ${all} in all`,
  leftToday: (n) => `${n} left · resets at midnight UK time`,
  leftUntil: (n, ceiling) => `${n} left until ${ceiling}`,
  ceilingBefore: 'Fair-use limit reached. ',
  getInTouch: 'Get in touch',
  ceilingAfter: ' for more.',
  held: (n) => `${n} held by work in progress`,
  firstSet: 'First class set',
  extra: 'Extra from MySmartTeach',
  extraUntil: (date) => `Extra from MySmartTeach · until ${date}`,
  grantLeft: (left, total) => (total ? `${left} of ${total} left` : `${left} left`),
  seeTeachers: "See each teacher's usage in organisation settings",
  loadFailed: "Couldn't load your usage. Try again.",
  planLoadFailed: "Couldn't load your plan. Try again.",
  retry: 'Retry',
};

export const HISTORY = {
  title: 'History',
  month: 'Month',
  kind: 'Kind',
  used: 'Used',
  chartTitle: 'Marked scripts per day',
  chartLabel: (month, peak) => `Marked scripts per day in ${month}: the most in one day was ${peak}`,
  tip: (day, n) => `${day}: ${n} ${n === 1 ? 'script' : 'scripts'}`,
  showTable: 'Show as table',
  showChart: 'Show as chart',
  day: 'Day',
  scripts: 'Scripts',
  byAssessment: 'By assessment',
  assessment: 'Assessment',
  date: 'Date',
  showAll: 'Show all',
  none: 'Nothing used this month.',
  noAssessments: 'No assessments marked this month.',
};
