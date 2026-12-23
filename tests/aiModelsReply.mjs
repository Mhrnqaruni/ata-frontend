// The made-up answer of GET /api/owner/ai-models that the tests of AI models use (Phase 1.70): 16 jobs whose numbers add up,
// with two changed by hand below. Each test changes what its state needs. Not a test itself.
// Area: owner

// The page leaves out this year's number, so the days are always this year's.
export const YEAR = new Date().getUTCFullYear();

const ref = (id, label) => ({ id, label, company: id.split('-')[0] });
export const OPUS = ref('claude-opus-5-6', 'Claude Opus 5.6');
export const SONNET = ref('claude-sonnet-5-6', 'Claude Sonnet 5.6');
export const HAIKU = ref('claude-haiku-5-5', 'Claude Haiku 5.5');
export const OLD = ref('claude-opus-4-8', 'Claude Opus 4.8');
export const G38 = ref('gemini-3.8-flash', 'Gemini 3.8 Flash');
export const G37 = ref('gemini-3.7-flash', 'Gemini 3.7 Flash');
// The command that signs the owner in. The real one names our server, so it's never written in this public code.
export const COMMAND = 'ssh -t someone@example.test bash sign_in.sh here';
const IMAGE = ref('gemini-3-pro-image', 'Gemini 3 Pro Image');

const row = (model, own, note = null, ends = null) => ({ ...model, own_row: own, note, ends_on: ends });
const MODELS = [
  row(OPUS, true),
  row(SONNET, true),
  row(HAIKU, true),
  row(G38, true, 'Its price doubles on 1 Jan 2027'),
  row(OLD, false, 'Older, and costs a quarter more than Opus 5.6'),
  row(G37, false, null, '2027-01-28'),
];
const ALL = MODELS.map((model) => model.id);

const CHECKS = 'Passed our checks';
// code, name, one piece (per, one, many), the dialog's head, the model, 30 days' cost, pieces, tasks and fallback uses
const GROUPS = {
  Assessments: [
    ['paper_reading', 'Read uploaded papers', 'a paper', 'paper', 'papers', 'Read right', SONNET, 0.84, 14, 14, 0],
    ['answer_sheet', 'Write answer keys', 'a paper', 'paper', 'papers', 'Answers right', OPUS, 0.65, 5, 5, 0],
    ['exam_marking', "Mark students' work", 'a script', 'script', 'scripts', 'Marked right', SONNET, 6.96, 44, 4, 2],
    ['pupil_feedback', 'Write feedback', 'a script', 'script', 'scripts', CHECKS, SONNET, 0.6, 12, 12, 0],
    ['red_ink', 'Write in red on the pages', 'a page', 'page', 'pages', null, IMAGE, 2.08, 16, 12, 0],
  ],
  Quizzes: [
    ['quiz_making', 'Make quizzes', 'a quiz', 'quiz', 'quizzes', 'Good questions', HAIKU, 0.36, 19, 19, 0],
    ['quiz_marking', 'Mark quiz answers', 'an answer', 'answer', 'answers', 'Marked right', HAIKU, 2.75, 1918, 64, 512],
    ['quiz_comments', 'Write quiz comments', 'a comment', 'comment', 'comments', CHECKS, HAIKU, 0.12, 118, 20, 0],
  ],
  'Chat and tools': [
    ['class_assistant', 'Chat with teachers', 'a reply', 'reply', 'replies', CHECKS, SONNET, 0.62, 31, 31, 0],
    ['lesson_tools', 'Make lesson materials', 'each', 'made', 'made', CHECKS, SONNET, 0.16, 8, 8, 0],
    ['name_reading', 'Read names and class lists', 'a file', 'file', 'files', 'Read right', HAIKU, 0.05, 60, 60, 0],
    ['summaries', 'Write summaries', 'a summary', 'summary', 'summaries', CHECKS, SONNET, 0.18, 22, 22, 0],
  ],
  Parents: [
    ['parent_chat', 'Chat with parents', 'a reply', 'reply', 'replies', CHECKS, SONNET, 0.26, 26, 26, 0],
    [
      'parent_activities',
      'Make activities for children',
      'each',
      'activity',
      'activities',
      CHECKS,
      SONNET,
      0.27,
      9,
      9,
      0,
    ],
    ['homework_check', 'Check homework', 'a check', 'check', 'checks', 'Marked right', SONNET, 0, 0, 0, 0],
    ['dictation', 'Turn speech into text', 'a recording', 'recording', 'recordings', null, G38, 0.01, 12, 12, 0],
  ],
};
const ONLY_GEMINI = {
  red_ink: { why: 'Only Gemini can make pictures', fallback: 'none. Marked papers get no comments' },
  dictation: { why: 'Only Gemini can listen', fallback: 'none. The parent types instead' },
};

