// The invite page (design §3.6), at /join-organisation and outside the teacher layout: which organisation, who is
// signed in, and what joining does; and a card with its reason for every link that can't be used.
// Area: organizations

import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Link, Skeleton } from '@mui/material';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import logo from '../../assets/mst_logo_no_bg.png';
import { useAuth } from '../../hooks/useAuth';
import { hasMode } from '../../services/accountModes';
import { codeOf, getMembers, getSpaces, readOrganization } from '../../services/organizationService';
import { switchPath } from '../../services/sides';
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

// What Join answers that the page shows as a card, as opposed to a try-again. PLAN_LIMIT is no free seat (Phase 1.66):
// its card keeps the link, which works again once a seat is free.
const FINAL_CODES = [
  'INVITE_NOT_FOUND',
  'INVITE_USED',
  'INVITE_EXPIRED',
  'INVITE_CANCELLED',
  'ALREADY_MEMBER',
  'ALREADY_IN_ORGANIZATION',
  'PLAN_LIMIT',
];
const SIGN_UP_PATH = `/register?next=${JOIN_PATH}`;
const SIGN_IN_PATH = `/login?next=${JOIN_PATH}`;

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

// The tile, the title and its line; signed out, from the email's link, "Sent to {email}" under them (Phase 1.66).
function Head({ tile, title, line, sentTo = '' }) {
  return (
    <div className="mst-join-head">
      {tile}
      <h1>{title}</h1>
      {line ? <p>{line}</p> : null}
      {sentTo ? <p className="mst-join-sent">{JOIN.sentTo(sentTo)}</p> : null}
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
  <Button component={RouterLink} fullWidth to={SIGN_IN_PATH} variant={variant}>
    {label}
  </Button>
);

// The auth pages' own bottom line, centred under the main button: "Don't have an account? Sign up" and the like. Without
// `to` its label is plain words, because the button for it stands right above.
const OtherWay = ({ ask, label, to, after }) => (
  <p className="mst-join-switch">
    {ask}
    {to ? (
      <Link component={RouterLink} to={to}>
        {label}
      </Link>
    ) : (
      label
    )}
    {after}
  </p>
);

// Signed out (Phase 1.66 design §3.2 step 8): one main button for their case. From the email's link it follows whether
// the invited address has an account, with the other way as a bottom line; a link with no address, or a copied one whose
// account isn't known (F2, D11), offers both, as before. Whoever may be about to make a second account reads at the foot
// that their first one can join, too (Phase 1.58).
function SignedOutActions({ sentTo, hasAccount }) {
  if (sentTo && hasAccount === true) {
    return (
      <div className="mst-join-actions">
        <SignIn label={JOIN.signInAndJoin} variant="contained" />
        <OtherWay ask={JOIN.askNoAccount} label={JOIN.signUp} to={SIGN_UP_PATH} />
      </div>
    );
  }
  const newHere = sentTo && hasAccount === false;
  return (
    <div className="mst-join-actions">
      <Button component={RouterLink} fullWidth to={SIGN_UP_PATH} variant="contained">
        {JOIN.createAndJoin}
      </Button>
      {newHere ? null : <SignIn label={JOIN.signInAndJoin} />}
      <OtherWay
        after={JOIN.comeAlong}
        ask={JOIN.askHaveAccount}
        label={JOIN.signIn}
        to={newHere ? SIGN_IN_PATH : undefined}
      />
    </div>
  );
}

export default function JoinPage() {
  const { user, isAuthenticated, isAuthLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [{ token, proof }] = useState(arriveWithToken); // the address's link, or the one kept for this tab
  useEffect(hideFragment, []); // and the address bar is cleaned right after
  const preview = useInvitePreview(token, proof);
  const teacher = isAuthenticated && hasMode(user, 'teacher');
  const own = useOwnOrganization(teacher);
  const { join, open } = useJoinActions();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [refusal, setRefusal] = useState(null);
  const unsure = useRef(false); // a try ended with no answer from the server, so it may have gone through

  const account = isAuthenticated ? { teacher, email: user?.email } : null;
  const state = isAuthLoading ? { kind: 'loading' } : joinState({ preview, account, organization: own, refusal });
  const { kind, organization: current, sentTo = '' } = state;
  const onlyAdmin = useOnlyAdmin(kind === 'other-org' ? current : null);
  const name = preview?.organizationName ?? '';
  const inviter = preview?.invitedByName ?? ''; // named on every state (Phase 1.66, D8)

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

  // Somebody with only the parent side sets up their school side first; that page comes back here to join (Phase 1.71, D16).
  const waiting = useRef(useLocation().state?.joinNow === true);
  useEffect(() => {
    if (!waiting.current || !teacher || kind !== 'join') return;
    waiting.current = false;
    void doJoin();
  });
  const press = () =>
    teacher ? doJoin() : navigate(switchPath('teacher'), { state: { from: { pathname: JOIN_PATH } } });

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
      <Problem line={JOIN.askForNew(inviter)} title={JOIN.used}>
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
      <Problem line={JOIN.askForNew(inviter)} title={kind === 'expired' ? JOIN.expired : JOIN.cancelled}>
        <Home />
      </Problem>
    );
  }
  if (kind === 'no-seats') {
    // The kept link stays (it isn't final), so the same link works once a seat is free (Phase 1.66 design §3.6).
    return (
      <Problem line={JOIN.noSeatsLine(inviter)} title={JOIN.noSeats(name)}>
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

  // A link that can be used: the organisation and who invited them, what the admins will see, and the way in.
  const tile = <SpaceTile name={name} size={48} />;
  const signedOut = kind === 'sign-up';
  const head = <Head line={JOIN.line(inviter)} sentTo={signedOut ? sentTo : ''} tile={tile} title={JOIN.title(name)} />;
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
  if (signedOut) {
    return (
      <Shell>
        {head}
        {disclosure}
        <SignedOutActions hasAccount={state.hasAccount} sentTo={sentTo} />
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
      {sentTo ? (
        // Signed in with another address than the invited one: Join still joins with this account (D3), so say so.
        <Alert className="mst-join-other" data-mst="other-address" severity="warning">
          {JOIN.otherAddress[0]}
          <strong>{sentTo}</strong>
          {JOIN.otherAddress[1]}
        </Alert>
      ) : null}
      {teacher ? null : <p className="mst-join-line">{JOIN.parentNote}</p>}
      {disclosure}
      {failed ? <Alert severity="error">{JOIN.failed}</Alert> : null}
      <div className="mst-join-actions">
        <Button data-mst="join-organisation" disabled={busy} fullWidth onClick={press} variant="contained">
          {busy ? JOIN.joining : JOIN.join(name)}
        </Button>
      </div>
    </Shell>
  );
}
