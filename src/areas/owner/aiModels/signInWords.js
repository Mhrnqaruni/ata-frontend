// The words for connecting Claude in the owner's own terminal (Phase 1.70, the follow-up's design.md §3.4): one way, in three
// steps. The page says what to do, and the terminal the details. The command comes from the server, whole.
// Area: owner

import { at } from '../pages/healthWords.js';

// What the steps can mend, in the card's own words for it: nobody is signed in, or Claude refuses the key.
const NEEDS = { CLAUDE_NOT_SIGNED_IN: 'signed_out', CLAUDE_REFUSES_ACCOUNT: 'key' };
// The need in the server's refusal; undefined when it refused for something else.
export const needOf = (failure) => NEEDS[failure?.response?.data?.code];
// The button on Claude's card that opens the steps.
export const OPENS = { signed_out: 'How to sign in', key: 'Give a new key' };

// The dialog's title, and what is wrong: at the switch, and from the card while Claude is on.
const TITLE = { signed_out: 'Sign in to Claude with an API key', key: 'Give Claude a new key' };
const AT_THE_SWITCH = {
  signed_out: "Claude isn't signed in, so it stays off.",
  key: 'Claude refuses this key, so it stays off.',
};
const WHILE_ON = { signed_out: "Claude isn't signed in any more.", key: "Claude refuses MST's key." };

// Words between two ** are bold.
export const RUN = 'On your own computer, open PowerShell, paste this command and press Enter:';
export const OWN_WINDOW = "Don't do this inside the Claude app, where your key could be seen.";
const GIVE_THE_KEY =
  'When PowerShell asks for the API key, make one at **platform.claude.com**, under **API keys** (your account there needs some credit). Copy it, paste it into PowerShell with a right-click, and press Enter.';
const CHECK = 'When PowerShell says “Saved”, press “Check again” here. If Claude answers, ';
export const BELOW =
  "The key stays in a folder of its own on MST's server. MST uses it only to ask Claude, and never shows it. To end the key, delete it at platform.claude.com.";

// What the dialog shows for this need. `again`: Claude is on, and its card opened the steps. While Gemini is down too, nothing
// is said about it.
export function connectWords(need, again, gemini) {
  const meanwhile = again ? 'Gemini is doing its jobs, and no work is lost.' : 'Gemini still does every job.';
  return {
    title: TITLE[need],
    what: (again ? WHILE_ON : AT_THE_SWITCH)[need],
    more: ['working', 'partly'].includes(gemini.state) ? meanwhile : '',
    steps: [GIVE_THE_KEY, CHECK + (again ? 'MST goes back to it.' : 'that switches it on.')],
  };
}

// The line above the buttons after a "Check again" that changed nothing. No need: MST itself didn't answer.
export function stillWords(need, now = new Date()) {
  const when = at(now.toISOString(), now);
  if (need === 'signed_out') return `Still not signed in at ${when}. Finish the steps in PowerShell first.`;
  if (need === 'key') return `Claude still refuses the key at ${when}.`;
  return "Couldn't check. Look at your connection, then try again.";
}
