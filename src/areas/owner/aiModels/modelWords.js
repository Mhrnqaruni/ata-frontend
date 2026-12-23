// The words of AI models (Phase 1.70, design.md §5.2, §5.3, §5.5): the two AIs' notes, each job's lines and the switch, made
// from GET /api/owner/ai-models. The jobs' own words, a model's note and a recommendation's reason are the server's.
// Area: owner

import { count, day, sentenceCase, time } from '../format.js';
import { at } from '../pages/healthWords.js';
import { OPENS } from './signInWords.js';

export const CAPTION =
  "Of Claude's three main models, Opus is the strongest and costs the most. Haiku costs the least. Sonnet is in between.";
export const NOT_TRIED = 'Not tried yet';

const NOT_KNOWN = 'Not known';
const PAID_CLAUDE = 'Paid through your Claude account.';
const PAID_GEMINI = 'Paid through Google Cloud.';
const TEST_SET_UP = "Test set-up: its work here isn't billed. The costs show what it would cost.";
const EVERY_MINUTE = 'MST tries it again every minute.';
const SLOWER = 'People still get their results, but some take longer.';
const CLAUDE_BILLING = { label: 'Open Claude billing', href: 'https://platform.claude.com/spending/billing' };
const GOOGLE_BILLING = { label: 'Open Google billing', href: 'https://console.cloud.google.com/billing' };

// Money in cents, as a person reads it: "$0", "under $0.01", "$0.16", "$1,234.50". A cost nobody knows isn't $0.
const cents = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function dollars(value) {
  if (value === null || value === undefined) return NOT_KNOWN;
  if (value === 0) return '$0';
  return value < 0.01 ? 'under $0.01' : `$${cents.format(value)}`;
}

const many = (n, one, more) => `${count(n)} ${n === 1 ? one : more}`;
const names = (models) => models.map((model) => model.label).join(' and ');
export const jobsOf = (data) => data.groups.flatMap((group) => group.jobs);
// What a model did when the team tried it on this job, or undefined: "Not tried yet".
export const resultOf = (job, id) => job.try_out?.results.find((result) => result.id === id);
// Set up, but no owner has ever switched it on: Claude starts with the first Switch on, never with a release.
export const neverOn = ({ state, set_up: setUp, switch: pressed }) => setUp && state === 'off' && !pressed.at;

// "Does 14 of the 16 jobs, and is the fallback for 2."
function share(company, jobs) {
  const does = jobs.filter((job) => job.main.company === company).length;
  const standsIn = jobs.filter((job) => job.fallback?.company === company).length;
  const part = does === jobs.length ? `all ${does} jobs` : `${does || 'none'} of the ${jobs.length} jobs`;
  return `Does ${part}${standsIn ? `, and is the fallback for ${standsIn}` : ''}.`;
}

const SILENCE = { busy: 'Too busy', too_slow: 'Too slow' };
const silence = (reason) => SILENCE[reason] || 'No answer';
const REFUSED = ['credit', 'limit', 'key'];

