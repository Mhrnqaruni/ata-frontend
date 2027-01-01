// Words for the space switcher, account menu, removed dialog, Create dialog, welcome card and the notes where the two
// spaces meet (Phase 1.51, design §3.1 to §3.13 and §5). One place, so the copy is read and changed together.
// Area: organizations

export const SPACES = {
  personal: 'Personal',
  unnamed: 'Your organisation',
  orgPage: 'Organisation page', // what the switcher's menu and the page's crumb call it for a member
  manage: 'Manage organisation', // and for an admin
  create: 'Create an organisation',
  workingIn: 'Working in', // the account menu's subheader above the space rows
  nowWorkingIn: (name) => `Now working in ${name}`,
  nowPersonal: 'Now working in Personal',
  switchFailed: "Couldn't switch. Try again.",
  removedTitle: (name) => `You’re no longer in ${name || 'your organisation'}`,
  removedLine: 'Your work is still there.', // then until when it can go back, or backInPersonal
  deletedTitle: (name) => (name ? `${name} was deleted` : 'Your organisation was deleted'),
  deletedLine: 'An admin deleted it.',
  backInPersonal: 'You’re back in Personal.',
  notSaved: 'Your last change there wasn’t saved.',
  ok: 'OK',
};

/** The organisation page's name for this teacher: Manage organisation for an admin, Organisation page for a member. */
export const orgPageName = (isAdmin) => (isAdmin ? SPACES.manage : SPACES.orgPage);

export const CREATE = {
  title: 'Create an organisation',
  label: 'Organisation name',
  placeholder: 'For example, Oak School', // a longer one is cut on a phone
  note: 'Next, you can bring your classes and quizzes with you.',
  cancel: 'Cancel',
  create: 'Create',
  creating: 'Creating…',
  tooLong: 'Use 80 characters or fewer.',
  failed: "Couldn't create the organisation. Try again.",
  already: "You're already in an organisation.",
  ready: (name) => `${name} is ready`,
};

export const WELCOME = {
  title: (name) => `Welcome to ${name}`,
  invite: 'Invite a teacher',
  createClass: 'Create a class',
  sharedQuizzes: 'See shared quizzes',
};

// Notes and refusals where the two spaces meet (design §3.9 to §3.13): the Assistant, and what the server says when
// something belongs to the other space.
export const NOTES = {
  assistant: (space) => `Answers now use your work in ${space}.`,
  otherSpace: (space) => `This is in ${space}. Switch to ${space} first.`,
  linkOtherSpace: 'You can only link things in the same space.',
  itemIn: (kind, space) => `This ${kind} is in ${space}.`,
  switchTo: (space) => `Switch to ${space}`,
};

// "Priya Sample, Tom Example and Ada Third"
const list = (names) => new Intl.ListFormat('en-GB').format(names);

/** A student whom colleagues teach, too (Phase 1.58; design.md 3.5): the question before a correction, and the old numbers. */
export const SHARED_STUDENT = {
  title: (teachers) => `Change it for ${list(teachers)}, too?`,
  text: (teachers, student) =>
    teachers.length === 1
      ? `${teachers[0]} also teaches ${student}. You both see the same name and number.`
      : `${list(teachers)} also teach ${student}. You all see the same name and number.`,
  change: (teachers) => (teachers.length === 1 ? 'Change for both' : 'Change for all'),
  oldNumbers: (numbers) =>
    numbers.length === 1
      ? `The old number ${numbers[0]} still works, too.`
      : `The old numbers ${list(numbers)} still work, too.`,
};
