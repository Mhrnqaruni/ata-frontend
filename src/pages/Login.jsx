// The sign-in page: email and password with remember me; sends parents and teachers to their own home.
// Area: identity

// --- Core React & Router Imports ---
import React, { useCallback, useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link as RouterLink } from 'react-router-dom';

// --- MUI Component Imports ---
import {
  Box,
  Paper,
  Typography,
  Button,
  Stack,
  CircularProgress,
  Alert,
  Link,
  FormControlLabel,
  Checkbox,
  Grid,
  IconButton,
  InputAdornment,
} from '@mui/material';

// --- MUI Icon Imports ---
import Visibility from '@mui/icons-material/VisibilityOutlined';
import VisibilityOff from '@mui/icons-material/VisibilityOffOutlined';

// --- Custom Hook & Asset Imports ---
import { useAuth } from '../hooks/useAuth';
import { useSnackbar } from '../hooks/useSnackbar';
import { WIZARD_PATH, returnPath } from '../areas/assessments/wizardDraft';
import { signInAddress } from '../areas/organizations/joinRules';
import { JOIN } from '../areas/organizations/orgWords';
import { JOIN_PATH } from '../areas/organizations/paths';
import useJoinInvite from '../areas/organizations/useJoinInvite';
import useInvitedEmail from '../areas/organizations/useInvitedEmail';
import lightLogo from '../assets/mst_logo_no_bg.png';
import darkLogo from '../assets/mst_logo_dark_no_bg.png';
import AuthFrame from '../components/auth/AuthFrame';
import ForgotPasswordDialog from '../components/auth/ForgotPasswordDialog';
import LabeledField from '../components/auth/LabeledField';
import { askedByLink, withoutForgot } from '../components/auth/forgotPassword';
import useAccountEmails from '../components/auth/useAccountEmails';
import { landingAfterSignIn } from '../services/signInReturn';
import { voucherLead } from '../areas/settings/plans/voucherLink';
import { currentSpace, enterUser } from '../services/spaces';

// Where signing in lands (SOT-5). On the way back to the wizard after an expiry, that's its kept set-up in the space
// this tab opens in for the account, entered as the teacher shell would (a repeat does nothing).
function landingFor(account, next, from) {
  let keptPath = '';
  if (next === WIZARD_PATH || from?.pathname === WIZARD_PATH) {
    enterUser(account.id);
    keptPath = returnPath(account.id, currentSpace()?.id ?? null);
  }
  return landingAfterSignIn({ next, from, user: account, keptPath });
}

/**
 * The A+ enhanced Login page component with "Remember Me", "Forgot Password",
 * and a password visibility toggle.
 */
