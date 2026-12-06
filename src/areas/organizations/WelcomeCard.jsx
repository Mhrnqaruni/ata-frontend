// The welcome card at the top of Home in an organisation that has no class yet (design §3.8). An admin is offered to
// invite a teacher and to create a class; a member to create a class and to see what colleagues have shared.
// Area: organizations

import { useState } from 'react';
import { Button } from '@mui/material';
import { Link } from 'react-router-dom';
import InviteDialog from './InviteDialog';
import { useSpace } from './SpaceProvider';
import { WELCOME } from './words';
import './spaces.css';

/** `classCount` is Home's own count for this space; nothing shows until it's known, or once the space has a class. */
export default function WelcomeCard({ classCount }) {
  const shell = useSpace();
  const [inviting, setInviting] = useState(false);
  const { space, organization, isAdmin } = shell || {};
  // Not in an organisation, the count isn't known yet, the space has a class, or the role isn't known (it decides the buttons).
  if (!space?.id || classCount !== 0 || !organization?.role) return null;
  const title = WELCOME.title(space.name);
  return (
    <section aria-label={title} className="mst-g1 mst-rim mst-welcome" data-mst="welcome-card">
      <h2 className="mst-card-title">{title}</h2>
      {isAdmin ? null : <p className="mst-welcome-line">{WELCOME.memberLine}</p>}
      <div className="mst-welcome-actions">
        {isAdmin ? (
          <Button data-mst="welcome-invite" onClick={() => setInviting(true)} variant="contained">
            {WELCOME.invite}
          </Button>
        ) : null}
        <Button
          component={Link}
          data-mst="welcome-create-class"
          to="/classes"
          variant={isAdmin ? 'outlined' : 'contained'}
        >
          {WELCOME.createClass}
        </Button>
        {isAdmin ? null : (
          <Button component={Link} data-mst="welcome-shared" to="/quizzes?tab=shared" variant="outlined">
            {WELCOME.sharedQuizzes}
          </Button>
        )}
      </div>
      {inviting ? <InviteDialog onClose={() => setInviting(false)} organization={organization} /> : null}
    </section>
  );
}
