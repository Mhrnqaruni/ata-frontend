// An account's Plan section (design §3.12, R38), on a teacher's page and an organisation's: its facts, use, limits,
// overrides, grants, history, the owner's actions and their record. Before launch it shows what is stored, and a banner.
// Area: owner

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Tooltip } from '@mui/material';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import ActionDialog from './ActionDialog';
import ChangesTable from './ChangesTable';
import LaunchBanner from './LaunchBanner';
import PlanFacts from './PlanFacts';
import { GrantsTable, HistoryTable, LimitsTable, MembersTable, OverridesTable, UsageTable } from './PlanTables';
import ResetLinkDialog from './ResetLinkDialog';
import { DORMANT } from './billingWords';
import { actionOf, actionsFor } from './actionRules';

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

// One outlined button for each action that fits this account. A trial action says why it is off before launch.
function ActionButtons({ kind, plan, launched, hasUser, onPick }) {
  const actions = actionsFor(kind, plan).filter((action) => action.key !== 'reset_link' || hasUser);
  return (
    <div className="owner-actions" data-mst="owner-actions">
      {actions.map((action) => {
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
  const { space, payments, launched } = detail;
  const org = space.kind === 'organization';
  const accountName = user ? user.name || user.email : space.label; // as the page's own title reads it
  const stripe = payments.stripe_subscription_url || payments.stripe_customer_url;
  const close = () => setActing(null);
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
      <ActionButtons
        hasUser={Boolean(user)}
        kind={space.kind}
        launched={launched}
        onPick={setActing}
        plan={detail.plan}
      />
      {launched ? (
        <>
          <PlanFacts detail={detail} />
          <Heading>This period</Heading>
          <UsageTable usage={detail.usage} />
          <Heading>Limits</Heading>
          <LimitsTable limits={detail.limits} />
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
        <>
          <Heading>Members this month</Heading>
          <MembersTable members={detail.usage.members} />
        </>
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
      {acting && acting !== 'reset_link' ? (
        <ActionDialog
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
