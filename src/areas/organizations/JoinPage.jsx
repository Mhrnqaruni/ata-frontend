// The invite page (design §3.6), at /join-organisation and outside the teacher layout: which organisation, who is
// signed in, and what joining does; and a card with its reason for every link that can't be used.
// Area: organizations

import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Skeleton } from '@mui/material';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import logo from '../../assets/mst_logo_no_bg.png';
import { useAuth } from '../../hooks/useAuth';
import { hasMode } from '../../services/accountModes';
import { codeOf, getMembers, getSpaces, readOrganization } from '../../services/organizationService';
import useJoinActions from './joinActions';
import { isFinal, joinState, otherOrgLine } from './joinRules';
import { arriveWithToken, clearJoinToken, hideFragment } from './joinToken';
import { leaveBlock } from './orgRules';
import { JOIN } from './orgWords';
import { JOIN_PATH, ORGANISATION_PATH } from './paths';
import SpaceTile from './SpaceTile';
import useInvitePreview from './useInvitePreview';
import { orgPageName } from './words';
import './organization.css';

// What Join answers that is final for this link, as opposed to a try-again.
const FINAL_CODES = [
  'INVITE_NOT_FOUND',
  'INVITE_USED',
  'INVITE_EXPIRED',
  'INVITE_CANCELLED',
  'ALREADY_MEMBER',
  'ALREADY_IN_ORGANIZATION',
];

// The teacher's own organisation, read fresh and never from a cache (SOT-5, round 3 Q33): undefined while it's read,
// null for none. A signed-out visitor and a parent-only account have none to find, so the call is skipped.
function useOwnOrganization(teacher) {
  const [read, setRead] = useState(undefined);
  useEffect(() => {
    if (!teacher) return undefined;
    let live = true;
    getSpaces()
      .then(({ organization }) => live && setRead(organization))
      .catch(() => live && setRead(null)); // not read: Join will say if they're in one
    return () => {
      live = false;
    };
  }, [teacher]);
  return teacher ? read : null;
}