// Claude's card: { text, link, opens }. `me` is the reader's own email, so that the switch says "You" to the owner who used
// it. `opens`: its button for the steps that connect Claude, where the server has a command for them.
export function claudeNote(data, me, now) {
  const { state, reason, since, models, set_up: setUp, billed, switch: pressed } = data.claude;
  const jobs = jobsOf(data);
  const when = at(since, now);
  if (!setUp) return { text: 'Not set up on this server yet, so Gemini does every job.' };
  if (neverOn(data.claude)) {
    return { text: 'Not switched on yet. Gemini does every job until you switch it on.' };
  }
  if (state === 'off') {
    const mine = pressed.owner_email.toLowerCase() === me.toLowerCase(); // `me` is as the owner typed it
    const who = mine ? 'You' : pressed.owner_email;
    const kept = 'It stays off until you switch it on. Your model choices are kept.';
    return { text: `${who} switched it off on ${time(pressed.at)}. ${kept}` };
  }
  if (state === 'working') return { text: `${share('claude', jobs)} ${billed ? PAID_CLAUDE : TEST_SET_UP}` };
  if (state === 'partly') {
    const ids = models.map((model) => model.id);
    const work = jobs.filter((job) => ids.includes(job.main.id)).length === 1 ? 'job' : 'jobs';
    const [its, it] = models.length === 1 ? ['its', 'it'] : ['their', 'them'];
    const trouble = `${names(models)}: ${sentenceCase(silence(reason))} since ${when}.`;
    const usual = `Gemini is doing ${its} ${work}. ${SLOWER}`;
    return { text: `${trouble} ${usual} Nothing to do: MST goes back to ${it} by itself.` };
  }
  // All of Claude: why, what Gemini does meanwhile (nothing when it's down too), and the owner's part.
  const meanwhile = state === 'down' ? '' : ' Gemini is doing its jobs.';
  const opens = data.claude.sign_in ? OPENS[reason] : undefined;
  if (reason === 'signed_out') {
    const todo = 'Sign in again, and MST goes back to Claude by itself.';
    return { text: `Not signed in since ${when}.${meanwhile} ${todo}`, opens };
  }
  if (reason === 'key') {
    const todo = 'Give Claude a new key, and MST goes back to it by itself.';
    return { text: `Refuses MST's key since ${when}.${meanwhile} ${todo}`, opens };
  }
  if (reason === 'credit') {
    const todo = 'Add credit, and MST goes back to Claude by itself.';
    return { text: `No credit left since ${when}.${meanwhile} ${todo}`, link: CLAUDE_BILLING };
  }
  if (reason === 'limit' && !billed) {
    const todo = 'Nothing to do: MST goes back to Claude by itself when the limit starts again.';
    return { text: `The test login has used up its limit since ${when}.${meanwhile} ${todo}` };
  }
  if (reason === 'limit') {
    const why = 'most likely because your account reached its spending limit';
    const todo = 'Check the limit, and MST goes back to Claude by itself.';
    return { text: `It refuses MST's calls since ${when}, ${why}.${meanwhile} ${todo}`, link: CLAUDE_BILLING };
  }
  if (state === 'down') return { text: `${silence(reason)} since ${when}. ${EVERY_MINUTE}` };
  const rest = `${SLOWER} Nothing to do: MST goes back to Claude by itself.`;
  return { text: `${silence(reason)} since ${when}.${meanwhile} ${rest}` };
}

// What Gemini does while it works: its own share, or every job while Claude is away.
function geminiWork(claude, jobs, now) {
  const all = `all ${jobs.length} jobs`;
  if (claude.state === 'off') {
    return claude.set_up && !neverOn(claude) ? `Doing ${all} while Claude is off.` : `Does ${all}.`;
  }
  if (['not_answering', 'warning'].includes(claude.state)) return `Doing ${all} since ${at(claude.since, now)}.`;
  return share('gemini', jobs);
}

// What Gemini's trouble means while Claude works: the jobs that Claude does for it, and that Claude has no fallback now.
function withoutGemini({ claude, gemini }, jobs) {
  if (!['working', 'partly'].includes(claude.state)) return '';
  const ill = ({ id }) => gemini.state !== 'partly' || gemini.models.some((model) => model.id === id);
  const helped = jobs.filter((job) => job.main.company === 'gemini' && job.for_now).length;
  const alone = jobs.some((job) => job.main.company === 'claude' && job.fallback && ill(job.fallback));
  const nobody = 'nothing stands in for Claude now';
  if (helped) return `. Claude is doing ${helped} of its jobs${alone ? `, and ${nobody}` : ''}`;
  return alone ? `, so ${nobody}` : '';
}

// Gemini's card: { text, link }.
export function geminiNote(data, now) {
  const { claude, gemini } = data;
  const jobs = jobsOf(data);
  if (gemini.state === 'working') return { text: `${geminiWork(claude, jobs, now)} ${PAID_GEMINI}` };
  const refused = REFUSED.includes(gemini.reason);
  const what = refused ? "Google refuses MST's calls" : silence(gemini.reason);
  const trouble = gemini.state === 'partly' ? `${names(gemini.models)}: ${sentenceCase(what)}` : what;
  const text = `${trouble} since ${at(gemini.since, now)}${withoutGemini(data, jobs)}.`;
  return refused
    ? { text: `${text} Check the billing of your Google Cloud account.`, link: GOOGLE_BILLING }
    : { text: `${text} ${EVERY_MINUTE}` };
}

