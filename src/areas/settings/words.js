// The words of the Settings page, its Account, Organisation and Appearance sections and the account menu's plan line
// (Phase 1.53, design §3.1 to §3.3, §3.6 and §5). One place, so the copy is read and changed together.
// Area: settings

export const SET = {
  title: 'Settings',
  menu: 'Settings',
  navLabel: 'Settings sections', // the phone list's landmark
  sideLabel: 'Settings', // the sidebar's landmark: it differs from the phone list's, which can show beside the drawer
  backToApp: 'Back to app',
  // Group labels: the space's name, and "Your account" above the school's own group (design §3.1).
  groups: { personal: 'Personal', account: 'Your account' },
  sections: {
    account: 'Account',
    work: 'My work',
    plan: 'Plan and billing',
    usage: 'Usage',
    members: 'Members',
    organisation: 'Organisation',
    appearance: 'Appearance',
    switch: 'Switch to parent',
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
  ended: 'No plan', // true for a new organisation, and also when a trial or a voucher is over (Phase 1.58)
};

export const ACCOUNT = {
  name: 'Name',
  change: 'Change',
  email: 'Email',
  emailHelp: 'To change your email, ',
  password: 'Password',
  passwordDots: '••••••••',
  changePassword: 'Change password',
  close: 'Close your account',
  closeWith: 'To close your account, ',
  closeEnd: '.',
  // With no support contact set, the row points at the site's own address (design §0, #55).
  closeFallback: 'To close your account, email us. You will find our address at ',
  contactUs: 'contact us',
  site: 'www.mysmartteach.com',
};

// "Switch to parent" (Phase 1.71, design A10, D12): the section, and the one line on a school's Home without a class.
export const SWITCH = {
  text: "Help your own child at home. You use the same email and password. Your school can't see it.",
  button: 'Switch to parent',
  emptyHome: 'Here to help your own child?',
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
  help: 'Use at least 8 characters. Changing your password signs you out.', // one line everywhere (Phase 1.65, D11)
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
