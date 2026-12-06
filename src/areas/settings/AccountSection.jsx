// Settings → Account (design §3.3 and SOT-21.7): the name, email, password and parent mode as rows of one card, then how
// to close the account as a contact link. Parent mode sits here because parent-only accounts don't see Settings.
// Area: settings

import { useState } from 'react';
import { Button, Link } from '@mui/material';
import useModeSwitch from '../../components/common/useModeSwitch';
import { useAuth } from '../../hooks/useAuth';
import { hasMode } from '../../services/accountModes';
import { contactHref } from './contact';
import NameDialog from './NameDialog';
import PasswordDialog from './PasswordDialog';
import { usePlanMe } from './queries';
import SettingRow from './SettingRow';
import { ACCOUNT } from './words';
import './settings.css';

const SITE = 'https://www.mysmartteach.com';

// "contact us" as the owner's support link; nothing to link to until the owner sets one.
function ContactUs({ href, children = ACCOUNT.contactUs }) {
  return (
    <Link href={href} rel="noopener noreferrer" target={href.startsWith('https:') ? '_blank' : undefined}>
      {children}
    </Link>
  );
}

function ParentModeRow() {
  const { user } = useAuth();
  const { select, pending, error } = useModeSwitch();
  const on = hasMode(user, 'parent');
  return (
    <SettingRow
      action={
        <Button
          data-mst="parent-mode"
          disabled={pending}
          onClick={() => select('parent')}
          size="small"
          variant="outlined"
        >
          {on ? ACCOUNT.openParent : ACCOUNT.switchToParent}
        </Button>
      }
      error={error ? ACCOUNT.parentFailed : undefined}
      label={ACCOUNT.parentMode}
    >
      {ACCOUNT.parentHint}
    </SettingRow>
  );
}

export default function AccountSection() {
  const { user } = useAuth();
  const { contact } = usePlanMe();
  const [dialog, setDialog] = useState(null); // 'name' | 'password'
  const href = contactHref(contact);

  return (
    <div className="mst-set-stack" data-mst="settings-account">
      <section className="mst-g1 mst-rim mst-set-card">
        <SettingRow
          action={
            <Button data-mst="change-name" onClick={() => setDialog('name')} size="small" variant="outlined">
              {ACCOUNT.change}
            </Button>
          }
          label={ACCOUNT.name}
        >
          {user?.fullName || user?.full_name || ''}
        </SettingRow>
        <SettingRow
          help={
            href ? (
              <>
                {ACCOUNT.emailHelp}
                <ContactUs href={href} />.
              </>
            ) : undefined
          }
          label={ACCOUNT.email}
        >
          <span className="mst-set-wrap">{user?.email}</span>
        </SettingRow>
        <SettingRow
          action={
            <Button
              data-mst="change-password-open"
              onClick={() => setDialog('password')}
              size="small"
              variant="outlined"
            >
              {ACCOUNT.changePassword}
            </Button>
          }
          label={ACCOUNT.password}
        >
          {ACCOUNT.passwordDots}
        </SettingRow>
        <ParentModeRow />
        <p className="mst-set-close" data-mst="close-account">
          {href ? (
            <>
              {ACCOUNT.closeWith}
              <ContactUs href={href} />
              {ACCOUNT.closeEnd}
            </>
          ) : (
            <>
              {ACCOUNT.closeFallback}
              <Link href={SITE} rel="noopener noreferrer" target="_blank">
                {ACCOUNT.site}
              </Link>
              {ACCOUNT.closeEnd}
            </>
          )}
        </p>
      </section>
      {dialog === 'name' ? <NameDialog onClose={() => setDialog(null)} /> : null}
      {dialog === 'password' ? <PasswordDialog onClose={() => setDialog(null)} /> : null}
    </div>
  );
}
