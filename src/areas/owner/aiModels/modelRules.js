// What the dialog "Change model" offers, starts with, warns about, says and sends (Phase 1.70, design.md §3.4, §3.6, §5.4).
// `pick` is what the owner has chosen in it: { main, fallback }, two ids. A main of '' or OTHER isn't a model yet.
// Area: owner

import { count, day, duration, fullDay } from '../format.js';
import { CAPTION, dollars, failedTimes, jobsOf, NOT_TRIED, resultOf, SWITCH } from './modelWords.js';

const MAKER = { claude: 'Anthropic', gemini: 'Google' };
const UNTRIED = "We haven't tried it on this job, so we don't know how right it is.";
export const LAST_LINE = "Only new work uses it. What's done, or being done now, stays as it is. You can undo it.";
export const UNDO_REASON = 'Undo the last change';
export const MONTH_HINT = 'For as much work as in your last 30 days';
const OWN_SIZE = '. The costs are for work like yours';
export const OTHER = 'other'; // the row "Another model", before one is chosen in its list

// The models this job may use, in the dialog's order: `own` has a row each, `others` share the row "Another model".
export function offered(data, job) {
  const models = data.models.filter((model) => job.choices.includes(model.id));
  return { models, own: models.filter((model) => model.own_row), others: models.filter((model) => !model.own_row) };
}
const byId = (models, id) => models.find((model) => model.id === id);

const endWords = (model) => (model.ends_on ? `${MAKER[model.company]} ends it on ${fullDay(model.ends_on)}` : '');
// A model's one line: the team's note, or the day its company ends it.
export const noteOf = (model) => model.note || endWords(model);

// The fallback is always the other company's. When the main model changes company, the first of these that fits goes in:
// the one in the field, the job's own, the recommended one, the present main model, the first of the other company.
export function fallbackFor(main, wanted, job, models) {
  const company = byId(models, main)?.company || job.main.company;
  const theirs = models.filter((model) => model.company !== company);
  const wishes = [wanted, job.fallback?.id, job.recommended?.id, job.main.id];
  return wishes.find((id) => byId(theirs, id)) || theirs[0]?.id || '';
}

// What the dialog opens with: the job's own pair, or for Undo the one before its newest change.
export function startPick(job, models, undo) {
  const pair = undo ? job.before : job;
  const main = byId(models, pair.main.id) ? pair.main.id : '';
  return { main, fallback: fallbackFor(main, pair.fallback?.id, job, models) };
}

// Which of the two differ from what the job uses now.
export function changesOf(job, pick) {
  const picked = pick.main !== '' && pick.main !== OTHER;
  return { main: picked && pick.main !== job.main.id, fallback: picked && pick.fallback !== job.fallback?.id };
}

// What picking this model means, before the owner may do it: weaker, untried, or with an end. '' when there's nothing.
function warning(job, model, present) {
  const ends = model.ends_on ? `${endWords(model)}.` : '';
  const tried = resultOf(job, model.id);
  if (!tried) return [UNTRIED, model.note ? `${model.note}.` : '', ends].filter(Boolean).join(' ');
  if (!tried.weaker) return ends;
  const now = resultOf(job, present?.id);
  const against = now ? `, against ${now.right} now` : '';
  const weaker = `Weaker when we tried it: ${tried.right} of ${tried.of} ${job.try_out.counted} right${against}.`;
  return [weaker, ends].filter(Boolean).join(' ');
}

// What a month then costs, from what as much work as in the last 30 days costs with each; '' when one isn't known.
function monthChange(job, from, to) {
  const [was, will] = [from, to].map((id) => resultOf(job, id)?.month_usd);
  if (!Number.isFinite(was) || !Number.isFinite(will)) return '';
  const more = will - was;
  if (Math.abs(more) <= 0.1 * was) return ': about the same cost';
  const amount = Math.abs(more) < 1 ? 'under $1' : `about $${count(Math.round(Math.abs(more)))}`;
  return `: ${amount} ${more > 0 ? 'more' : 'less'} a month`;
}

// The box of what will change: its lines, each with its own warning, or null while nothing is picked.
export function boxOf(job, pick, models) {
  const changes = changesOf(job, pick);
  const lines = [];
  if (changes.main) {
    const model = byId(models, pick.main);
    const cost = monthChange(job, job.main.id, model.id);
    lines.push({ text: `${job.main.label} → ${model.label}${cost}`, warning: warning(job, model, job.main) });
  }
  if (changes.fallback) {
    const model = byId(models, pick.fallback);
    const text = `Fallback: ${job.fallback?.label || 'none'} → ${model.label}`;
    lines.push({ text, warning: warning(job, model, job.fallback) });
  }
  return lines.length ? { lines, warns: lines.some((line) => line.warning) } : null;
}

