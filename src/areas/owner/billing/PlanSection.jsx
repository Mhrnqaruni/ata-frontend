// An account's Plan section (design §3.12, R38), on a teacher's page and an organisation's: its facts, use, limits,
// overrides, grants, history, the owner's actions and their record. Before launch it shows what is stored, and a banner.
// Area: owner

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Menu, MenuItem, Tooltip } from '@mui/material';
import ArrowDropDownRounded from '@mui/icons-material/ArrowDropDownRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import EndAccessDialog from '../access/EndAccessDialog';
import RestoreAccessDialog from '../access/RestoreAccessDialog';
import ActionDialog from './ActionDialog';
import ChangesTable from './ChangesTable';
import { CreditLimits, CreditMembers, OrgCreditsHead } from './CreditParts';
import LaunchBanner from './LaunchBanner';
import PlanFacts from './PlanFacts';
import { GrantsTable, HistoryTable, LimitsTable, MembersTable, OverridesTable, UsageTable } from './PlanTables';
import ResetLinkDialog from './ResetLinkDialog';
import { DORMANT } from './billingWords';
import { actionOf, actionRows, actionsFor, titleFor } from './actionRules';

// The actions that need the teacher's own account, and those with a dialog of their own rather than ActionDialog.
const NEEDS_USER = ['reset_link', 'end_access'];
const OWN_DIALOG = ['reset_link', 'end_access', 'restore_access'];

// The card every Plan section sits in, so the section bar can find it while the account is still loading.
export function PlanShell({ link, children }) {
  return (
    <section className="owner-card owner-section owner-anchor" id="plan">
      <header className="mst-card-head owner-card-head">
        <h2>Plan</h2>
        {link}
      </header>
      {children}
    </section>
  );
}

// "More ▾": the rare and risky actions in a menu, the two endings in the error colour (design §3.19, B6). One that waits
// for the launch is shown off, and says why on hover.
function MoreMenu({ actions, launched, onPick }) {
  const [anchor, setAnchor] = useState(null);
  if (!actions.length) return null;
  const pick = (key) => {
    setAnchor(null);
    onPick(key);
  };
  return (
    <>
      <Button
        aria-controls={anchor ? 'owner-more-actions' : undefined}
        aria-expanded={anchor ? 'true' : undefined}
        aria-haspopup="menu"
        endIcon={<ArrowDropDownRounded />}
        onClick={(event) => setAnchor(event.currentTarget)}
        size="small"
        variant="outlined"
      >
        More
      </Button>
      <Menu anchorEl={anchor} id="owner-more-actions" onClose={() => setAnchor(null)} open={Boolean(anchor)}>
        {actions.map((action) => {
          const blocked = action.needsLaunch && !launched;
          const item = (
            <MenuItem
              disabled={blocked}
              key={action.key}
              onClick={() => pick(action.key)}
              sx={action.danger ? { color: 'error.main' } : undefined}
            >
              {action.label}
            </MenuItem>
          );
          return blocked ? (
            <Tooltip key={action.key} placement="left" title={DORMANT.title}>
              <span>{item}</span>
            </Tooltip>
          ) : (
            item
          );
        })}
      </Menu>
    </>
  );
}

// The actions that fit this account, by use (actionRules.actionRows): outlined buttons, then "More". A trial action says
// why it is off before launch.
function ActionButtons({ kind, plan, launched, hasUser, onPick }) {
  const actions = actionsFor(kind, plan).filter((action) => !NEEDS_USER.includes(action.key) || hasUser);
  const { main, more } = actionRows(actions);
  return (
    <div className="owner-actions" data-mst="owner-actions">
      {main.map((action) => {
        const blocked = action.needsLaunch && !launched;
        return (
          <Tooltip key={action.key} title={blocked ? DORMANT.title : ''}>
            <span>
              <Button disabled={blocked} onClick={() => onPick(action.key)} size="small" variant="outlined">
                {action.label}
              </Button>
            </span>
          </Tooltip>
        );
      })}
      <MoreMenu actions={more} launched={launched} onPick={onPick} />
    </div>
  );
}

