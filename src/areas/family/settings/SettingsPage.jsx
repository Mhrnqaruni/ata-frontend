// The parents' Settings (Phase 1.71, design A9 and C11): one page in plain rows, nothing behind a second level. The parent,
// the children, light or dark, four honest answers, the way to the school side, and signing out.
// Area: family

import { useState } from 'react';
import AddRounded from '@mui/icons-material/AddRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import DarkModeRounded from '@mui/icons-material/DarkModeRounded';
import LightModeRounded from '@mui/icons-material/LightModeRounded';
import LogoutRounded from '@mui/icons-material/LogoutRounded';
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded';
import useSideSwitch from '../../../components/common/useSideSwitch';
import { useAuth } from '../../../hooks/useAuth';
import { useThemeMode } from '../../../hooks/useThemeMode';
import { childSettingsPath } from '../familyPaths';
import { useFamily } from '../useFamily';
import { Face, PlacePage } from '../ui/Frame';
import { isolated } from '../ui/inSentence';
import { Button, Message, Press, Row, Rows, Title } from '../ui/parts';
import GoodToKnow from './GoodToKnow';
import { asksWhatsHard } from './hardRules';
import { NameWindow, PasswordWindow } from './windows';
import './settings.css';

export default function SettingsPage() {
  return (
    <PlacePage place="settings">
      <Title>Settings</Title>
      <You />
      <Children />
      <Look />
      <section className="pa-part">
        <h2 className="pa-h2">Good to know</h2>
        <GoodToKnow />
      </section>
      <SwitchToSchool />
    </PlacePage>
  );
}

/** One of the parent's own facts. When it can be changed, the whole row opens its window; `said` is read out for it. */
function Fact({ name, value, said, onChange, mst }) {
  const words = (
    <span>
      <span className="pa-small">{name}</span>
      <b dir="auto">{value}</b>
    </span>
  );
  return (
    <li>
      {onChange ? (
        <Press className="pa-row pa-fact" onClick={onChange} aria-label={`${said}. Change`} data-mst={mst}>
          {words}
          <ChevronRightRounded aria-hidden />
        </Press>
      ) : (
        <div className="pa-row pa-fact" data-plain="">
          {words}
        </div>
      )}
    </li>
  );
}

function You() {
  const { user } = useAuth();
  const name = user?.fullName;
  const [open, setOpen] = useState(''); // 'name' or 'password'
  const [saved, setSaved] = useState(false);
  const closeName = (done) => {
    setOpen('');
    setSaved(done === true);
  };
  return (
    <section className="pa-part">
      <h2 className="pa-h2">You</h2>
      <Rows>
        <Fact name="Name" value={name} said={`Name, ${name}`} onChange={() => setOpen('name')} mst="change-name" />
        <Fact name="Email" value={user?.email} />
        <Fact
          name="Password"
          value="••••••••"
          said="Password"
          onChange={() => setOpen('password')}
          mst="change-password-open"
        />
      </Rows>
      {saved ? <Message kind="good">Saved.</Message> : null}
      {open === 'name' ? <NameWindow onClose={closeName} /> : null}
      {open === 'password' ? <PasswordWindow onClose={() => setOpen('')} /> : null}
    </section>
  );
}

/** Under a child's name: the year, and while nothing is ticked or written, the question what's hard. */
const ChildLine = ({ child }) => (
  <>
    {child.gradeLevel}
    {asksWhatsHard(child) ? (
      <>
        <br />
        Is something hard for {isolated(child.displayName)}?
      </>
    ) : null}
  </>
);

function Children() {
  const { children } = useFamily();
  return (
    <section className="pa-part">
      <h2 className="pa-h2">Your children</h2>
      <Rows>
        {children.map((child) => (
          <Row
            key={child.id}
            lead={<Face child={child} />}
            title={child.displayName}
            small={<ChildLine child={child} />}
            to={childSettingsPath(child.id)}
            data-mst="change-child-details"
          />
        ))}
        <Row
          icon={AddRounded}
          title={<span className="pa-blue">Add a child</span>}
          to="/family/add-child"
          state={{ from: 'settings' }}
          data-mst="add-a-child"
        />
      </Rows>
    </section>
  );
}

const LOOK_WORDS = [
  { mode: 'light', words: 'Light', icon: LightModeRounded },
  { mode: 'dark', words: 'Dark', icon: DarkModeRounded },
];

function Look() {
  const { mode: worn, toggleThemeMode } = useThemeMode();
  return (
    <section className="pa-part">
      <h2 className="pa-h2">Light or dark</h2>
      <div className="pa-look">
        {LOOK_WORDS.map(({ mode, words, icon: Icon }) => (
          <button
            key={mode}
            type="button"
            className="pa-btn"
            data-second=""
            data-on={mode === worn ? '' : undefined}
            aria-pressed={mode === worn}
            data-mst={`look-${mode}`}
            onClick={() => (mode === worn ? undefined : toggleThemeMode())}
          >
            <Icon aria-hidden />
            {words}
            {mode === worn ? ' ✓' : ''}
          </button>
        ))}
      </div>
    </section>
  );
}

/** The way to the other side, then "Sign out", last on the page. */
function SwitchToSchool() {
  const { logout } = useAuth();
  const switchTo = useSideSwitch();
  return (
    <section className="pa-part">
      <h2 className="pa-h2" id="switch">
        Switch to school
      </h2>
      <div className="pa-card">
        <p>Are you a teacher, too? You use the same email and password there.</p>
        <Button second icon={SwapHorizRounded} onClick={() => switchTo('teacher')} data-mst="switch-to-school">
          Switch to school
        </Button>
      </div>
      <Button second icon={LogoutRounded} onClick={logout} data-mst="sign-out">
        Sign out
      </Button>
    </section>
  );
}
