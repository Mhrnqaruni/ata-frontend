// The words of the terms dialog and the password-reset page (Phase 1.53, design §0 and §3.10, SOT-10.5). One place, so the copy
// is read and changed together.
// Area: settings

export const TERMS = {
  title: 'Our terms',
  lead: 'Please read and accept our ',
  termsName: 'Terms of service',
  and: ' and ',
  privacyName: 'Privacy notice',
  end: '.',
  termsUrl: 'https://www.mysmartteach.com/terms',
  privacyUrl: 'https://www.mysmartteach.com/privacy',
  accept: 'Accept',
  accepting: 'Accepting…',
  later: 'Later',
  failed: "Couldn't save that. Try again.",
  changed: 'The terms were just updated. Read them again, then accept.',
};

export const RESET = {
  title: 'Choose a new password',
  description: 'Enter a new password for your MySmartTeach account.',
  next: 'New password',
  again: 'Type it again',
  help: 'Use at least 8 characters.',
  mismatch: "The two passwords don't match.",
  button: 'Change password',
  working: 'Changing…',
  doneTitle: 'Password changed',
  doneDescription: 'Sign in with your new password.',
  signIn: 'Go to sign in',
  badTitle: "This link doesn't work",
  badDescription: 'It may have expired or been used already. Ask us for a new one.',
  tooMany: 'Too many tries. Wait a minute, then try again.',
  failed: "Couldn't change the password. Try again.",
  noLink: 'This page needs the link we sent you. Open the link again, or ask us for a new one.',
  // While email is on (Phase 1.65, design.md §3.4, §5): a link that doesn't work offers a new one.
  badEmailed: 'It may have expired or been used already.',
  noLinkEmailed: 'Open the link from your email again, or send a new one.',
  newLink: 'Send a new link',
};