// Whether the organisation they're in has them as its only admin, which decides the card's last sentence.
function useOnlyAdmin(organization) {
  const [only, setOnly] = useState(false);
  const { id, role } = organization || {};
  useEffect(() => {
    if (role !== 'admin') return undefined;
    let live = true;
    getMembers(id)
      .then((members) => live && setOnly(Boolean(members.admin && leaveBlock(members.members))))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [id, role]);
  return role === 'admin' && only;
}

function Shell({ children }) {
  return (
    <main className="mst-join" data-mst="join-page">
      <img alt="MySmartTeach" className="mst-join-logo" src={logo} />
      <section className="mst-g2 mst-join-card">{children}</section>
    </main>
  );
}

const WarnTile = () => (
  <span aria-hidden="true" className="mst-join-warn">
    <ErrorOutlineRounded />
  </span>
);

function Head({ tile, title, line }) {
  return (
    <div className="mst-join-head">
      {tile}
      <h1>{title}</h1>
      {line ? <p>{line}</p> : null}
    </div>
  );
}

// A link that can't be used: the warning tile, why, and where to go. Nothing changes, and the link stays as it was.
function Problem({ title, line, children }) {
  return (
    <Shell>
      <Head line={line} tile={<WarnTile />} title={title} />
      <div className="mst-join-actions">{children}</div>
    </Shell>
  );
}

const Home = () => (
  <Button component={RouterLink} fullWidth to="/" variant="outlined">
    {JOIN.goHome}
  </Button>
);

const SignIn = ({ variant = 'outlined', label = JOIN.signIn }) => (
  <Button component={RouterLink} fullWidth to={`/login?next=${JOIN_PATH}`} variant={variant}>
    {label}
  </Button>
);

export default function JoinPage() {
  const { user, isAuthenticated, isAuthLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [token] = useState(arriveWithToken); // the address's token, or the one kept for this tab
  useEffect(hideFragment, []); // and the address bar is cleaned right after
  const preview = useInvitePreview(token);
  const teacher = isAuthenticated && hasMode(user, 'teacher');
  const own = useOwnOrganization(teacher);
  const { join, open } = useJoinActions();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [refusal, setRefusal] = useState(null);
  const unsure = useRef(false); // a try ended with no answer from the server, so it may have gone through

  const state = isAuthLoading
    ? { kind: 'loading' }
    : joinState({ preview, account: isAuthenticated ? { teacher } : null, organization: own, refusal });
  const { kind, organization: current } = state;
  const onlyAdmin = useOnlyAdmin(kind === 'other-org' ? current : null);
  const name = preview?.organizationName ?? '';

  // A final answer for a signed-in person ends the link here: the kept token goes (SOT-5, round 2 Q39).
  useEffect(() => {
    if (isAuthenticated && isFinal(kind) && !preview?.unreachable) clearJoinToken();
  }, [isAuthenticated, kind, preview]);

  async function doJoin() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await join(token, user); // enters the organisation and leaves this page
    } catch (error) {
      const code = codeOf(error);
      const theirs = readOrganization(error?.response?.data?.organization);
      if (code === 'ALREADY_MEMBER' && unsure.current && theirs) {
        open(user, theirs, JOIN.welcome(theirs.name)); // this page's own earlier try did go through: that's a success
        return;
      }
      unsure.current ||= !error?.response || error.response.status >= 500;
      if (FINAL_CODES.includes(code)) setRefusal({ code, organization: theirs });
      else setFailed(true); // a try-again, or no answer: the card stays, and the token with it
    } finally {
      setBusy(false);
    }
  }

  function switchAccount() {
    logout(); // the token stays (sign-out never clears it), so the signed-out page comes back to the same link
    navigate(JOIN_PATH, { replace: true });
  }

  if (kind === 'loading') {
    return (
      <Shell>
        <div aria-busy="true" className="mst-join-loading">
          <Skeleton height={48} variant="rounded" width={48} />
          <Skeleton height={28} width="70%" />
          <Skeleton height={20} width="45%" />
        </div>
      </Shell>
    );
  }
  if (kind === 'not-found') {
    return (
      <Problem line={JOIN.notFoundLine} title={JOIN.notFound}>
        <Home />
      </Problem>
    );
  }
  if (kind === 'used') {
    return isAuthenticated ? (
      <Problem line={JOIN.usedSignedIn} title={JOIN.used}>
        <Home />
      </Problem>
    ) : (
      <Problem line={JOIN.usedSignedOut} title={JOIN.used}>
        <SignIn variant="contained" />
      </Problem>
    );
  }
  if (kind === 'expired' || kind === 'cancelled') {
    return (
      <Problem line={JOIN.askForNew} title={kind === 'expired' ? JOIN.expired : JOIN.cancelled}>
        <Home />
      </Problem>
    );
  }
  if (kind === 'other-org') {
    const line = otherOrgLine({ joining: name, current: current.name, expiresAt: preview?.expiresAt, onlyAdmin });
    return (
      <Problem line={line} title={JOIN.alreadyIn(current.name)}>
        <Button component={RouterLink} fullWidth to={ORGANISATION_PATH} variant="contained">
          {orgPageName(current.role === 'admin')}
        </Button>
        <Home />
      </Problem>
    );
  }
  if (kind === 'already-here') {
    return (
      <Shell>
        <Head tile={<SpaceTile name={current.name} size={48} />} title={JOIN.alreadyIn(current.name)} />
        <div className="mst-join-actions">
          <Button fullWidth onClick={() => open(user, current)} variant="contained">
            {JOIN.open(current.name)}
          </Button>
        </div>
      </Shell>
    );
  }

  // A link that can be used: the organisation, what the admins will see, and the way in.
  const head = <Head line={JOIN.line} tile={<SpaceTile name={name} size={48} />} title={JOIN.title(name)} />;
  const disclosure = (
    <ul className="mst-join-note">
      {JOIN.disclosure.map(({ subject, rest }) => (
        <li key={rest}>
          <strong>{subject}</strong>
          {rest}
        </li>
      ))}
    </ul>
  );
  if (kind === 'sign-up') {
    return (
      <Shell>
        {head}
        {disclosure}
        <div className="mst-join-actions">
          <Button component={RouterLink} fullWidth to={`/register?next=${JOIN_PATH}`} variant="contained">
            {JOIN.createAndJoin}
          </Button>
          <SignIn label={JOIN.signInAndJoin} />
        </div>
      </Shell>
    );
  }
  const who = user?.fullName || user?.full_name || user?.email || '';
  return (
    <Shell>
      {head}
      <div className="mst-join-account">
        <span aria-hidden="true" className="mst-avatar">
          {who.trim().charAt(0).toUpperCase() || '?'}
        </span>
        <span className="mst-join-who">
          <strong>{JOIN.signedInAs(who)}</strong>
          {user?.email && user.email !== who ? <span>{user.email}</span> : null}
        </span>
        <Button data-mst="switch-account" onClick={switchAccount} size="small">
          {JOIN.switchAccount}
        </Button>
      </div>
      {teacher ? null : <p className="mst-join-line">{JOIN.parentNote}</p>}
      {disclosure}
      {failed ? <Alert severity="error">{JOIN.failed}</Alert> : null}
      <div className="mst-join-actions">
        <Button data-mst="join-organisation" disabled={busy} fullWidth onClick={doJoin} variant="contained">
          {busy ? JOIN.joining : JOIN.join(name)}
        </Button>
      </div>
    </Shell>
  );
}
