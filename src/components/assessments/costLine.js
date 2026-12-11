// The cost before the action (Phase 1.61, design §3.7, SOT-8): "About 320 credits · you have 6,760", the warning when it is more than
// the teacher has, Quick's "At least …" and feedback's "About 450 credits". Pure, so the words and numbers have one owner.
// Area: assessments

import { CREDITS, figure } from '../../areas/settings/creditWords';
import { creditsRow } from '../../areas/settings/meters';

/**
 * What a marking upload costs: its scripts at the plan's price each, plus starting the assessment. Null while credits are off,
 * the costs aren't known or nothing is chosen yet.
 */
export function markingCost(me, scripts) {
  const { script, assessment } = me?.costs ?? {};
  if (!creditsRow(me) || !(scripts >= 1) || !Number.isFinite(script) || !Number.isFinite(assessment)) return null;
  return scripts * script + assessment;
}

/** What feedback for `count` students costs; null while credits are off or nothing is waiting. */
export function feedbackCost(me, count) {
  const price = me?.costs?.feedback_document;
  if (!creditsRow(me) || !(count >= 1) || !Number.isFinite(price)) return null;
  return count * price;
}

const bold = (text) => ({ text, strong: true });

/**
 * The line as pieces ({ text, strong }), so the numbers can be drawn in a heavier weight, and whether it warns:
 * kind 'about' (the wizard), 'atLeast' (Quick, whose exact count comes after the preparation) or 'feedback' (no balance
 * shown). It warns when the cost is more than `left`, and then says so in words. Null when there is no cost to show.
 */
export function costLine(kind, { cost, left = null }) {
  if (cost === null || cost === undefined) return null;
  const lead = kind === 'atLeast' ? CREDITS.costAtLeast : CREDITS.costAbout;
  const parts = [{ text: lead }, bold(figure(cost)), { text: CREDITS.costCredits }];
  if (kind === 'feedback' || left === null) return { parts, warn: false };
  const warn = cost > left;
  parts.push({ text: CREDITS.costYouHave }, bold(figure(left)));
  if (warn) parts.push({ text: CREDITS.costNotEnough });
  return { parts, warn };
}
