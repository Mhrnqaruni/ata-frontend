// The voucher box's words (Phase 1.67, design §5.1 and §5.2, SOT-4.5 polished): the box, what a voucher gives, the words
// under the field for each refusal, and done. One place, so the copy is read and changed together. Pure.
// Area: settings

// A date never breaks across lines: "14 Jan 2027" keeps its parts together.
const day = (date) => String(date ?? '').replace(/ /g, ' ');
const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;

export const VOUCHER = {
  // ── The code (step 1)
  title: 'Have a voucher?',
  placeholder: 'Voucher code',
  check: 'Check code',
  // The page header's action, which brings the box into view (design §3.1)
  action: 'Use a voucher',
  // `classes`: the organisation that has all their classes, or '' (Phase 1.58), so nobody uses one for the wrong place
  hintPersonal: (classes) =>
    classes ? `Your classes are in ${classes}. A plan for Personal doesn’t count there.` : '',
  hintAdmin: (org, classes) =>
    `Vouchers for ${org} change its plan. Personal ones go to your Personal space${classes ? ' and don’t count here' : ''}.`,
  hintMember: (classes) =>
    `A voucher you use here goes to your Personal space${classes ? ` and doesn’t count in ${classes}` : ''}.`,
  // The sign-in and sign-up pages' line, from an email's link (design §5.1)
  signIn: 'Sign in, or create a free account, to use your voucher.',

  // ── What it gives (step 2): "Teacher Pro for 30 days", "Department plan for 30 days"
  offer: (plan, n, organisation) => {
    const name = organisation ? `${plan} plan` : plan;
    return n > 0 ? `${name} for ${days(n)}` : name;
  },
  // Last, whose account: "For Ann Smith" read as "sent to" (design §3.2, Review F4)
  signedInAs: (name, email) => (name && email ? `Signed in as ${name} (${email}).` : `Signed in as ${name || email}.`),
  toPersonal: (date) => `It goes to your Personal space and runs until ${day(date)}.`,
  toOrg: (org, date) => `It goes to ${org} and runs until ${day(date)}.`,
  keptTrial: (n) => `That includes the ${days(n)} left in your trial.`,
  keptGiven: (n) => `That includes the ${days(n)} you had left.`,
  seats: (seats, free) => `${seats} seats, ${free} free.`,
  seatsFull: (seats) => `${seats} seats, all in use.`,
  useFor: 'Use it for',
  // A space by its own words when the server has no name for it ("{space} already has a paid plan")
  personalSpace: 'Your Personal space',
  thisSpace: 'This space',
  use: 'Use voucher',
  cancel: 'Cancel',

  // ── Done (step 3): the result is the title, never "Voucher used"
  doneNew: (plan, date) => `You have ${plan} until ${day(date)}`,
  doneLonger: (plan, date) => `${plan} now runs until ${day(date)}`,
  added: (n) => `Your voucher added ${days(n)}.`,
  doneFromOrg: (plan, date) => `Your Personal space has ${plan} until ${day(date)}`,
  doneOrg: (org, plan, date) => `${org} has the ${plan} plan until ${day(date)}`,
  usedOn: (date) => `You used this voucher on ${day(date)}.`,
  another: 'Use another code',
};

// The words under the field (design §5.2): `error` in the error colour, `neutral` (nothing is wrong with the code) in ink-2.
// A message is { tone, text }, or { tone, before, link, after } where the link is "Contact us".
const error = (text) => ({ tone: 'error', text });
const neutral = (text) => ({ tone: 'neutral', text });
const ASK = 'Ask whoever gave it to you for a new one.';

export const REFUSED = {
  empty: error('Enter your voucher code.'),
  invalid: error("We can't find that code. Check it and try again."),
  expired: (date) =>
    error(date ? `This voucher expired on ${day(date)}. ${ASK}` : `This voucher can't be used any more. ${ASK}`),
  off: error(`This voucher has been switched off. ${ASK}`),
  usedUp: error(`This voucher has been used as many times as it allows. ${ASK}`),
  usedByYou: (space) =>
    neutral(space ? `You've already used this voucher, for ${space}.` : "You've already used this voucher."),
  usedByOrg: (org) => neutral(`${org || 'Your organisation'} has already used this voucher.`),
  wrongSpace: error("This voucher is for an organisation. Only an organisation's admin can use it."),
  // The space chosen isn't one it can go to any more (SOT-4.5, B1's rule): only after a choice was sent
  notThatSpace: error("This voucher can't go to that space. Check the code again to see where it can go."),
  adminOnly: (org) =>
    error(
      org
        ? `Only an admin of ${org} can use this voucher. Send the code to one of them.`
        : "Only an organisation's admin can use this voucher. Send the code to one of them."
    ),
  noPersonal: error("You have no Personal space, so you can't use a personal voucher."),
  accountCheck: {
    tone: 'error',
    before: "This account can't use vouchers. ",
    link: 'Contact us',
    after: " and we'll help.",
  },
  // Early access (D17): keep it for after, or say it isn't needed when its use-by date comes first. Nothing is spent.
  earlyKeep: (until, useBy) =>
    neutral(
      useBy
        ? `You already have Teacher Pro free until ${day(until)}. Keep this voucher and use it after then, by ${day(useBy)}.`
        : `You already have Teacher Pro free until ${day(until)}. Keep this voucher and use it after then.`
    ),
  earlyNotNeeded: (until, useBy) =>
    neutral(
      `You already have Teacher Pro free until ${day(until)}, and this voucher can only be used until ${day(useBy)}, so you don't need it.`
    ),
  // A plan is already on: nothing is wrong with the code, so these are neutral too, each with a Contact us link (N4, N5)
  paidPlan: (space) => ({
    tone: 'neutral',
    before: `${space} already has a paid plan, so it doesn't need this voucher. `,
    link: 'Contact us',
    after: ' if you need help.',
  }),
  planDiffers: (org, plan, date) => ({
    tone: 'neutral',
    before: date ? `${org} has the ${plan} plan until ${day(date)}. ` : `${org} has the ${plan} plan. `,
    link: 'Contact us',
    after: ' to change your plan.',
  }),
  tooFar: (plan, date, from) =>
    neutral(`You already have ${plan} until ${day(date)}. This voucher can be used from ${day(from)}.`),
  busy: error("That didn't go through. Try again in a moment."),
  notYet: error("Vouchers can't be used yet."),
  tooManyMinute: error('Too many tries. Try again in a minute.'),
  tooManyHour: error('Too many tries. Try again in an hour.'),
  failed: error("We couldn't check your code. Check your connection and try again."),
};
