// The billing pages' words, in one place (design §5, "Owner"): units, periods, statuses, flags and the shared messages.
// Area: owner

// The five AI units a plan limits, in the order the plan form shows them. `other` shares one daily cap.
export const UNITS = [
  { key: 'script', label: 'Marked scripts' },
  { key: 'assessment', label: 'Assessments started' },
  { key: 'feedback_document', label: 'Feedback documents' },
  { key: 'quiz_ai', label: 'Quizzes made with AI' },
  { key: 'other', label: 'Other AI actions' },
];
export const COSTLY_UNITS = UNITS.slice(0, 4);
// With credits on, an owner gives credits, and can limit them (one amount a month) as well as a unit (Phase 1.61, A7).
export const CREDITS_UNIT = { key: 'credits', label: 'Credits' };
export const unitLabel = (key) => [...UNITS, CREDITS_UNIT].find((unit) => unit.key === key)?.label || key;

// What one action costs in credits (a unit's name for a single action, SOT-2), plus the pupil's answer, which is free.
export const CREDIT_ROWS = [
  { key: 'script', label: 'Marked script' },
  { key: 'feedback_document', label: 'Feedback document' },
  { key: 'quiz_ai', label: 'Quiz made with AI' },
  { key: 'assessment', label: 'Assessment started' },
  { key: 'other', label: 'Other AI action' },
  { key: 'pupil_answer', label: 'Pupil answer' },
];

export const PERIODS = [
  { key: 'day', label: 'Per day' },
  { key: 'month', label: 'Per month' },
  { key: 'total', label: 'In total' },
];
// The periods an override can take: the three, and the fair-use ceiling above the monthly limit.
export const OVERRIDE_PERIODS = [...PERIODS, { key: 'ceiling', label: 'Fair-use ceiling' }];
export const periodLabel = (key) => OVERRIDE_PERIODS.find((period) => period.key === key)?.label || key;

export const PAYMENTS = { off: 'Payments: off', test: 'Payments: test', live: 'Payments: live' };

// A space's plan status, as a table shows it. The filter's own words and values come after: its "payment_failing"
// is the table's "past_due".
export const STATUS_WORDS = {
  trial: 'Trial',
  early_access: 'Early access',
  active: 'Active',
  past_due: 'Payment failing',
  payment_failing: 'Payment failing',
  cancelled: 'Cancelled',
  free: 'Free',
  owner_given: 'Owner-given',
  lapsed: 'Ended', // a teacher's ended trial, stored as "lapsed", reads as an organisation's does (D26)
  ended: 'Ended',
};
// A word the panel doesn't know yet still reads: "some_status" becomes "Some status".
export const humanise = (key) => key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
export const statusLabel = (key) => (key ? STATUS_WORDS[key] || humanise(key) : '—');
export const STATUS_FILTER = [
  'trial',
  'early_access',
  'active',
  'payment_failing',
  'cancelled',
  'free',
  'owner_given',
].map((value) => ({ value, label: STATUS_WORDS[value] }));
// The plans the filter offers (SOT-3's codes).
export const PLAN_FILTER = [
  { value: 'teacher_free', label: 'Teacher Free' },
  { value: 'teacher_pro', label: 'Teacher Pro' },
  { value: 'department', label: 'Department' },
  { value: 'school', label: 'School' },
  { value: 'custom', label: 'Custom' },
];

// A plan's name from its code, for a record that holds only the code.
export const planLabel = (code) =>
  PLAN_FILTER.find((plan) => plan.value === code)?.label || (code ? humanise(code) : '—');

// Why a sign-up is on the list (SOT-10.4's three flags).
export const FLAG_WORDS = {
  duplicate_email: 'Same email, written differently',
  disposable: 'Throwaway domain',
  network_burst: 'Many from one network',
};

export const DORMANT = {
  title: "Plans aren't launched yet",
  text: 'Nothing limits anyone yet, and teachers see no plan. What you see here is what is stored.',
  link: 'Plan settings',
};

export const REASON = {
  label: 'Reason',
  help: 'Kept in the record, with your name. 5 to 500 characters.',
  tooShort: 'Write a reason of at least 5 characters.',
  tooLong: 'Keep the reason to 500 characters or fewer.',
};

export const SAVE_FAILED = "Couldn't save this. Check the connection, then try again.";
export const LOAD_FAILED = "Couldn't load this page. Check the connection, then try again.";

// The panel's own words for what an owner change was (the record's Action column and its filter).
export const CHANGE_WORDS = {
  extend_trial: 'Extended a trial',
  restart_trial: 'Restarted a trial',
  end_trial: 'Ended a trial',
  give_plan: 'Gave a plan',
  end_plan: 'Ended a plan',
  end_access: 'Ended access',
  restore_access: 'Restored early access',
  set_seats: 'Set seats',
  set_limit: 'Changed a limit',
  grant: 'Granted extra',
  reset_link: 'Helped back in',
  create_reset_link: 'Helped back in',
  edit_plan: 'Edited a plan',
  set_launch: 'Set the launch date',
  set_trial_auto: 'Switched Automatic trials',
  edit_settings: 'Changed plan settings',
  export: 'Exported data',
  voucher_made: 'Made a voucher',
  voucher_edited: 'Edited a voucher',
  voucher_off: 'Switched a voucher off',
  voucher_on: 'Switched a voucher on',
  voucher_sent: 'Emailed a voucher',
  set_ai_model: 'Changed an AI model',
  set_claude: 'Switched Claude on or off',
};
export const changeLabel = (key) => (key ? CHANGE_WORDS[key] || humanise(key) : '—');

// The Changes page's Action filter: an account's actions, the trial switch, the vouchers' (Phase 1.67, F8) and AI
// models' (Phase 1.70), so the owner can find every change the record keeps. Each has its own words above.
export const CHANGE_FILTER = [
  'extend_trial',
  'restart_trial',
  'end_trial',
  'give_plan',
  'set_limit',
  'grant',
  'set_seats',
  'end_plan',
  'end_access',
  'restore_access',
  'set_trial_auto',
  'voucher_made',
  'voucher_edited',
  'voucher_off',
  'voucher_on',
  'voucher_sent',
  'set_ai_model',
  'set_claude',
];
