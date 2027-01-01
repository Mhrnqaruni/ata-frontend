// Words for the organisation page, its invite and rename dialogs, the confirmations and the server's refusals
// (Phase 1.51, design §3.4, §3.5, §3.13 and §5). One place, so the copy is read and changed together.
// Area: organizations

import { longDayName } from '../settings/dates.js';

export const ORG = {
  rename: 'Rename organisation',
  invite: 'Invite a teacher',
  teachers: 'Teachers',
  name: 'Name',
  email: 'Email',
  role: 'Role',
  joined: 'Joined',
  roleAdmin: 'Admin',
  roleMember: 'Member',
  you: '(you)',
  onlyAdmin: "You're the only admin",
  removeTeacher: 'Remove teacher',
  nowAdmin: (name) => `${name} is now an admin`,
  nowMember: (name) => `${name} is now a member`,
  joinedOn: (date) => `Joined ${date}`,
  actionsFor: (name) => `Actions for ${name}`,
  roleOf: (name) => `Role of ${name}`,
  leave: (org) => `Leave ${org}`,
  leaveOnlyAdmin: "You're the only admin. Make another teacher an admin first.",
  // The only teacher is an admin, and Delete is the next row of the same card.
  leaveOnlyTeacher: (org) => `You're the only teacher here. To close ${org}, delete it below.`,
  admins: (names) => `Admins: ${names.join(', ')}`,
};

// A member's page (Phase 1.52 design §3.5 and §5): what colleagues share with them, and what each kind of person sees of them.
export const SHARED = {
  title: 'Shared with you',
  kinds: { quiz: 'Quiz', pdf: 'PDF', word: 'Word', powerpoint: 'PowerPoint', picture: 'Picture' },
  left: (name) => `${name} (left)`,
  seeQuizzes: 'See all shared quizzes',
  seeFiles: 'See all shared files',
  none: 'Nothing shared with you yet',
  noneLine: 'Quizzes and files your colleagues share appear here.',
  openFailed: "Couldn't open the file. Try again.",
};

export const PRIVACY = {
  title: 'Your privacy',
  admins: {
    subject: 'Admins',
    rest: ' see your name, email, classes, students, results, what you share, and how much you use AI. They never see your Personal space.',
  },
  teachers: {
    subject: 'Other teachers',
    rest: ' see your name, what you share with them, and the name and number of a student who may be theirs, too.',
  },
};

export const INVITES = {
  title: 'Invites',
  forWhom: 'For',
  state: 'State',
  none: 'No invites yet',
  waiting: (days) => `Waiting · ${days} ${days === 1 ? 'day' : 'days'} left`,
  usedBy: (name, left) => `Used by ${name}${left ? ' (left)' : ''}`,
  expired: 'Expired',
  cancelled: 'Cancelled',
  cancel: 'Cancel invite',
  // Phase 1.66 (1.65 design §3.6, §4 and §5): the line under the name, Send again and Invite again, and the snackbars.
  sending: (email) => `${email} · sending…`,
  emailed: (email, when) => `${email} · emailed ${when}`,
  notDelivered: (email) => `${email} · not delivered. Check the address.`,
  sendAgain: 'Send again',
  inviteAgain: 'Invite again',
  tooSoon: 'Wait a minute before sending again.',
  notWaiting: "This invite isn't waiting any more.",
  sendFailed: "Couldn't send the email. Try again.",
};

export const INVITE = {
  title: 'Invite a teacher',
  who: 'Who is it for?',
  placeholder: 'For example, Jo Patel',
  cancel: 'Cancel',
  create: 'Create link',
  creating: 'Creating…',
  linkTitle: (label) => `Link for ${label}`,
  linkLabel: 'Invite link',
  copy: 'Copy link',
  copied: 'Copied',
  copiedToast: 'Link copied',
  warning: "Copy it now. It won't be shown again.",
  works: (date) => `Works for one person, until ${date}.`,
  another: 'Invite another teacher',
  done: 'Done',
  closeTitle: 'Close without copying?',
  closeLine: "You won't see this link again.",
  close: 'Close',
  back: 'Back to link',
  copyFailed: "Couldn't copy. Select the link and copy it yourself.",
  createFailed: "Couldn't create the link. Try again.",
  enterLabel: 'Enter who the link is for.',
  lost: (label) => `The link didn't load. If an invite for ${label} is waiting, cancel it and make another.`,
  // Phase 1.66 (1.65 design §3.6, §4 and §5): the optional email, what was sent, and its refusals.
  email: 'Their email (optional)',
  emailHelp: "We'll email them the link.",
  send: 'Send invite',
  sending: 'Sending…',
  sentTo: (email) => `Sent to ${email}.`,
  sentAgain: (email) => `Sent again to ${email}. The earlier link no longer works.`,
  badEmail: 'Please enter a valid email address.',
  notSupported: "We can't send email to this address. Use another one, or leave it empty to create a link.",
  tooMany: (wait) => `Too many invitation emails. Try again in ${wait}.`,
};

