// "I accept the Terms of service and Privacy notice" on the school's sign-up form; its words stand under it when it's missing.
// Area: identity

import { Checkbox, FormControlLabel, FormHelperText, Link, Typography } from '@mui/material';

const OwnTab = (props) => <Link target="_blank" rel="noopener noreferrer" {...props} />;

export default function TermsTick({ checked, wrong, inputRef, disabled, onChange }) {
  return (
    <div className="mst-field">
      <FormControlLabel
        className="mst-auth-terms"
        control={
          <Checkbox
            checked={checked}
            onChange={(event) => onChange(event.target.checked)}
            name="terms"
            color="primary"
            disabled={disabled}
            inputProps={{ 'aria-describedby': wrong ? 'terms-help' : undefined }}
            inputRef={inputRef}
          />
        }
        label={
          <Typography variant="body2">
            I accept the <OwnTab href="https://www.mysmartteach.com/terms">Terms of{'\u00a0'}service</OwnTab> and{' '}
            <OwnTab href="https://www.mysmartteach.com/privacy">Privacy{'\u00a0'}notice</OwnTab>.
          </Typography>
        }
      />
      {wrong ? (
        <FormHelperText className="mst-field-help" error id="terms-help">
          {wrong}
        </FormHelperText>
      ) : null}
    </div>
  );
}
