// The email field of the school's sign-in and sign-up pages: the right keyboard, no capital first letter, no correcting
// (Phase 1.71, fault 0.8). The page cuts the spaces around it when it sends.
// Area: identity

import LabeledField from './LabeledField';

export default function EmailInput(props) {
  return (
    <LabeledField
      required
      type="email"
      label="Email address"
      inputProps={{ inputMode: 'email', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false }}
      {...props}
    />
  );
}
