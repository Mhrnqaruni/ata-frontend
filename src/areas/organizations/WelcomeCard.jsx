// The welcome card at the top of Home in an organisation with no class yet (design §3.8): where the teacher's work is,
// with the offer to bring it (Phase 1.58); with nothing to bring: invite a teacher, create a class, see shared quizzes.
// Area: organizations

import { useState } from 'react';
import { Button } from '@mui/material';
import { Link } from 'react-router-dom';
import BringButton, { TakeBackButton } from '../space_moves/BringButton';
import { OFFER } from '../space_moves/offerWords';
import { cardOf } from '../space_moves/places';
import { useOffer } from '../space_moves/queries';
import InviteDialog from './InviteDialog';
import { useSpace } from './SpaceProvider';
import { NOTES, SPACES, WELCOME } from './words';
import './spaces.css';

const LINKS = {
  create: { to: '/classes', 'data-mst': 'welcome-create-class', children: WELCOME.createClass },
  shared: { to: '/quizzes?tab=shared', 'data-mst': 'welcome-shared', children: WELCOME.sharedQuizzes },
  voucher: { to: '/plans#voucher', 'data-mst': 'welcome-voucher', children: OFFER.voucher },
};

// One of the card's buttons, by the name that cardOf gives it; `place` has the work that "Take it back" brings to Personal.
function CardButton({ name, variant, place, onInvite, onPersonal }) {
  if (LINKS[name]) return <Button component={Link} variant={variant} {...LINKS[name]} />;
  if (name === 'invite')
    return (
      <Button data-mst="welcome-invite" onClick={onInvite} variant={variant}>
        {WELCOME.invite}
      </Button>
    );
  if (name === 'personal')
    return (
      <Button data-mst="welcome-personal" onClick={onPersonal} variant={variant}>
        {NOTES.switchTo(SPACES.personal)}
      </Button>
    );
  if (name === 'takeBack') return <TakeBackButton place={place} variant={variant} />;
  return <BringButton variant={variant}>{OFFER[name]}</BringButton>;
}

/** `classCount` is Home's own count here. The card appears whole, once that, the role and the offer are known. */
export default function WelcomeCard({ classCount }) {
  const { space, organization, isAdmin, switchSpace } = useSpace() || {};
  const { waiting, offer } = useOffer();
  const [inviting, setInviting] = useState(false);
  if (!space?.id || classCount !== 0 || !organization?.role || waiting) return null;
  const title = WELCOME.title(space.name);
  const { line, buttons, quiet } = cardOf(offer, isAdmin);
  return (
    <section aria-label={title} className="mst-g1 mst-rim mst-welcome" data-mst="welcome-card">
      <h2 className="mst-card-title">{title}</h2>
      {line ? <p className="mst-welcome-line">{line}</p> : null}
      <div className="mst-welcome-actions">
        {buttons.map((name, i) => (
          <CardButton
            key={name}
            name={name}
            onInvite={() => setInviting(true)}
            onPersonal={() => void switchSpace(null)}
            place={offer?.place}
            variant={i || quiet ? 'outlined' : 'contained'}
          />
        ))}
      </div>
      {inviting ? <InviteDialog onClose={() => setInviting(false)} organization={organization} /> : null}
    </section>
  );
}