// An account with none of these shouldn't get an empty table for each: one quiet line says so.
const Quiet = ({ children }) => <p className="owner-quiet">{children}</p>;

const Heading = ({ children, link }) => (
  <h3 className="owner-subhead">
    {children} {link}
  </h3>
);

// `user` is the teacher whose Personal space this is (for "Help back in"); an organisation has none.
export default function PlanSection({ detail, user }) {
  const [acting, setActing] = useState(null);
  const [start, setStart] = useState(); // the member a dialog opens with chosen: a Members row's Grant extra
  const { space, payments, launched } = detail;
  const org = space.kind === 'organization';
  const credits = Boolean(detail.credit_plan); // null while credits are off (SOT-10): the units' tables show instead
  const accountName = user ? user.name || user.email : space.label; // as the page's own title reads it
  const stripe = payments.stripe_subscription_url || payments.stripe_customer_url;
  const open = (key, initial) => {
    setStart(initial);
    setActing(key);
  };
  const close = () => open(null);
  return (
    <PlanShell
      link={
        stripe ? (
          <a className="mst-panel-link" href={stripe} rel="noopener noreferrer" target="_blank">
            Open in Stripe <OpenInNewRounded aria-hidden="true" />
          </a>
        ) : null
      }
    >
      <LaunchBanner launched={launched} />
      <ActionButtons hasUser={Boolean(user)} kind={space.kind} launched={launched} onPick={open} plan={detail.plan} />
      {launched ? (
        <>
          <PlanFacts detail={detail} />
          <Heading>This period</Heading>
          <UsageTable
            creditRow={detail.credit_row}
            head={credits && org ? <OrgCreditsHead plan={detail.credit_plan} usage={detail.usage} /> : undefined}
            usage={detail.usage}
          />
          <Heading>Limits</Heading>
          {credits ? <CreditLimits detail={detail} /> : <LimitsTable limits={detail.limits} />}
        </>
      ) : null}
      <Heading>Changed limits</Heading>
      {detail.overrides.length ? (
        <OverridesTable overrides={detail.overrides} />
      ) : (
        <Quiet>No limits have been changed.</Quiet>
      )}
      <Heading>Extra granted</Heading>
      {detail.grants.length ? <GrantsTable grants={detail.grants} /> : <Quiet>Nothing has been granted.</Quiet>}
      {launched && org && detail.usage.members.length ? (
        credits ? (
          <CreditMembers onGrant={(userId) => open('grant', { user_id: userId })} usage={detail.usage} />
        ) : (
          <>
            <Heading>Members this month</Heading>
            <MembersTable members={detail.usage.members} />
          </>
        )
      ) : null}
      {launched ? (
        <>
          <Heading>Plan history</Heading>
          <HistoryTable history={detail.history} />
        </>
      ) : null}
      <Heading
        link={
          <Link className="mst-panel-link" to={`/owner/changes?target=${encodeURIComponent(space.space_id)}`}>
            See all <ChevronRightRounded aria-hidden="true" />
          </Link>
        }
      >
        Owner actions on this account
      </Heading>
      {detail.changes.length ? (
        <ChangesTable changes={detail.changes} />
      ) : (
        <Quiet>No owner actions on this account yet.</Quiet>
      )}
      {acting === 'reset_link' ? <ResetLinkDialog onClose={close} user={user} /> : null}
      {acting === 'end_access' ? (
        <EndAccessDialog
          emails={user.email}
          intro={actionOf('end_access').note}
          onClose={close}
          title={titleFor(actionOf('end_access'), accountName)}
        />
      ) : null}
      {acting === 'restore_access' ? (
        <RestoreAccessDialog label={accountName} onClose={close} spaceId={space.space_id} />
      ) : null}
      {acting && !OWN_DIALOG.includes(acting) ? (
        <ActionDialog
          credits={(detail.limits || []).some((row) => row.unit === 'credits')}
          initial={start}
          kind={space.kind}
          label={accountName}
          members={detail.usage.members}
          onClose={close}
          plan={detail.plan}
          space={space}
          spaceId={space.space_id}
          spec={actionOf(acting)}
        />
      ) : null}
    </PlanShell>
  );
}
