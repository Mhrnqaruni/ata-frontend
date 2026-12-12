// The words of the Settings page, its Account, Organisation and Appearance sections and the account menu's plan line
// (Phase 1.53, design §3.1 to §3.3, §3.6 and §5). One place, so the copy is read and changed together.
// Area: settings

export const SET = {
  title: 'Settings',
  menu: 'Settings',
  parentMenu: 'Account settings', // the parent space keeps today's window
  navLabel: 'Settings sections', // the phone list's landmark
  sideLabel: 'Settings', // the sidebar's landmark: it differs from the phone list's, which can show beside the drawer
  backToApp: 'Back to app',
  // Group labels: the space's name, and "Your account" above the school's own group (design §3.1).
  groups: { personal: 'Personal', account: 'Your account' },
  sections: {
    account: 'Account',
    plan: 'Plan and billing',
    usage: 'Usage',
    members: 'Members',
    organisation: 'Organisation',
    appearance: 'Appearance',
  },
  loadFailed: 'settings',
};

// The account menu's quiet line under the name and email (design §3.1); it shows only after launch.
export const MENU = {
  trial: 'Free trial',
  trialDays: (days) => `Free trial · ${days} ${days === 1 ? 'day' : 'days'} left`,
  trialToday: 'Free trial · ends today',
  earlyAccess: (date) => `Early access · free until ${date}`,
  planOf: (name) => `${name} plan`,
  ended: 'Plan ended',
};

export const ACCOUNT = {
  name: 'Name',
  change: 'Change',
  email: 'Email',
  emailHelp: 'To change your email, ',
  password: 'Password',
  passwordDots: '••••••••',
  changePassword: 'Change password',
  parentMode: 'Parent mode',
  parentHint: 'Help your own child at home',
  switchToParent: 'Switch to parent mode',
  openParent: 'Open parent mode',
  parentFailed: 'Could not switch. Please try again.',
  close: 'Close your account',
  closeWith: 'To close your account, ',
  closeEnd: '.',
  // With no support contact set, the row points at the site's own address (design §0, #55).
  closeFallback: 'To close your account, email us. You will find our address at ',
  contactUs: 'contact us',
  site: 'www.mysmartteach.com',
};

export const NAME = {
  title: 'Change name',
  label: 'Display name',
  save: 'Save name',
  saving: 'Saving…',
  saved: 'Name saved',
  failed: 'Could not save your name.',
  cancel: 'Cancel',
};

export const PASSWORD = {
  title: 'Change password',
  current: 'Current password',
  next: 'New password',
  help: 'Use at least 8 characters (maximum 72 UTF-8 bytes). Changing your password signs you out. Sign in again with your new password.',
  change: 'Change password',
  changing: 'Changing…',
  interrupted: 'Confirmation was interrupted. Sign in with your intended new password to check the outcome.',
  cancel: 'Cancel',
};

export const ORGANISATION = {
  rename: 'Rename',
  seatLine: (plan) => `${plan} plan · you have a seat`,
  trialSeat: 'Free trial · you have a seat',
};

export const APPEARANCE = {
  light: 'Light',
  dark: 'Dark',
  lightHint: 'Bright, for daytime',
  darkHint: 'Easy on the eyes at night',
  label: 'Appearance',
};