// The main button: "Change model" until something is picked, then what it does, "anyway" under a warning.
export function verbOf(job, pick, models) {
  const box = boxOf(job, pick, models);
  if (!box) return 'Change model';
  const verb = changesOf(job, pick).main ? `Use ${byId(models, pick.main).label}` : 'Change fallback';
  return box.warns ? `${verb} anyway` : verb;
}

// The message once it's saved, from the server's answer.
export const savedWords = (job, saved) =>
  saved.main.id === job.main.id
    ? `“${job.label}” now has ${saved.fallback.label} as its fallback.`
    : `“${job.label}” now uses ${saved.main.label}.`;

// Why a change may be needed: "Claude Haiku 5.5 gave no usable answer 7 of the last 20 times, so Gemini 3.8 Flash did that
// work." Here "failed" could mean wrong marks.
export function troubleLine({ often_fails: fails, main, fallback }) {
  if (!fails || !fallback) return '';
  if (fails.ended) return `${main.label} has ended, so ${fallback.label} does this job.`;
  return `${main.label} gave no usable answer ${failedTimes(fails)}, so ${fallback.label} did that work.`;
}

// Where the numbers come from, or that there are none. `own_size`: the costs are for work as big as the owner's own.
export function basisLine({ try_out: tried }) {
  if (!tried) return `We haven't tried the models on this job yet. ${CAPTION}`;
  return `How each model did on the same ${tried.what} on ${day(tried.on)}${tried.own_size ? OWN_SIZE : ''}:`;
}

// The table's columns after the model's name. No try-out: none. Nothing counted as right: without that one. A cost of one
// under a cent says nothing, so the column then costs 100.
export function columnsOf(job) {
  const results = job.try_out?.results || [];
  if (!results.length) return [];
  const per = results.some(({ cost_usd: cost }) => cost !== null && cost < 0.01) ? 100 : 1;
  const month = ({ cost_usd: one, month_usd: cost }) => {
    if (one === null) return dollars(null);
    if (cost === null) return '—';
    return cost < 1 ? 'under $1' : `about $${count(Math.round(cost))}`;
  };
  const costOf = (cost) => dollars(cost === null ? null : cost * per);
  const columns = [
    { key: 'cost', head: `Cost of ${per === 1 ? 'one' : per}`, numeric: true, value: (r) => costOf(r.cost_usd) },
    { key: 'time', head: 'Time for one', numeric: true, value: (r) => duration(r.seconds) },
    { key: 'month', head: 'A month', numeric: true, hint: MONTH_HINT, value: month },
  ];
  const counted = job.measure && results.some((result) => result.right !== null);
  if (!counted) return columns;
  const right = (r) => (r.right === null ? '—' : `${r.right} of ${r.of}`);
  return [{ key: 'right', head: job.measure, value: right, weak: (r) => r.weaker }, ...columns];
}

// A radio's name for a screen reader, with its row's numbers:
// "Claude Sonnet 5.6, in use, recommended. Marked right 57 of 57. Cost of one $0.16. Time for one 16 s. A month about $7."
export function radioName(job, model, columns) {
  const inUse = model.id === job.main.id ? ', in use' : '';
  const recommended = model.id === job.recommended?.id ? ', recommended' : '';
  const result = resultOf(job, model.id);
  const facts = result
    ? columns.map(({ head, value, weak }) => `${head} ${value(result)}${weak?.(result) ? ', weaker' : ''}`)
    : [NOT_TRIED];
  return `${[`${model.label}${inUse}${recommended}`, ...facts].join('. ')}.`;
}

// What the switch's dialog says. The first time on: nobody has pressed it yet, and Gemini 3.7 Flash does a job for now.
export function switchWords(on, data) {
  if (!on) return ['working', 'partly'].includes(data.gemini.state) ? SWITCH.off : SWITCH.offAlone;
  const old = jobsOf(data).some(({ for_now: now }) => now?.id === 'gemini-3.7-flash');
  return old && !data.claude.switch.at ? SWITCH.firstOn : SWITCH.on;
}

// PUT /ai-models/{job}: the pair, why, and the job's version, so that a change by someone else in between is noticed.
export const bodyOf = (job, pick, reason) => ({ ...pick, reason, version: job.version });
