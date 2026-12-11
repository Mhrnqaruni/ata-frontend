// Opens the limit dialog for a Quick preparation that stopped at the handoff because the exact count didn't fit the plan
// (Phase 1.53, SOT-21.2): its result is kind "plan_limit", with only the sentence to give the numbers. Once for each state.
// Area: settings

import { useEffect, useRef } from 'react';
import { checkPlan } from '../../services/plansService';
import { isPlanLimit, limitFromRecord, openLimit } from './planLimit';

/** Returns true while `record` is stopped by the plan, so the page can leave out what doesn't apply. */
export default function useLimitRecord(record) {
  const opened = useRef('');
  useEffect(() => {
    const limit = limitFromRecord(record);
    if (!limit) return;
    const key = `${record.id}:${record.revision}`;
    if (opened.current === key) return;
    opened.current = key;
    // In credits `needed` is credits, so a script re-check would ask for 302 scripts instead of 302 credits: open from the record,
    // which carries the refusal's own numbers (SOT-12 #26).
    if (limit.unit === 'credits') {
      openLimit(limit);
      return;
    }
    // The record knows only the two numbers. The server's own refusal for that count also says when the allowance resets and
    // who can help, and opening the dialog is api.js's job; if the check can't give one, the dialog opens from the record.
    checkPlan('script', limit.needed, { flow: 'handoff' }).catch((error) => {
      if (!isPlanLimit(error)) openLimit(limit);
    });
  }, [record]);
  return limitFromRecord(record) !== null;
}