export const RENAME = {
  title: 'Rename organisation',
  label: 'Organisation name',
  cancel: 'Cancel',
  save: 'Save',
  saving: 'Saving…',
  saved: (name) => `Renamed to ${name}`,
  failed: "Couldn't rename the organisation. Try again.",
};

// The confirmations: each says what happens and repeats the verb on its button (mst-design).
export const CONFIRM = {
  cancel: 'Cancel',
  makeSelfTitle: 'Make yourself a member?',
  makeSelfLine: (org) => `You'll no longer manage ${org}.`,
  makeMemberTitle: (name) => `Make ${name} a member?`,
  makeMemberLine: 'Their waiting invite links will be cancelled.',
  makeMember: 'Make member',
  removeTitle: (name) => `Remove ${name}?`,
  // `until`: the last day on which the work they brought can go back, or null
  removeLine: (org, until) =>
    `They lose access straight away, and any live quiz they’re running ends now. Their work stays in ${org}.${until ? ` What they brought, they can take back until ${longDayName(until)}.` : ''}`,
  remove: 'Remove',
  removed: (name) => `${name} removed`,
  cancelInviteTitle: (label) => `Cancel the invite for ${label}?`,
  cancelInviteLine: 'The link stops working.',
  cancelInvite: 'Cancel invite',
  keep: 'Keep',
  inviteCancelled: 'Invite cancelled',
  leaveTitle: (org) => `Leave ${org}?`,
  leaveLine: (org, until) =>
    `You lose access straight away, and any live quiz you’re running here ends now. Your work stays in ${org}.${until ? ` What you brought, you can take back until ${longDayName(until)}.` : ''}`,
  leave: 'Leave',
  left: (org) => `You left ${org}`,
};

// The admin's teacher table and the teacher pop-up (Phase 1.52 design §3.6, §3.7 and §5).
export const TEACHERS = {
  teacher: 'Teacher',
  classes: 'Classes',
  pupils: 'Students',
  quizzes: 'Quizzes',
  assessments: 'Assessments',
  ai: 'AI requests · 30 days',
  // Whether they left or were removed: the server can't tell the two apart. The pop-up's header uses it too.
  former: 'Former member',
  aiLine: (n) => `${n}\u00a0AI requests in the last 30 days`,
  open: (name) => `Open ${name}'s details`,
};

export const POPUP = {
  tabs: 'Details',
  overview: 'Overview',
  pupils: 'Students',
  quizzes: 'Quizzes',
  assessments: 'Assessments',
  ai: 'AI requests',
  last30: 'last 30 days',
  classes: 'Classes',
  pupilsIn: (n) => `${n} ${n === 1 ? 'student' : 'students'}`,
  searchPupils: 'Search students',
  noMatch: (text) => `No student matches “${text}”`,
  pupil: 'Student',
  overall: 'Overall grade',
  // Only this teacher's assessments with a final mark; what the overall grade counts stands in the caption.
  markedAssessments: 'Marked assessments',
  quiz: 'Quiz',
  runs: 'Runs',
  average: 'Average',
  lastRun: 'Last run',
  assessment: 'Assessment',
  class: 'Class',
  marked: 'Marked',
  created: 'Created',
  caption: "Overall grade counts quizzes and assessments from all the student's teachers here.",
  overallLine: (grade, n) => `Overall ${grade}${n ? ` · ${n} marked ${n === 1 ? 'assessment' : 'assessments'}` : ''}`,
  none: { pupils: 'No students yet', quizzes: 'No quizzes yet', assessments: 'No assessments yet' },
  failed: (name) => `Couldn't load ${name}'s details. Try again.`,
  tryAgain: 'Try again',
  close: 'Close',
  admin: 'Admin',
  joined: (date) => `joined ${date}`.replace(/ /g, '\u00a0'), // stays together on one line
  truncated: (n, what) => `Showing the first ${n.toLocaleString('en-GB')} ${what}.`,
};

// Deleting the organisation (Phase 1.52 design §3.8 and §5): the admin's card, the dialog that asks for its name, and what follows.
export const DELETE = {
  cardTitle: 'Leave or delete',
  rowTitle: (org) => `Delete ${org}`,
  rowLine: "Ends everyone's access and stops every invite link. Personal spaces aren't touched.",
  button: 'Delete organisation',
  title: (org) => `Delete ${org}?`,
  lose: (n, org) => {
    if (n === 1) return `You lose access to ${org}.`;
    return `${n === 2 ? 'Both' : `All ${n}`} teachers lose access to ${org}.`;
  },
  ends: 'Live quizzes and open homework end for students now.',
  nobody: 'Every teacher can take their own work back for 30 days. Nobody can open anything else.',
  undo: "You can't undo this.",
  personal: "Personal spaces aren't touched.",
  confirmBefore: 'Type ',
  confirmAfter: ' to confirm',
  cancel: 'Cancel',
  deleting: 'Deleting…',
  failed: "Couldn't delete the organisation. Try again.",
  deleted: (org) => `${org} was deleted`,
};

