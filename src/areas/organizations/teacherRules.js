// What the admin's teacher table and pop-up work out, with no UI (Phase 1.52 S4.3; design §3.6 and §3.7): rows with former teachers
// last, the count lines, the header line, newest-first lists, and a grade or average (a dash for none, never 0). Pure, so tested.
// Area: organizations

import { formatDate, formatDay } from '../../utils/dates';
import { CREDITS } from '../settings/creditWords';
import { POPUP, TEACHERS } from './orgWords';

/** Whether the teacher is no longer in the organisation (a former member, whether they left or were removed). */
export const isFormer = (teacher) => teacher.status !== 'active';

/**
 * The table's rows: every teacher of the organisation, those still in it first and then the former ones (the server sends
 * them so, and this keeps it so). `teachers` is the teachers read (null while it loads or if it failed, so the table
 * still shows the members, with no counts); `members` is the admin's members list, for each teacher's waiting invites.
 */
export function teacherRows(teachers, members) {
  const waiting = new Map((members ?? []).map((member) => [member.id, member.waitingInvites]));
  const rows = teachers
    ? teachers.map((teacher) => ({ ...teacher, waitingInvites: waiting.get(teacher.id) ?? null }))
    : (members ?? []).map((member) => ({
        ...member,
        status: 'active',
        classes: null,
        pupils: null,
        quizzes: null,
        assessments: null,
        aiCalls: null,
      }));
  return [...rows.filter((row) => !isFormer(row)), ...rows.filter(isFormer)];
}

const count = (value, one, many) =>
  value === null ? '—' : `${value.toLocaleString('en-GB')}\u00a0${value === 1 ? one : many}`;

/** A phone card's first line: "4 classes · 112 pupils · 23 quizzes · 9 assessments", each number held to its word. */
export const factsLine = (teacher) =>
  [
    count(teacher.classes, 'class', 'classes'),
    count(teacher.pupils, 'pupil', 'pupils'),
    count(teacher.quizzes, 'quiz', 'quizzes'),
    count(teacher.assessments, 'assessment', 'assessments'),
  ].join(' · ');

/** A phone card's second line: "311 AI requests in the last 30 days". */
export const aiLine = (teacher) =>
  TEACHERS.aiLine(teacher.aiCalls === null ? '—' : teacher.aiCalls.toLocaleString('en-GB'));

/** A table figure: the number, or a dash when it isn't known. */
export const figure = (value) => (value === null ? '—' : value.toLocaleString('en-GB'));

/**
 * The pop-up's line under the name: "jo.patel@example.test · joined 22 Nov", "… · Admin · joined …" or, for a teacher
 * who is gone, "… · Former member · joined …". The date is left out when the server sent none.
 */
export function headerLine(teacher, now = new Date()) {
  const joined = teacher.joinedAt ? formatDate(teacher.joinedAt, { year: 'auto', now }) : '';
  const state = isFormer(teacher) ? TEACHERS.former : teacher.role === 'admin' ? POPUP.admin : null;
  return [teacher.email, state, joined ? POPUP.joined(joined) : null].filter(Boolean).join(' · ');
}

/** A teacher's first name, for "Results from Jo": the first word of the name, or nothing when there is none. */
export const firstName = (name) =>
  String(name ?? '')
    .trim()
    .split(/\s+/)[0] || '';

const timeOf = (value) => Date.parse(value ?? '') || 0;

/** The rows with the newest `key` date first. A row with no date goes last, and equal dates keep the order they came in. */
export const newestFirst = (rows, key) => [...rows].sort((a, b) => timeOf(b[key]) - timeOf(a[key]));

/** A pupil's overall grade or a teacher's average: "78%", or a dash when nothing was graded. Never 0 for none. */
export const percentText = (value) => (Number.isFinite(value) ? `${Math.round(value)}%` : '—');

/** The pupils whose names have every word of the search in them, in any case; no search keeps them all. */
export function filterPupils(pupils, text) {
  const words = String(text ?? '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  return words.length
    ? pupils.filter((pupil) => words.every((word) => pupil.name.toLowerCase().includes(word)))
    : pupils;
}

/** A pupil's second line on a phone: "Year 5 Maths, Year 5 Science · Overall 78% · 6 results". */
export const pupilLine = (pupil) =>
  [pupil.classes.join(', '), POPUP.overallLine(percentText(pupil.grade), pupil.results)].filter(Boolean).join(' · ');

/** The Last run and Date cells: "Today", "Yesterday" or the day, and a dash when there is none. */
export const dayText = (value, now = new Date()) => formatDay(value, { now }) || '—';

/** The pupils tab gets a search field when it has more pupils than this (design §3.7). */
export const SEARCH_OVER = 10;

// ── The Members table's credits column (Phase 1.61, design §3.3, SOT-7) ───────────────────────────

const RUNNING_LOW = 0.8;

/** One member's cell: { text: "7,320 of 8,000", low }, "—" when it isn't known or the organisation's plan has ended. */
export function creditCell(credits, ended = false) {
  if (ended || !credits) return { text: '—', low: false };
  if (credits.limit === null) return { text: credits.used.toLocaleString('en-GB'), low: false };
  return {
    text: CREDITS.memberCell(credits.used, credits.limit),
    low: credits.limit > 0 && credits.used >= RUNNING_LOW * credits.limit,
  };
}

/**
 * The column while credits are on: { title: "Credits this month" or "Credits in the trial", cells: Map of member id to its cell }.
 * Null while credits are off, and the table keeps today's "AI requests · 30 days". `me` is the organisation's plan read and
 * `usage` the organisation's usage read (each member's `credits`).
 */
export function creditColumn(me, usage) {
  if (!me?.creditsOn) return null;
  const ended = me.plan?.status === 'ended';
  const trial = me.allowances?.find((row) => row.unit === 'credits')?.period === 'total';
  const cells = new Map((usage?.members ?? []).map((member) => [member.id, creditCell(member.credits, ended)]));
  return { title: trial ? CREDITS.memberTrial : CREDITS.memberMonth, cells };
}

/** A phone card's credits line: "Credits this month: 1,240 of 8,000", with " · running low" from 80%. */
export const creditLine = (title, cell) => `${title}: ${cell.text}${cell.low ? CREDITS.runningLowTail : ''}`;
