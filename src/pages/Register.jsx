// The create-account page: teacher or parent, name, email and password, and the terms; while email is on, the 6-digit code
// step comes before the account (Phase 1.65). A new account is signed in and opens Home; from an invite link, it joins.
// Area: identity

// --- Core React & Router Imports ---
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, Link as RouterLink } from 'react-router-dom';

// --- MUI Component Imports ---
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  Stack,
  CircularProgress,
  Alert,
  Link,
  FormControlLabel,
  FormHelperText,
  Checkbox,
  FormControl,
  FormLabel,
  RadioGroup,
  Radio,
  IconButton,
  InputAdornment,
} from '@mui/material';
import Visibility from '@mui/icons-material/VisibilityOutlined';
import VisibilityOff from '@mui/icons-material/VisibilityOffOutlined';

// --- Custom Hook & Asset Imports ---
import { useAuth } from '../hooks/useAuth';
import { useSnackbar } from '../hooks/useSnackbar';
import { useThemeMode } from '../hooks/useThemeMode';
import lightLogo from '../assets/mst_logo_no_bg.png';
import darkLogo from '../assets/mst_logo_dark_no_bg.png';
import AuthFrame from '../components/auth/AuthFrame';
import CodeStep from '../components/auth/CodeStep';
import LabeledField from '../components/auth/LabeledField';
import { FORM } from '../components/auth/authWords';
import { clearSignupDraft, isAccountExists, readSignupDraft } from '../components/auth/codeRules';
import useSignupCode from '../components/auth/useSignupCode';
import JoinBanner from '../areas/organizations/JoinBanner';
import useJoinActions from '../areas/organizations/joinActions';
import { JOIN } from '../areas/organizations/orgWords';
import { JOIN_PATH } from '../areas/organizations/paths';
import { SIGNUP_TERMS_VERSION } from '../areas/settings/terms';
import useJoinInvite from '../areas/organizations/useJoinInvite';
import { landingAfterSignIn } from '../services/signInReturn';

// Said on the sign-in page when signing in straight after sign-up didn't work (Phase 1.59, #395).
const ACCOUNT_READY = 'Your account is ready. Sign in to continue.';

const ACCOUNT_TYPES = [
  {
    value: 'teacher',
    label: 'Teacher',
    help: 'Classes, quizzes, assessments and analytics.',
  },
  {
    value: 'parent',
    label: 'Parent',
    help: 'The parent portal. Students can be linked later.',
  },
];

/**
 * The enhanced Register page with client-side validation and terms agreement.
 */