// model, right, of, the cost of one, seconds, weaker
const tried = (what, counted, rows) => ({
  on: `${YEAR}-12-22`,
  what,
  counted,
  own_size: true,
  results: rows.map(([model, right, of, cost_usd, seconds, weaker = false]) => ({
    id: model.id,
    right,
    of,
    cost_usd,
    seconds,
    weaker,
  })),
});
const TRIED = {
  exam_marking: tried('9 made-up scripts (57 answers)', 'answers', [
    [OPUS, 57, 57, 0.32, 20],
    [SONNET, 57, 57, 0.16, 16],
    [HAIKU, 50, 57, 0.02, 42, true],
    [G38, 57, 57, 0.12, 100],
  ]),
  quiz_making: tried('2 made-up documents (12 questions)', 'questions', [
    [OPUS, 12, 12, 0.04, 8],
    [SONNET, 12, 12, 0.019, 6],
    [HAIKU, 12, 12, 0.003, 17],
    [G38, 12, 12, 0.01, 14],
  ]),
  quiz_marking: tried('50 made-up answers', 'answers', [
    [OPUS, 50, 50, 0.015, 4],
    [SONNET, 49, 50, 0.0073, 3],
    [HAIKU, 49, 50, 0.0005, 4],
    [G38, 49, 50, 0.004, 7],
  ]),
  name_reading: tried('6 made-up class lists (30 names)', 'names', [
    [OPUS, 30, 30, 0.016, 6],
    [SONNET, 30, 30, 0.008, 4],
    [HAIKU, 26, 30, 0.0008, 3, true],
    [G38, 29, 30, 0.003, 5],
  ]),
};
// Each model's cost of a month: as much work as in these 30 days.
const withMonths = (tryOut, pieces) => ({
  ...tryOut,
  results: tryOut.results.map((each) => ({ ...each, month_usd: pieces ? each.cost_usd * pieces : null })),
});
const FOUR = 'Only these four are offered for marking. With older models, teachers would have to check too many marks.';
// What is special about four of the jobs: marking's short list, a change by hand, and a model that often fails.
const SPECIAL = {
  exam_marking: {
    choices: [OPUS.id, SONNET.id, HAIKU.id, G38.id],
    choices_note: FOUR,
    recommended: { id: SONNET.id, because: 'As good as any, and the quickest' },
  },
  quiz_making: {
    version: 7,
    before: { main: SONNET, fallback: G38, until: `${YEAR}-12-22T03:05:00Z`, owner_email: 'owner@example.test' },
    average: { cost_usd: 0.003, source: 'try_out' },
    recommended: { id: SONNET.id, because: 'As good as any, and the quickest' },
  },
  quiz_marking: {
    often_fails: { failed: 7, of: 20, ended: false },
    recommended: { id: SONNET.id, because: 'A step stronger than Haiku' },
  },
  name_reading: { recommended: { id: SONNET.id, because: 'Stronger than Haiku: a wrong name moves a mark' } },
};

function job([code, label, per, one, many, measure, main, cost, pieces, tasks, used]) {
  const only = ONLY_GEMINI[code] || null;
  return {
    job: code,
    label,
    about: `What ${code} is`,
    unit: { per, one, many },
    measure,
    version: 0,
    main,
    fallback: only ? null : G38,
    for_now: null,
    before: null,
    often_fails: null,
    gemini_only: only,
    average: pieces ? { cost_usd: cost / pieces, source: 'work' } : null,
    last_30_days: {
      cost_usd: cost,
      pieces,
      pieces_since_change: SPECIAL[code]?.before ? 0 : null,
      tasks,
      fallback_used: used,
    },
    choices: only ? [] : ALL,
    choices_note: null,
    recommended: null,
    try_out: TRIED[code] ? withMonths(TRIED[code], pieces) : null,
    ...SPECIAL[code],
  };
}

// A new copy for each test, with Claude working and paid for; `change` gets it and a way to find a job in it.
export function reply(change = () => {}) {
  const working = { state: 'working', reason: null, since: null, models: [] };
  const data = structuredClone({
    claude: {
      ...working,
      set_up: true,
      billed: true,
      sign_in: COMMAND,
      switch: { is_on: true, at: `${YEAR}-12-21T09:05:00Z`, owner_email: 'owner@example.test' },
    },
    gemini: working,
    models: MODELS,
    groups: Object.entries(GROUPS).map(([label, jobs]) => ({ key: label.toLowerCase(), label, jobs: jobs.map(job) })),
    own_checks: null,
    older_records: null,
    total: { cost_usd: 15.91, billed_usd: 15.91 },
  });
  change(data, (code) => jobsIn(data).find((each) => each.job === code));
  return data;
}
export const jobsIn = (data) => data.groups.flatMap((group) => group.jobs);
// Every job whose main model is of this company (or passes the test) is done by `model` now.
export const coveredBy = (data, model, isAway = (main) => main.company === 'claude') =>
  jobsIn(data)
    .filter((each) => isAway(each.main))
    .forEach((each) => {
      each.for_now = model;
    });