// What each refusal says, where the action was made (design §3.13). A function takes the organisation's name.
const REFUSALS = {
  TRY_AGAIN: "Couldn't finish. Try again.",
  ADMIN_ONLY: 'Only admins can do this.',
  MEMBER_NOT_FOUND: (org) => `This teacher is no longer in ${org}.`,
  INVITE_NOT_WAITING: 'This invite is no longer waiting.',
  INVITE_NOT_FOUND: 'This invite is no longer waiting.',
  USE_LEAVE: (org) => `To leave, use Leave ${org}.`,
  ORG_NOT_FOUND: "This organisation isn't available.",
  ORGANIZATION_DELETED: 'This organisation was deleted.',
  NAME_MISMATCH: "That isn't the organisation's name.",
  NAME_INVALID: 'Use 80 characters or fewer.',
  LABEL_INVALID: 'Enter who the link is for, in 80 characters or fewer.',
  LAST_ADMIN: "You're the only admin. Make another teacher an admin first.",
};

/** The words for a server code, or `fallback` for any other. */
export function codeWords(code, org = '', fallback = REFUSALS.TRY_AGAIN) {
  const words = REFUSALS[code];
  return typeof words === 'function' ? words(org) : (words ?? fallback);
}

// The invite page and the banners on sign-in and sign-up (design §3.6 and §5; Phase 1.66 design §3 and §5). {inviter} is
// the inviter's name, never their email, and every line has its words for no name.
export const JOIN = {
  title: (org) => `Join ${org}`,
  line: (inviter) => (inviter ? `${inviter} invited you.` : 'An admin invited you.'),
  sentTo: (email) => `Sent to ${email}`,
  // Signed in with another address than the invited one: the words before and after the address, which is bold.
  otherAddress: ['This invitation was sent to ', '. To join with that address instead, switch account.'],
  // Signed out: the line at the foot. An account with another address can join, too, and bring its work (Phase 1.58).
  askHaveAccount: 'Already use MySmartTeach, even with another email? ',
  comeAlong: ', and your classes can come along.',
  askNoAccount: "Don't have an account? ",
  signUp: 'Sign up',
  // The three things the member page's Your privacy says, as the invite page tells them before joining.
  disclosure: [
    PRIVACY.admins,
    { subject: 'Teachers', rest: PRIVACY.teachers.rest },
    { subject: 'Admins', rest: ' can remove you.' },
  ],
  createAndJoin: 'Create account and join',
  signInAndJoin: 'Sign in and join',
  signedInAs: (name) => `Signed in as ${name}`,
  switchAccount: 'Switch account',
  parentNote: 'This is for your work in a school. Next, you set up your school side.',
  join: (org) => `Join ${org}`,
  joining: 'Joining…',
  welcome: (org) => `You've joined ${org}.`,
  failed: "Couldn't join. Try again.",
  goHome: 'Go to MySmartTeach',
  signIn: 'Sign in',
  // Sign-up's and sign-in's own title and line when opened from an invitation (Phase 1.66, the design gate's F8)
  joinTitle: (org) => `Join ${org}`,
  createLead: 'Create your account to get started.',
  signInLead: 'Sign in to continue.',
  haveAccount: 'You already have an account.',
  signInInstead: 'Sign in instead',
  used: 'This invite link has already been used',
  usedSignedOut: 'If it was you, sign in.',
  expired: 'This invite link has expired',
  cancelled: 'This invite link was cancelled',
  // Expired, cancelled, and used while signed in.
  askForNew: (inviter) => (inviter ? `Ask ${inviter} for a new one.` : 'Ask for a new one.'),
  noSeats: (org) => `${org} has no seats left`,
  noSeatsLine: (inviter) => `Ask ${inviter || 'an admin'} to free a seat, then open this link again.`,
  notFound: "This invite link doesn't work",
  notFoundLine: 'Check the link, or ask for a new one.',
  alreadyIn: (org) => `You're already in ${org}`,
  open: (org) => `Open ${org}`,
  leaveFirst: (joining, current) => `To join ${joining}, leave ${current} first.`,
  stillWorks: (date) => `This link still works until ${date}.`,
  onlyAdmin: "If you're its only admin, make someone else an admin first.",
};
