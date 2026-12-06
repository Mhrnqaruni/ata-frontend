// The words of sharing quizzes with an organisation (Phase 1.51 design §3.7 and §5): the tabs, Personal's menu item, the
// shared table, the messages and the refusals. The Share dialog and the chip are in organizations/share/shareWords.js.
// Area: quizzes

const questions = (n) => `${n.toLocaleString('en-GB')} ${n === 1 ? 'question' : 'questions'}`;

export const SHARING = {
  // The two tabs, and Personal's menu item.
  tabs: 'Quizzes: yours and shared with you',
  mine: 'My quizzes',
  shared: 'Shared with me',
  copyToOrg: (org) => `Copy to ${org}`,
  // The Shared with me table.
  search: 'Search shared quizzes',
  table: 'Quizzes your colleagues share',
  quiz: 'Quiz',
  sharedBy: 'Shared by',
  edited: 'Edited',
  actions: 'Actions',
  questions,
  left: (name) => `${name} (left)`,
  editedOn: (day) => `Edited ${day}`,
  none: 'No shared quizzes yet',
  noneLine: 'Quizzes your colleagues share appear here.',
  loadFailed: "Couldn't load the shared quizzes. Check your connection, then try again.",
  // Make a copy of a colleague's quiz, and Copy to the organisation from Personal.
  copyAdded: 'Copy added to My quizzes',
  copiedTo: (org) => `Copied to ${org}`,
  alsoStops: 'It also stops being shared.',
  // What a refused share or copy says (design §3.7).
  gone: 'This quiz is no longer shared.',
  archived: 'Unarchive this quiz to share it.',
  empty: 'Add a question before sharing.',
  emptyCopy: 'This quiz has no questions to copy.',
  notInOrganization: 'Only quizzes in an organisation can be shared.',
};