// A job's average cost in the parts a line may break between: "$0.16", "a script". Empty: no work and no try-out yet.
export function averageParts({ average, unit }) {
  if (!average) return [];
  return average.cost_usd === null ? [NOT_KNOWN] : [dollars(average.cost_usd), unit.per];
}

// The last 30 days' work, in parts: "44 scripts,", "fallback used 2 times". Without pieces (work from before they were
// counted, or none finished) the tasks say how much it was. Empty: nothing done yet.
export function workParts({ last_30_days: work, unit }) {
  const { pieces, tasks, fallback_used: used } = work;
  if (!pieces && !tasks) return [];
  const parts = [pieces ? many(pieces, unit.one, unit.many) : `in ${many(tasks, 'task', 'tasks')}`];
  if (used) parts.push(`fallback used ${many(used, 'time', 'times')}`);
  if (work.pieces_since_change === 0) parts.push('before the change');
  // The comma stays on the line above, so no line begins with it.
  return parts.map((part, n) => (n < parts.length - 1 ? `${part},` : part));
}

// How often a model failed: "7 of the last 20 times", or "the last 3 times" when it was each time.
export const failedTimes = ({ failed, of }) =>
  failed === of ? `the last ${many(of, 'time', 'times')}` : `${failed} of the last ${of} times`;

// The one amber line under a model that does badly at this job, or ''.
export function troubleWords(job) {
  const { often_fails: fails, main } = job;
  if (fails?.ended) return 'This model has ended';
  if (fails) return `Failed ${failedTimes(fails)}`;
  const tried = resultOf(job, main.id);
  return tried?.weaker ? `Weaker when we tried it: ${tried.right} of ${tried.of} right` : '';
}

// What the job used before its newest change, in parts ("Was Claude Sonnet 5.6", "until 22 Dec"), and whether it can come
// back: not when that model isn't offered any more.
export function beforeWords({ before, main, choices }) {
  const onlyFallback = before.main.id === main.id;
  const former = onlyFallback ? before.fallback : before.main;
  const offered = !former || choices.includes(former.id);
  const what = onlyFallback ? `Fallback was ${former?.label || 'none'}` : `Was ${former.label}`;
  return { parts: [what, `until ${day(before.until)}${offered ? '' : ', no longer offered'}`], offered };
}

// The switch's dialogs, each with its message once it worked. While Gemini is down too, switching off stops all AI work.
// The first time on, Gemini also goes from 3.7 to 3.8 Flash.
const STAYS_OFF = 'Claude stays off until you switch it on again. Your model choices are kept.';
const NEW_WORK =
  'MST first checks that Claude is signed in and answers. New work then uses the models on this page. Work that has already started may finish with Gemini.';
const ON = {
  title: 'Switch on Claude?',
  lines: [NEW_WORK, 'You can switch it off again at any time.'],
  verb: 'Switch on Claude',
  done: 'Claude is on.',
};
export const SWITCH = {
  off: {
    title: 'Switch off Claude?',
    lines: [`Gemini takes over every job at once, even work that has started. ${SLOWER}`, STAYS_OFF],
    verb: 'Switch off Claude',
    done: 'Claude is off. Gemini does every job.',
  },
  offAlone: {
    title: 'Switch off Claude?',
    warning: "Gemini isn't answering now, so all AI work would stop.",
    lines: ['Files and answers are kept, so people can try again when Gemini is back.', STAYS_OFF],
    verb: 'Switch off Claude anyway',
    done: 'Claude is off. AI work starts again when Gemini answers.',
  },
  on: ON,
  firstOn: {
    ...ON,
    lines: [
      NEW_WORK,
      "Gemini changes too, from 3.7 Flash to 3.8 Flash. It's slower, but Google ends 3.7 on 28 January.",
      'You can switch Claude off again at any time. Gemini stays on 3.8 Flash.',
    ],
  },
};
