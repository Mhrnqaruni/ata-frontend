// The words of sharing with teachers (Phase 1.52 design §3.1, §3.2 and §5), in one place so the copy is read and changed
// together: the Share dialog, its snackbars, and the Shared chip's tooltip. Quizzes and files say nearly the same.
// Area: organizations

const others = (n) => `${n} ${n === 1 ? 'other' : 'others'}`;

export const SHARE = {
  // The menu item and the editor's button, and the dialog's title and owner line.
  menu: 'Share…',
  button: 'Share',
  openFailed: "Couldn't open sharing. Try again.",
  title: (name) => `Share “${name}”`,
  owner: (name) => `Owner: ${name}`,
  who: 'Who can see it',
  // The three choices. An admin on a colleague's item sees "Only ⟨owner⟩". "All teachers", never "Everyone", which can
  // read as pupils.
  onlyYou: 'Only you',
  onlyOwner: (name) => `Only ${name}`,
  specific: 'Specific teachers',
  selected: (n) => `${n} selected`,
  everyone: (org) => `All teachers in ${org}`,
  // The checklist.
  search: 'Search teachers',
  noOthers: 'No other teachers yet',
  tickOne: 'Tick at least one teacher.',
  upTo: (org) => `Up to 50 teachers. For more, choose All teachers in ${org}.`,
  loadFailed: "Couldn't load the teachers.",
  tryAgain: 'Try again',
  noMatch: (text) => `No teacher matches “${text}”`,
  // What sharing means (shown only while a shared choice is selected), and what a change takes away.
  meaningQuiz: 'Teachers can see it and make their own copy. Only you can edit it.',
  meaningQuizOwner: (name) => `Teachers can see it and make their own copy. Only ${name} can edit it.`,
  meaningFile: 'Teachers can open it, download it and make quizzes from it.',
  loseQuiz: 'Teachers lose access. Copies they made stay with them.',
  loseFile: 'Teachers lose access. Quizzes made from it keep their questions.',
  // The buttons: the main one says the result.
  cancel: 'Cancel',
  share: 'Share',
  save: 'Save',
  stop: 'Stop sharing',
  sharing: 'Sharing…',
  saving: 'Saving…',
  failed: "Couldn't save. Try again.",
  chosenGone: (org) => `A teacher you chose isn't in ${org} any more. Check the list, then try again.`,
  // The messages after a save.
  sharedAll: (org) => `Shared with all teachers in ${org}`,
  sharedOne: (name) => `Shared with ${name}`,
  sharedMany: (n) => `Shared with ${n} teachers`,
  noLonger: 'No longer shared',
  // The Shared chip, and its tooltip naming who has it.
  chip: 'Shared',
  chipAll: (org) => `Shared with all teachers in ${org}`,
  chipOne: (name) => `Shared with ${name}`,
  chipMore: (name, n) => `Shared with ${name} and ${others(n)}`,
  chipNobody: 'No teacher has it now',
};