const Login = () => {
  // --- Hook Initialization ---
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isAuthenticated, isAuthLoading, user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const join = useJoinInvite(); // opened from an invite link: the title names the organisation (Phase 1.66, F8)
  const emails = useAccountEmails(); // Forgot password emails a link once the server says it emails (Phase 1.65)

  // --- Local State Management ---
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // A+ ENHANCEMENT: State for password visibility
  const [showPassword, setShowPassword] = useState(false);

  // Forgot password: open or not, and which opening, so each one starts afresh while email is on.
  const [forgot, setForgot] = useState({ open: false, opening: 0 });
  const openForgot = () => setForgot((now) => ({ open: true, opening: now.opening + 1 }));

  // FIX: Track autofill state to enable button when browser autofills
  const [isEmailAutofilled, setIsEmailAutofilled] = useState(false);
  const [isPasswordAutofilled, setIsPasswordAutofilled] = useState(false);

  // Where to go back to: `?next=` after an expiry or a family link (C-16), or the page that sent here.
  const next = new URLSearchParams(location.search).get('next');
  const from = location.state?.from;
  // Nobody is signed in yet, so the alert can't check for a kept set-up; it holds for whoever signs in (Q42).
  const expiredOnWizard = next === WIZARD_PATH || from?.pathname === WIZARD_PATH;

  // --- Side Effect for "Remember Me" ---
  useEffect(() => {
    const savedEmail = localStorage.getItem('rememberedEmail');
    if (savedEmail) {
      setEmail(savedEmail);
      setRememberMe(true);
    }
  }, []);

  // From an invitation, its address is filled in when the field is empty, unless the server said it has no account,
  // and the cursor waits in Password (Phase 1.66, design §3.4; F2 and D11: a copied link names its address too).
  const passwordRef = useRef(null);
  const fillInvited = useCallback((address) => {
    setEmail(address);
    passwordRef.current?.focus();
  }, []);
  useInvitedEmail(signInAddress(join), email, fillInvited);

  useEffect(() => {
    if (isAuthLoading || isLoading || !isAuthenticated) {
      return;
    }
    navigate(landingFor(user, next, from), { replace: true });
  }, [isAuthLoading, isLoading, isAuthenticated, user, navigate, next, from]);

  // `/login?forgot=1` opens Forgot password once the server has said whether it emails (design §3.3).
  const forgotByLink = askedByLink(location.search);
  useEffect(() => {
    if (forgotByLink && emails.loaded) setForgot((now) => ({ open: true, opening: now.opening + 1 }));
  }, [forgotByLink, emails.loaded]);
  // Closing it (Cancel, Done or the close button) takes `forgot=1` out of the address in its place, keeping the rest,
  // so a reload doesn't open it again (design §3.3, QD).
  const closeForgot = () => {
    setForgot((now) => ({ ...now, open: false }));
    if (!forgotByLink) return;
    const address = { pathname: location.pathname, search: withoutForgot(location.search), hash: location.hash };
    navigate(address, { replace: true, state: location.state });
  };

  // --- Event Handlers ---
  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsLoading(true);
    setError('');

    // FIX: Get values from DOM if autofilled (state might be empty)
    const formEmail = event.target.email.value;
    const formPassword = event.target.password.value;

    // Validate that fields are not empty
    if (!formEmail.trim() || !formPassword.trim()) {
      setError('Please enter both email and password.');
      setIsLoading(false);
      return;
    }

    try {
      const currentUser = await login(formEmail, formPassword);
      showSnackbar('Login successful!', 'success');

      if (rememberMe) {
        localStorage.setItem('rememberedEmail', formEmail);
      } else {
        localStorage.removeItem('rememberedEmail');
      }

      navigate(landingFor(currentUser, next, from), { replace: true });
    } catch (err) {
      setError(err.message || 'An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // A+ ENHANCEMENT: Handlers for the visibility toggle
  const handleClickShowPassword = () => setShowPassword((show) => !show);
  const handleMouseDownPassword = (event) => {
    event.preventDefault();
  };

  // FIX: Handler for detecting browser autofill using Chrome's animation event
  const handleAutofill = (fieldName) => (event) => {
    // Chrome fires an 'animationstart' event when autofilling
    if (event.animationName === 'mui-auto-fill' || event.animationName === 'onAutoFillStart') {
      if (fieldName === 'email') {
        setIsEmailAutofilled(true);
        // Also update state from DOM value
        setEmail(event.target.value);
      } else if (fieldName === 'password') {
        setIsPasswordAutofilled(true);
        // Also update state from DOM value
        setPassword(event.target.value);
      }
    }
  };

  // Note: Button is always enabled (user request) - validation happens on submit
  // Previously checked: const canSubmit = (email.trim() !== '' && password.trim() !== '')

  return (
    <>
      <AuthFrame
        title={join.organizationName ? JOIN.joinTitle(join.organizationName) : 'Sign in'}
        description={
          join.organizationName ? JOIN.signInLead : voucherLead() || 'Your classes, assessments and feedback, together.' // a voucher email's link (Phase 1.67)
        }
      >
        {expiredOnWizard && (
          <Alert severity="info" sx={{ width: '100%', mb: 2 }}>
            Your sign-in ran out. Sign in again to carry on where you left off.
          </Alert>
        )}
        {error && (
          <Alert severity="error" sx={{ width: '100%', mb: 2 }}>
            {error}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit} noValidate sx={{ width: '100%' }}>
          <Stack spacing={2}>
            {/* Labels sit above the fields (no floating label, no notch in the border). */}
            <LabeledField
              required
              id="email"
              label="Email address"
              name="email"
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onAnimationStart={handleAutofill('email')}
              disabled={isLoading}
              error={Boolean(error) && !email.trim()}
            />
            <LabeledField
              required
              name="password"
              label="Password"
              id="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onAnimationStart={handleAutofill('password')}
              inputRef={passwordRef}
              disabled={isLoading}
              error={Boolean(error) && !password.trim()}
              // A+ ENHANCEMENT: Dynamic type and visibility toggle icon
              type={showPassword ? 'text' : 'password'}
              endAdornment={
                <InputAdornment position="end">
                  <IconButton
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    onClick={handleClickShowPassword}
                    onMouseDown={handleMouseDownPassword}
                    edge="end"
                  >
                    {showPassword ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </InputAdornment>
              }
            />

            <Grid container alignItems="center" justifyContent="space-between">
              <Grid item>
                <FormControlLabel
                  control={
                    <Checkbox
                      value="remember"
                      color="primary"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                  }
                  label={<Typography variant="body2">Remember me</Typography>}
                />
              </Grid>
              <Grid item>
                <Button
                  variant="text"
                  size="small"
                  onClick={openForgot}
                  sx={{ textTransform: 'none', fontWeight: 'normal' }}
                >
                  Forgot password?
                </Button>
              </Grid>
            </Grid>

            <Button type="submit" fullWidth variant="contained" disabled={isLoading} sx={{ mt: 1, mb: 2, py: 1.5 }}>
              {isLoading ? <CircularProgress size={24} color="inherit" /> : 'Sign in'}
            </Button>
          </Stack>
        </Box>

        <Typography className="mst-auth-signup" variant="body2" color="text.secondary" align="center" sx={{ mt: 1 }}>
          {"Don't have an account? "}
          <Link component={RouterLink} to={join.active ? `/register?next=${JOIN_PATH}` : '/register'} variant="body2">
            Sign up
          </Link>
        </Typography>
      </AuthFrame>

      {/* Forgot password: today's dialog while email is off; one that emails a link while it's on (Phase 1.65). */}
      <ForgotPasswordDialog
        email={email}
        key={emails.on ? forgot.opening : 'today'}
        on={emails.on}
        onClose={closeForgot}
        onOff={emails.refresh}
        open={forgot.open}
      />
    </>
  );
};

export default Login;