const Register = () => {
  // --- Hook Initialization ---
  const navigate = useNavigate();
  const { register, login } = useAuth();
  const { showSnackbar } = useSnackbar();
  const { mode } = useThemeMode();
  // Opened from an invite link (Phase 1.51): a teacher account, then in and joined with no second click.
  const join = useJoinInvite();
  const { join: joinOrganization } = useJoinActions();

  // --- Local State Management ---
  // A reload during a sign-up fills the form in again, except the password (SOT-4.2).
  const [formData, setFormData] = useState(() => ({
    fullName: '',
    email: '',
    password: '',
    accountType: 'teacher',
    ...readSignupDraft(),
  }));
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [serverError, setServerError] = useState('');
  const [signInInstead, setSignInInstead] = useState(false); // ACCOUNT_EXISTS from an invite link's sign-up offers it
  const [showPassword, setShowPassword] = useState(false);
  // A press of the button puts the cursor on the first field, or the box, that needs something, once its words show.
  const refs = { fullName: useRef(null), email: useRef(null), password: useRef(null), terms: useRef(null) };
  const [focusOn, setFocusOn] = useState(null); // { ref }
  useEffect(() => {
    focusOn?.ref.current?.focus();
  }, [focusOn]);
  // The code step, only once the server says it emails (Phase 1.65); while it doesn't, the page is as before.
  const signupCode = useSignupCode({
    details: formData,
    onEmailProblem: (words) => setErrors((prev) => ({ ...prev, email: words })),
    onProblem: setServerError,
  });

  // --- Real-time Validation Logic ---
  // While typing, an empty field says nothing yet; a press of the button (`press`) says it too (trial finding 16).
  const validateField = (name, value, press = false) => {
    let errorMsg = '';
    if (name === 'fullName' && (press || value.trim().length > 0) && value.trim().length < 3) {
      errorMsg = FORM.name;
    }
    if (name === 'email' && (press || value.trim().length > 0) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      errorMsg = FORM.email;
    }
    if (name === 'password' && (press || value.length > 0) && value.length < 8) {
      errorMsg = FORM.password;
    }
    return errorMsg;
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Validate on change and clear the error if the input becomes valid
    const validationError = validateField(name, value);
    setErrors((prev) => ({ ...prev, [name]: validationError }));
  };

  // From an invite link: sign in with the same details and join at once. If the sign-in fails, the sign-in page says
  // "Sign in to join ..."; if joining fails, the person stays signed in and the invite page's card says why.
  async function signInAndJoin() {
    let current;
    try {
      current = await login(formData.email, formData.password);
    } catch {
      navigate(`/login?next=${JOIN_PATH}`, { replace: true });
      return;
    }
    try {
      await joinOrganization(join.token, current);
    } catch {
      navigate(JOIN_PATH, { replace: true });
    }
  }

  // Any other sign-up: sign in with the same details and open Home (parent mode for a parent), replacing this page so Back
  // doesn't return to the form. The sign-in has its own `try`, because the account exists by now: a failure must not
  // reach the form's red alert. If it fails (a network drop between the two calls), the sign-in page says it's ready.
  async function signInAndGoHome() {
    let current;
    try {
      current = await login(formData.email, formData.password);
    } catch {
      showSnackbar(ACCOUNT_READY, 'success');
      navigate('/login');
      return;
    }
    navigate(landingAfterSignIn({ user: current }), { replace: true });
  }

  // What the account is made with. From an invite link it's a teacher account, as before, whatever a kept draft says.
  const accountDetails = () => ({
    fullName: formData.fullName,
    email: formData.email,
    password: formData.password,
    accountType: join.active ? 'teacher' : formData.accountType,
    acceptedTermsVersion: SIGNUP_TERMS_VERSION, // the box is ticked: its acceptance is recorded (Phase 1.53)
  });

  // The right code makes the account, which then signs in and goes on as today (SOT-4.2 step 3). A refusal is thrown
  // back to the code step, which says why.
  async function createWithCode(emailCode) {
    await register({ ...accountDetails(), emailCode });
    clearSignupDraft();
    if (join.active) return signInAndJoin();
    return signInAndGoHome();
  }

  // --- Form Submission Handler ---
  // A press first says what's missing, under each field and the box, and puts the cursor on the first (trial 16).
  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');
    setSignInInstead(false);
    const problems = {};
    ['fullName', 'email', 'password'].forEach((name) => {
      const words = validateField(name, formData[name], true);
      if (words) problems[name] = words;
    });
    if (!agreedToTerms) problems.terms = FORM.terms;
    setErrors(problems);
    const first = Object.keys(refs).find((name) => problems[name]);
    if (first) return setFocusOn({ ref: refs[first] });
    setIsLoading(true);

    try {
      if (signupCode.on) return await signupCode.start();
      await register(accountDetails());
      if (join.active) return await signInAndJoin();
      await signInAndGoHome();
    } catch (err) {
      if (await signupCode.answers(err)) return; // the server emails: a code and the code step, or words under Email
      setServerError(err.message || 'An unexpected error occurred.');
      setSignInInstead(join.active && isAccountExists(err));
    } finally {
      setIsLoading(false);
    }
  };

  // While email is on, the button only sends the code, so it says Continue; the code step's button makes the account
  // (trial finding 3). It's enabled until it sends: a press says what's missing (trial finding 16).
  const buttonWords = signupCode.on ? FORM.continue : FORM.create;

  const accountType = ACCOUNT_TYPES.find((type) => type.value === formData.accountType) || ACCOUNT_TYPES[0];

  // Sign in keeps the invitation. The code step shows the form's own line too, from an invitation only (QA Q3-13).
  const signInTo = join.active ? `/login?next=${JOIN_PATH}` : '/login';
  const signInLine = (
    <Typography className="mst-auth-signup" variant="body2" color="text.secondary" align="center" sx={{ mt: 2 }}>
      {'Already have an account? '}
      <Link component={RouterLink} to={signInTo} variant="body2">
        Sign in
      </Link>
    </Typography>
  );

  if (signupCode.step) {
    return (
      <CodeStep
        banner={<JoinBanner kind="create" organizationName={join.organizationName} />}
        email={formData.email}
        expiresInMinutes={signupCode.step.expiresInMinutes}
        footer={join.active ? signInLine : null}
        onBack={signupCode.leave}
        onCreate={createWithCode}
        resendAfterSeconds={signupCode.step.resendAfterSeconds}
        signInTo={signInTo}
      />
    );
  }

  return (
    <AuthFrame title="Create your account" description="A clearer workspace for teaching and feedback.">
      <JoinBanner kind="create" organizationName={join.organizationName} />
      {serverError && (
        <Alert
          action={
            signInInstead ? (
              <Button color="inherit" component={RouterLink} size="small" to={`/login?next=${JOIN_PATH}`}>
                {JOIN.signInInstead}
              </Button>
            ) : undefined
          }
          severity="error"
          sx={{ width: '100%', mb: 2 }}
        >
          {signInInstead ? JOIN.haveAccount : serverError}
        </Alert>
      )}

      <Box component="form" onSubmit={handleSubmit} noValidate sx={{ width: '100%' }}>
        <Stack className="mst-auth-stack" spacing={2}>
          {/* Account type: real radio buttons, drawn as one segmented control. */}
          {join.active ? null : (
            <fieldset className="mst-seg" data-value={accountType.value} disabled={isLoading}>
              <legend className="mst-field-label">I am a</legend>
              <div className="mst-seg-track">
                <span aria-hidden="true" className="mst-seg-thumb" />
                {ACCOUNT_TYPES.map((type) => (
                  <label className="mst-seg-option" key={type.value}>
                    <input
                      aria-describedby="account-type-help"
                      checked={formData.accountType === type.value}
                      name="accountType"
                      onChange={handleChange}
                      type="radio"
                      value={type.value}
                    />
                    <span>{type.label}</span>
                  </label>
                ))}
              </div>
              <p className="mst-seg-help" id="account-type-help">
                {accountType.help}
              </p>
            </fieldset>
          )}
          <LabeledField
            required
            id="fullName"
            label="Full name"
            name="fullName"
            autoComplete="name"
            autoFocus={!signupCode.backToEmail}
            value={formData.fullName}
            onChange={handleChange}
            disabled={isLoading}
            error={!!errors.fullName}
            helperText={errors.fullName}
            inputRef={refs.fullName}
          />
          <LabeledField
            required
            id="email"
            label="Email address"
            name="email"
            type="email"
            autoComplete="email"
            autoFocus={signupCode.backToEmail}
            value={formData.email}
            onChange={handleChange}
            disabled={isLoading}
            error={!!errors.email}
            helperText={errors.email}
            inputRef={refs.email}
          />
          <LabeledField
            required
            id="password"
            label="Password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={formData.password}
            onChange={handleChange}
            disabled={isLoading}
            error={!!errors.password}
            helperText={errors.password || 'Use at least 8 characters.'}
            inputRef={refs.password}
            endAdornment={
              <InputAdornment position="end">
                <IconButton
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((show) => !show)}
                  onMouseDown={(event) => event.preventDefault()}
                  edge="end"
                >
                  {showPassword ? <VisibilityOff /> : <Visibility />}
                </IconButton>
              </InputAdornment>
            }
          />

          <div className="mst-field">
            <FormControlLabel
              className="mst-auth-terms"
              control={
                <Checkbox
                  checked={agreedToTerms}
                  onChange={(e) => {
                    setAgreedToTerms(e.target.checked);
                    if (e.target.checked) setErrors((prev) => ({ ...prev, terms: '' }));
                  }}
                  name="terms"
                  color="primary"
                  disabled={isLoading}
                  inputProps={{ 'aria-describedby': errors.terms ? 'terms-help' : undefined }}
                  inputRef={refs.terms}
                />
              }
              label={
                <Typography variant="body2">
                  I accept the{' '}
                  <Link href="https://www.mysmartteach.com/terms" target="_blank" rel="noopener noreferrer">
                    Terms of{'\u00a0'}service
                  </Link>{' '}
                  and{' '}
                  <Link href="https://www.mysmartteach.com/privacy" target="_blank" rel="noopener noreferrer">
                    Privacy{'\u00a0'}notice
                  </Link>
                  .
                </Typography>
              }
            />
            {errors.terms ? (
              <FormHelperText className="mst-field-help" error id="terms-help">
                {errors.terms}
              </FormHelperText>
            ) : null}
          </div>

          <Button type="submit" fullWidth variant="contained" disabled={isLoading} sx={{ py: 1.5 }}>
            {isLoading ? <CircularProgress size={24} color="inherit" /> : buttonWords}
          </Button>
        </Stack>
      </Box>

      {signInLine}
    </AuthFrame>
  );
};

export default Register;
