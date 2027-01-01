// The words of the plans page (Phase 1.67, design §5.1): the sentence under the title, the three cards in the website's
// words, "Every plan includes" and the links out. One place, so the copy is read and changed together. Pure.
// Area: settings

// A date never breaks across lines (design §3.1): "31 Aug 2027" keeps its parts together.
const day = (date) => String(date ?? '').replace(/ /g, '\u00a0');

// The website's own pages: contact, and the demo form preset to a quote or a pilot (design §3.1, SOT-7.2).
export const LINKS = {
  contact: 'https://mysmartteach.com/contact/',
  quote: 'https://mysmartteach.com/request-a-demo/?type=quote',
  pilot: 'https://mysmartteach.com/request-a-demo/?type=pilot',
};

// The one sentence under the title: the plan and its end, and what comes next, in Settings' words. `date` may be ''.
export const PLANS = {
  title: 'Plans',
  soon: 'Plans start soon.',
  free: (plan) => `You have ${plan}.`,
  trial: (plan, date) =>
    date
      ? `You have a free trial of ${plan} until ${day(date)}, then you'll move to Teacher Free.`
      : `You have a free trial of ${plan}, then you'll move to Teacher Free.`,
  early: (plan, date) =>
    date
      ? `You have ${plan}, free in early access until ${day(date)}. Nothing is charged automatically.`
      : `You have ${plan}, free in early access. Nothing is charged automatically.`,
  given: (plan, date) =>
    date ? `You have ${plan} until ${day(date)}, then you'll move to Teacher Free.` : `You have ${plan}.`,
  paid: (plan, date) => (date ? `You have ${plan}, paid until ${day(date)}.` : `You have ${plan}.`),
  org: (org, plan, date) =>
    date ? `${org} is on the ${plan} plan until ${day(date)}.` : `${org} is on the ${plan} plan.`,
  orgTrial: (org, plan, date) =>
    date
      ? `${org} is on a free trial of the ${plan} plan until ${day(date)}.`
      : `${org} is on a free trial of the ${plan} plan.`,
  pausedAdmin: (org) =>
    `AI work is paused for every teacher in ${org} until it has a plan. Students carry on as normal.`,
  pausedMember: (org) =>
    `AI work is paused for every teacher in ${org} until an admin chooses a plan. Students carry on as normal.`,
  // In Personal, after the sentence, when all their classes are in the organisation (Phase 1.58)
  notThere: (org) => `A plan for Personal doesn’t count in ${org}.`,
  loadFailed: "We couldn't load plans.",
};

// The three cards (design §5.1): the title in the human's words, then who it's for, starting with the plan's own name.
export const CARDS = {
  free: { title: 'Free', name: 'Teacher Free', who: ', for trying it out or marking now and then.' },
  personal: { title: 'Personal', name: 'Teacher Pro', who: ', for a teacher who marks every week.' },
  organization: { title: 'Organisation', name: 'Department or School', who: ', with Teacher Pro for every teacher.' },
  // The big number's unit
  credits: 'credits a month',
  creditsEach: 'credits a month for each teacher',
  scriptsMonth: 'marked scripts a month',
  range: (low, high) => `${low} to ${high}`,
  // What it gets you
  scripts: (n) => `Enough to mark about ${n} scripts`,
  seats: (n) => `For ${n} or more teachers, in one shared space`,
  // Actions, or what stands in a button's place
  freeForGood: 'Free for good',
  contact: 'Contact us',
  quote: 'Get a quote',
  admins: 'Your admins look after this plan.',
  // The notes of a card you're not on
  freeNote: 'When Teacher Pro ends, you move here. Nothing is deleted.',
  personalNote: "Pricing is being finalised. Contact us and we'll set you up.",
  // Free's and Personal's note in an organisation's space, so neither reads as a way to change the school's plan (K3)
  ownSpace: 'For your own Personal space.',
  notHere: (org) => `It doesn’t count in ${org}.`, // Personal's, when all their classes are here (Phase 1.58)
  // The whole phrase is the link, with its icon at the end, so the icon doesn't split it (design §3.1)
  pilot: { before: 'Or start with ', link: 'a free pilot of 2\u00a0to\u00a04\u00a0weeks', after: '.' },
  // The current card's note says what its button is for, with the plan's end (design §3.1): the same words for a trial,
  // early access, a plan from MySmartTeach and a voucher
  keep: (date) => `To keep Teacher Pro after ${day(date)}, contact us.`,
  renew: 'To renew, contact us.',
  // The organisation's, for its admins, by the same rule: a trial isn't renewed, so only an invoice's note says renew (L5)
  orgRenew: 'To add teachers or renew, get a quote.',
  orgKeep: (plan, date) => `To keep the ${plan} plan after ${day(date)}, get a quote.`,
  orgAdd: 'To add teachers, get a quote.',
  voucher: { before: 'Or start now with ', link: 'an organisation voucher', after: '.' },
  notIncluded: (list) => `Not included: ${list}`,
  // The chip
  yours: 'Your plan',
  paused: 'Paused',
  opensNewTab: '(opens in a new tab)',
};

// "Every plan includes" (design §3.1 item 3, the website's features, R2).
export const INCLUDES = {
  title: 'Every plan includes',
  items: [
    'Marking against your own mark scheme',
    'Lesson plans, slides and worksheets',
    'Live quizzes',
    'Progress reports and learning gaps',
    'An assistant that knows your classes',
    'Parent mode, for learning at home',
  ],
  credits: 'Credits pay for all the AI work, not only marking.',
  costs: 'See credits per task',
};
