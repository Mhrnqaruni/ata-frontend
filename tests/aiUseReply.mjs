// The made-up answers of AI use, a task and the Overview that their tests use (Phase 1.70, "S4.1 example reply.json", part 2):
// 318 tasks whose sums add up, by job, by model and by user, on live and on the test set-up. Not a test itself.
// Area: owner

const TOTAL = 1591;
const usd = (cents) => (cents / 100).toFixed(2);
const LIVE = { claude: true };

// One group: its tasks, tokens and cost in cents, and how much of that the fallback did.
export function group(key, label, [tasks, tokens, cents, fallback = 0], more = {}) {
  return {
    key,
    label,
    calls: tasks * 6,
    tasks,
    tokens,
    cached_tokens: Math.round(tokens / 3),
    cost_usd: usd(cents),
    share: cents / TOTAL,
    fallback_usd: usd(fallback),
    billed_usd: usd(cents),
    ...more,
  };
}
const add = (groups) => [0, 1, 2, 3].map((n) => groups.reduce((sum, [, , numbers]) => sum + (numbers[n] || 0), 0));

const JOBS = [
  ['exam_marking', "Mark students' work", [4, 3220800, 696, 24]],
  ['older:quizzes', 'Quizzes', [238, 1854040, 410]],
  ['quiz_marking', 'Mark quiz answers', [64, 2877000, 275, 205]],
  ['red_ink', 'Write in red on the pages', [12, 48000, 208]],
  ['checks', "MST's own checks", [0, 12400, 2]],
];
const CLAUDE = [
  ['claude-sonnet-5-6', 'Claude Sonnet 5.6', [145, 4573500, 1001]],
  ['claude-haiku-5-5', 'Claude Haiku 5.5', [127, 2257940, 87]],
  ['claude-opus-5-6', 'Claude Opus 5.6', [5, 212400, 65]],
];
const GEMINI = [
  ['gemini-3.8-flash', 'Gemini 3.8 Flash', [29, 920400, 230, 229]],
  ['gemini-3-pro-image', 'Gemini 3 Pro Image', [12, 48000, 208]],
];
export const PRIYA = '00000000-0000-4000-8000-000000000001';
const USERS = [
  [PRIYA, 'Priya Shah', [200, 5000000, 971, 24]],
  [null, 'User unknown', [18, 1000000, 316, 205]],
  ['00000000-0000-4000-8000-000000000002', 'Tom Reed', [100, 1999840, 302]],
  ['checks', "MST's own checks", [0, 12400, 2]],
];

const company = (key, label, models, paid) => {
  const billed = paid ? {} : { billed_usd: '0.00' };
  const own = models.map((each) => group(...each, billed));
  return group(key, label, add(models), { ...billed, models: own });
};

// GET /ai/summary, by job, model, user or day. `live: { claude: false }`: the test set-up, where nobody pays for Claude.
export function summary(by, { live = LIVE, ...more } = {}) {
  const groups = {
    job: () => JOBS.map((each) => group(...each, { older: each[0].startsWith('older:') })),
    model: () => [company('claude', 'Claude', CLAUDE, live.claude), company('gemini', 'Gemini', GEMINI, true)],
    user: () => USERS.map((each) => group(...each)),
    day: () => [group('2026-12-21', '2026-12-21', add(JOBS))],
  }[by]();
  const total = group(null, 'Total', add(JOBS), { share: 1, unused_usd: '0.41' });
  if (!live.claude) total.billed_usd = '4.38';
  return { group_by: by, groups, total, claude_billed: live.claude, job_label: null, complete_from: null, ...more };
}

