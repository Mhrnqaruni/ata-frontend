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
  removedTitle: (name) => (name ? `You're no longer in ${name}` : "You're no longer in your organisation"),
  removedLine: (name) =>
    name
      ? `Your work in ${name} stays there. You're back in your Personal space.`
      : "You're back in your Personal space.",
  deletedTitle: (name) => (name ? `${name} was deleted` : 'Your organisation was deleted'),
  deletedLine: "An admin deleted it. You're back in your Personal space.",
  notSaved: "Your last change there wasn't saved.",
  ok: 'OK',
};

/** The organisation page's name for this teacher: Manage organisation for an admin, Organisation page for a member. */
export const orgPageName = (isAdmin) => (isAdmin ? SPACES.manage : SPACES.orgPage);

export const CREATE = {
  title: 'Create an organisation',
  label: 'Organisation name',
  placeholder: 'For example, Oak Primary School',
  note: "Your current classes and quizzes don't move.",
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
  memberLine: 'Your classes here start empty. Your earlier ones are in Personal.',
};

// Notes and refusals where the two spaces meet (design §3.9 to §3.13): a pupil's blended grade, the Assistant, and what
// the server says when something belongs to the other space.
export const NOTES = {
  includesOthers: "Includes other teachers' results.",
  assistant: (space) => `Answers now use your work in ${space}.`,
  otherSpace: (space) => `This is in ${space}. Switch to ${space} first.`,
  linkOtherSpace: 'You can only link things in the same space.',
  pupilShared: "Another teacher also teaches this pupil, so their details can't be changed here.",
  itemIn: (kind, space) => `This ${kind} is in ${space}.`,
  switchTo: (space) => `Switch to ${space}`,
};
