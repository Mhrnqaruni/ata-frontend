// The words of the limit dialog (Phase 1.53, design §3.8 and §5, with design §0: wording for each reason and unit, "Nothing
// was uploaded; your choices are kept", Quick's "at least"). One place, so the copy is read and changed together.
// Area: settings

// What each unit is called, singular and plural, in a sentence about a number of them.
export const NOUNS = {
  script: ['script', 'scripts'],
  assessment: ['assessment', 'assessments'],
  feedback_document: ['feedback document', 'feedback documents'],
  quiz_ai: ['quiz made with AI', 'quizzes made with AI'],
  other: ['AI action', 'AI actions'],
  credits: ['credit', 'credits'],
};

export const LIMIT = {
  titles: {
    plan_ended: 'AI work is paused',
    feature_off: 'Not in your plan',
    seats: 'No seats left',
  },
  notEnough: (plural) => `Not enough ${plural} left`,
  needs: (n, noun, atLeast) => `This needs ${atLeast ? 'at least ' : ''}${n} ${noun}.`,
  // The date keeps its day and month together (a non-breaking space), so it never splits across two lines.
  month: (left, date) =>
    date ? `You have ${left} left; they reset on ${date.replace(' ', '\u00a0')}.` : `You have ${left} left.`,
  day: (left) => `You have ${left} left today; more at midnight UK time.`,
  total: (left) => `You have ${left} left in your free allowance.`,
  planEnded: (org) => `${org ? `${org}'s` : "Your organisation's"} plan has ended, so AI work is paused here.`,
  featureOff: "Your plan doesn't include this.",
  seats: 'All seats are in use.',
  kept: 'Nothing was uploaded; your choices are kept until you leave this page.',
  fewerTitle: (left) => `Grade ${left} now`,
  fewerLine: (k) => `Remove ${k} ${k === 1 ? 'script' : 'scripts'}, then start grading`,
  contactTitle: 'Get in touch',
  contactLine: 'We can raise your fair-use limit',
  talkTitle: 'Get in touch',
  talkLine: 'To add seats or change plan',
  // The way to the plans page while payments are off (Phase 1.67, design §3.5)
  plansTitle: 'See plans',
  plansLine: 'Compare plans, or use a voucher',
  admins: (who, org) => `${who} can upgrade ${org ? `${org}'s` : 'the'} plan.`,
  and: ' and ',
  others: (n) => ` and ${n} others`,
  waitUntil: (date) => `Wait until ${date}`,
  waitMidnight: 'Wait until midnight UK time',
  close: 'Close',
};

// The line the wizard's upload step shows after "Grade 10 now", above its button.
export const FEWER = {
  hint: (k) => `Remove ${k} ${k === 1 ? 'script' : 'scripts'} to start grading`,
};