const task = (id, title, job, label, model, cost, more = {}) => ({
  task_kind: 'assessment',
  task_id: id,
  title,
  job,
  job_label: label,
  older: false,
  more_jobs: 0,
  model,
  fallback_used: 0,
  by_fallback: false,
  user_id: PRIYA,
  user_name: 'Priya Shah',
  started_at: '2026-12-22T03:06:49Z',
  duration_s: 136.4,
  calls: 38,
  tokens: 868410,
  cost_usd: cost,
  billed_usd: cost,
  cost_unknown: false,
  outcome: 'done',
  filled_in: false,
  ...more,
});
const [marking, older, answers] = JOBS;
export const MARKING = task('t1', 'Marking: Year 9 Algebra test', ...marking.slice(0, 2), 'claude-sonnet-5-6', '1.88', {
  fallback_used: 2,
  outcome: 'recovered',
});
export const TASKS = [
  MARKING,
  task('t2', 'Quiz feedback: Photosynthesis', ...answers.slice(0, 2), 'gemini-3.8-flash', '0.012', {
    fallback_used: 8,
    by_fallback: true,
  }),
  task('t3', 'Assessment set-up: Year 9 Algebra test', 'answer_sheet', 'Write answer keys', 'claude-opus-5-6', '0.13', {
    more_jobs: 1,
  }),
  task('t5', 'Quiz feedback: Rivers', ...older.slice(0, 2), 'gemini-3.7-flash', '0.004', { older: true }),
];
export const taskPage = (items = TASKS) => ({
  items,
  page: 1,
  page_size: 50,
  total: items.length,
  complete_from: null,
});

const ANSWERED = { outcome: 'response', http_status: 200, failure: null, fallback_reason: null };
// One call of a task: which model, as what (main, fallback, only, or null for an older record), and how it went.
export const call = (model, role, more = {}) => ({
  occurred_at: '2026-12-22T03:07:03Z',
  step: 'Student 1 · Reading 1',
  model,
  role,
  ...ANSWERED,
  duration_ms: 14100,
  error_type: null,
  input_tokens: 18075,
  cached_tokens: 12050,
  cache_write_tokens: null,
  output_tokens: 3012,
  thinking_tokens: 3013,
  tool_tokens: null,
  total_tokens: 24100,
  cost_usd: '0.051',
  cost_status: 'billed',
  price: { model, period: 'standard' },
  trace_id: '4bf92f3577b34da6',
  filled_in: false,
  reply: null,
  ...more,
});
const NO_TOKENS = {
  input_tokens: null,
  cached_tokens: null,
  output_tokens: null,
  thinking_tokens: null,
  total_tokens: 0,
};
export const SONNET = 'claude-sonnet-5-6';
export const G38 = 'gemini-3.8-flash';
// A main call that failed for this reason, and the fallback's call that followed it.
export const failed = (failure, model = SONNET) =>
  call(model, 'main', {
    outcome: 'error',
    http_status: null,
    failure,
    ...NO_TOKENS,
    cost_usd: '0',
    cost_status: 'free',
  });
export const helped = (reason, more = {}) => call(G38, 'fallback', { fallback_reason: reason, ...more });

// GET /ai/tasks/{kind}/{id}: the marking above, with these calls.
export const taskDetail = (timeline, more = {}) => ({
  ...MARKING,
  organization: 'Oak Primary School',
  limit_s: 3816,
  problem: null,
  timeline,
  summary: { assessment_id: 'a1', students: 12, answers: 144, held: 1 },
  content: {},
  ...more,
});

const price = (model, more) => ({
  model,
  endpoint: 'global',
  valid_from: '2026-12-01T00:00:00Z',
  valid_to: null,
  period: 'standard',
  from_input_tokens: 0,
  source_url: 'https://example.test/prices',
  checked_on: '2026-12-22',
  cache_write_usd_per_million: null,
  ...more,
});
export const PRICES = {
  items: [
    price('claude-haiku-5-5', {
      input_usd_per_million: '0.10',
      cached_input_usd_per_million: '0.01',
      cache_write_usd_per_million: '0.125',
      output_usd_per_million: '0.50',
    }),
    price('claude-haiku-5-5', {
      from_input_tokens: 100001,
      input_usd_per_million: '0.50',
      cached_input_usd_per_million: '0.05',
      cache_write_usd_per_million: '0.625',
      output_usd_per_million: '2.50',
    }),
    price('gemini-3.8-flash', {
      valid_to: '2027-01-01T00:00:00Z',
      input_usd_per_million: '0.500000',
      cached_input_usd_per_million: '0.05',
      output_usd_per_million: '3.000000',
    }),
  ],
};
