// The admin panel's dates and range words (Phase 1.44, QA's Section 4 P3-4, P3-5 and P3-9): a year only when it
// isn't this year, and always on price periods; seconds on calls; the range inside a sentence; dates keep capitals.
// Phase 1.54, lane F (D21, D23): a tiny share reads "<1%", and a short token count keeps its three digits ("15.0M").
// Phase 1.70: Claude's models by name, and what was billed beside a cost that counts all work.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import { billed, clock, day, fullDay, model, percent, sentenceCase, time, tokens } from '../src/areas/owner/format.js';
import { rangeOf } from '../src/areas/owner/useRange.js';

const year = new Date().getUTCFullYear();

test('a date shows its year only when it is not this year, and price periods always do', () => {
  assert.equal(day(`${year}-11-13`), '13 Nov');
  assert.equal(day(`${year - 1}-11-26`), `26 Nov ${year - 1}`);
  assert.equal(time(`${year - 1}-12-06T08:05:00Z`), `6 Dec ${year - 1}, 08:05`);
  assert.equal(fullDay(`${year}-01-01`), `1 Jan ${year}`);
  assert.equal(clock('2026-11-13T09:34:52.400Z'), '09:34:52');
});

test('the range reads as part of a sentence', () => {
  const params = (text) => new URLSearchParams(text);
  assert.equal(rangeOf(params('')).during, 'in the last 30 days');
  assert.equal(rangeOf(params('range=all')).during, 'so far');
  assert.equal(rangeOf(params('range=today')).during, 'today');
  assert.equal(rangeOf(params('range=7d')).during, 'in the last 7 days');
  assert.equal(rangeOf(params(`from=${year}-11-01&to=${year}-11-13`)).during, 'from 1 Nov to 13 Nov');
});

test('"Last active" lowers a word but never a date', () => {
  assert.equal(sentenceCase('Yesterday'), 'yesterday');
  assert.equal(sentenceCase('Just now'), 'just now');
  assert.equal(sentenceCase('29 Oct'), '29 Oct');
  assert.equal(sentenceCase('5 min ago'), '5 min ago');
});

test('a share under half a percent reads "<1%", while none at all stays "0%" (D21)', () => {
  assert.equal(percent(0.003), '<1%');
  assert.equal(percent(0.0049), '<1%');
  assert.equal(percent(0.005), '1%');
  assert.equal(percent(0), '0%');
  assert.equal(percent(0.42), '42%');
  assert.equal(percent(null), '');
});

test('a short token count keeps three digits, so "15.0M" sits beside "18.9M", while "2K" and "1.5K" stay (D23)', () => {
  const short = (value) => tokens(value, { short: true });
  assert.equal(short(15000000), '15.0M');
  assert.equal(short(18900000), '18.9M');
  assert.equal(short(12345), '12.3K');
  assert.equal(short(10000), '10.0K');
  assert.equal(short(150000), '150K');
  assert.equal(short(1240000), '1.24M');
  assert.equal(short(2000), '2K');
  assert.equal(short(1500), '1.5K');
  assert.equal(short(999), '999');
  assert.equal(tokens(15000000), '15,000,000', 'a table keeps the exact count');
});

test("a model reads by its name, Claude's too: a dash is its dot, and the day at the end goes (Phase 1.70)", () => {
  assert.equal(model('claude-opus-5-6'), 'Claude Opus 5.6');
  assert.equal(model('claude-haiku-4-5-20251001'), 'Claude Haiku 4.5');
  assert.equal(model('claude-fable-5'), 'Claude Fable 5');
  assert.equal(model('gemini-3.8-flash'), 'Gemini 3.8 Flash');
  assert.equal(model('gemini-3-pro-image'), 'Gemini 3 Pro Image');
  assert.equal(model(null), '—');
});

test('what was billed is said only when it is less than the cost (Phase 1.70)', () => {
  assert.equal(billed({ cost_usd: '15.91', billed_usd: '4.38' }), '$4.38 of it billed');
  assert.equal(billed({ cost_usd: '11.53', billed_usd: '0.00' }), 'not billed');
  assert.equal(billed({ cost_usd: '11.53', billed_usd: '0.00' }, 'Not billed'), 'Not billed', 'on a tile');
  assert.equal(billed({ cost_usd: '15.91', billed_usd: '15.910' }), '', 'all of it, as on live');
  assert.equal(billed({ cost_usd: '0', billed_usd: '0' }), '', 'nothing was used');
  assert.equal(billed({ cost_usd: null, billed_usd: null }), '', "a cost that isn't known");
});
