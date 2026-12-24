// "Set up your school side" at /switch/school (Phase 1.71, design A8): a parent opens the school side for the first time, in
// the school's look. Nothing is opened before "Start". Then: the page that asked for the school side, or the school's Home.
// Area: identity

import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Stack } from '@mui/material';
import AuthFrame from '../../components/auth/AuthFrame';
import LabeledField from '../../components/auth/LabeledField';
import PasswordInput from '../../components/auth/PasswordInput';
import { useAuth } from '../../hooks/useAuth';
import { hasMode } from '../../services/accountModes';
import authService from '../../services/authService';
import { sideHome } from '../../services/sides';
import { currentChild } from '../family/familyMemory';
import { theirs } from '../family/familyWords';
import { problemWords } from '../family/problemWords';
import { useChildren } from '../family/shell/ParentShell';
import useProblems from '../family/ui/useProblems';
import { JOIN_PATH } from '../organizations/paths';
import { firstName } from './ParentSidePage';
import { signInRefusal } from './refusals';
import { signInIsOld } from './signInAge';
import { saveFirstClass } from './useSignUp';

const TEXT = 'This is for your work in a school. Your child’s pages stay as they are. You sign in the same way.';

/** The way back: "Back to Kai's pages", or "Go to Kai's pages" straight after a sign-in; without a child "Back". */
function useWayBack(signedIn) {
  const { user } = useAuth();
  const { data: children = [] } = useChildren();
  const child = children.find((row) => row.id === currentChild.read(user?.id)) ?? children[0];
  if (!child) return signedIn ? 'Go to my pages' : 'Back';
  return `${signedIn ? 'Go' : 'Back'} to ${theirs(child.displayName)} pages`;
}

export default function SchoolSidePage() {
  const { user, enableMode, renewSignIn } = useAuth();
  const navigate = useNavigate();
  const { from, signedIn = false } = useLocation().state ?? {};
  const back = useWayBack(signedIn);
  const [name, setName] = useState(user?.fullName || user?.full_name || '');
  const [className, setClassName] = useState('');
  const [password, setPassword] = useState('');
  const [old] = useState(signInIsOld); // the school's pages want a sign-in of today (QA R2-1)
  const { wrong, refs, stop, clear } = useProblems(['name', 'password'], { start: true });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const invited = from?.pathname === JOIN_PATH;

  // The password first: a wrong one changes nothing. Then the side, and the name that a school's members see.
  async function open() {
    if (old) {
      try {
        await renewSignIn(password);
      } catch (error) {
        throw Object.assign(new Error('Not signed in again', { cause: error }), { words: signInRefusal(error) });
      }
    }
    await enableMode('teacher');
    if (name.trim() !== (user.fullName || user.full_name)) await authService.updateName(name.trim());
    await saveFirstClass(user, className).catch(() => {}); // it can be made on Home just as well
  }

  async function start(event) {
    event.preventDefault();
    const missing = {
      name: name.trim() ? '' : 'Type your name.',
      password: old && !password ? 'Type your password.' : '',
    };
    if (busy || stop(missing)) return;
    setBusy(true);
    setProblem('');
    try {
      await open();
      const to = from ? `${from.pathname}${from.search || ''}` : sideHome('teacher');
      navigate(to, { replace: true, state: invited ? { joinNow: true } : undefined });
    } catch (error) {
      setProblem(error.words ?? problemWords(error));
      setBusy(false);
    }
  }

  if (hasMode(user, 'teacher') && !busy && !problem) return <Navigate to={sideHome('teacher')} replace />;
  const greeting = signedIn ? `You’re signed in, ${firstName(user)}. So far you use MySmartTeach as a parent. ` : '';
  return (
    <AuthFrame title="Set up your school side" description={greeting + TEXT}>
      {problem ? (
        <Alert severity="error" sx={{ width: '100%', mb: 2 }}>
          {problem}
        </Alert>
      ) : null}
      <Box component="form" noValidate onSubmit={start} sx={{ width: '100%' }}>
        <Stack className="mst-auth-stack" spacing={2}>
          <LabeledField
            required
            id="fullName"
            label="Full name"
            name="fullName"
            autoComplete="name"
            inputProps={{ maxLength: 120 }}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              clear('name');
            }}
            disabled={busy}
            error={Boolean(wrong.name)}
            helperText={wrong.name}
            inputRef={refs.name}
          />
          {invited ? null : (
            <LabeledField
              id="className"
              label="Your first class, like 7B Maths"
              name="className"
              autoComplete="off"
              inputProps={{ maxLength: 100 }}
              value={className}
              onChange={(event) => setClassName(event.target.value)}
              disabled={busy}
              helperText="You can leave this empty."
            />
          )}
          {old ? (
            <>
              <input type="email" name="email" autoComplete="username" value={user?.email ?? ''} readOnly hidden />
              <PasswordInput
                id="password"
                label="Your password"
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  clear('password');
                }}
                disabled={busy}
                error={Boolean(wrong.password)}
                helperText={wrong.password || 'To keep your school’s pages safe.'}
                inputRef={refs.password}
              />
            </>
          ) : null}
          <Button
            type="submit"
            fullWidth
            variant="contained"
            disabled={busy}
            sx={{ py: 1.5 }}
            data-mst="open-school-side"
          >
            {busy ? <CircularProgress size={24} color="inherit" /> : 'Start'}
          </Button>
          <Button
            component={Link}
            to={sideHome('parent')}
            fullWidth
            variant="outlined"
            sx={{ py: 1.5 }}
            data-mst="back-to-child"
          >
            {back}
          </Button>
        </Stack>
      </Box>
    </AuthFrame>
  );
}
