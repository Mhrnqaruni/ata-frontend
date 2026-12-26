// A child's Home (Phase 1.71, design B2, K17): the one next thing to do, the three ways to help, how the child is doing, and
// last time. It appears as a whole when its one call has answered; coming back, the last known one stands there at once.
// Area: family

import { useState } from 'react';
import ChatBubbleRounded from '@mui/icons-material/ChatBubbleRounded';
import EditRounded from '@mui/icons-material/EditRounded';
import PhotoCameraRounded from '@mui/icons-material/PhotoCameraRounded';
import { useMediaQuery } from '@mui/material';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { familyPath, oldAddress } from '../familyPaths';
import { theirs } from '../familyWords';
import { useFamily } from '../useFamily';
import { PlacePage } from '../ui/Frame';
import { Choice, Quiet, QuietLinks, Title } from '../ui/parts';
import useOpened from '../work/useOpened';
import WorkRows from '../work/WorkRows';
import { isolated } from '../work/workWords';
import Doing from './Doing';
import { isLater, putLater, readLater } from './later';
import NextCard from './NextCard';
import { doingOf, homeTitle, lastOnes, nextStep, nothingYet, photoIsFirst } from './nextStep';
import { CantShow, Wait } from './states';
import useHome from './useHome';
import usePhotoChooser from './usePhotoChooser';
import './home.css';

export default function HomePage() {
  const { child } = useFamily();
  const { pathname, search } = useLocation();
  const old = oldAddress(pathname, search); // an old window's address, such as ?dialog=make-quiz
  if (old) return <Navigate to={old} replace />;
  return <Home key={child.id} child={child} />;
}

function Home({ child }) {
  const home = useHome(child.id);
  // The last known Home stays when a later call fails; only a first failure has nothing to show.
  if (home.data) return <Shown child={child} home={home.data} />;
  return <PlacePage place="home">{home.isError ? <CantShow onRetry={() => home.refetch()} /> : <Wait />}</PlacePage>;
}

/** The step to show, what was opened on this device, and "Later". */
function useNextStep(childId, home) {
  const userId = useAuth().user?.id;
  const opened = useOpened(childId);
  const [putOff, setPutOff] = useState(() => readLater(userId, childId));
  const step = nextStep(home, { opened, later: (one) => isLater(putOff, one) });
  return { step, opened, later: () => setPutOff(putLater(userId, childId, step)) };
}

function Shown({ child, home }) {
  const { user } = useAuth();
  const { step, opened, later } = useNextStep(child.id, home);
  const photo = usePhotoChooser(child.id);
  const name = child.displayName;
  const first = nothingYet(home);
  const last = lastOnes(home);
  const title = homeTitle(name, { first, fullName: user?.fullName || user?.full_name });
  const letters = title.replace(/m/gi, 'mm').length; // an m is as wide as two of the others
  return (
    <PlacePage place="home">
      <Title tab="Home">
        <span className="pa-need" style={{ '--letters': letters }}>
          {title}
        </span>
      </Title>
      {child.gradeLevel ? null : (
        <p className="pa-small">
          Which year is <bdi>{name}</bdi> in?{' '}
          <Quiet to={`/family/settings/children/${child.id}`} data-mst="choose-year">
            Choose
          </Quiet>
        </p>
      )}
      {step ? <NextCard child={child} home={home} step={step} onLater={later} /> : null}
      <Ways child={child} step={step} onPhoto={photo.open} />
      {photo.input}
      <Doing name={name} {...doingOf(home, step, child)} />
      {last.length ? (
        <>
          <h2 className="pa-h2 pa-gap">Last time</h2>
          <WorkRows childId={child.id} items={last} opened={opened} />
          <QuietLinks>
            <Quiet to={familyPath(child.id, 'work')} data-mst="see-work">
              {`See all of ${theirs(isolated(name))} work`}
            </Quiet>
          </QuietLinks>
        </>
      ) : null}
      {first ? (
        <p className="pa-small">
          Are you a teacher, too?{' '}
          <Quiet to="/family/settings#switch" data-mst="teacher-too">
            Switch to school
          </Quiet>
        </p>
      ) : null}
    </PlacePage>
  );
}

/** The three ways to help, in the same place on every visit. */
function Ways({ child, step, onPhoto }) {
  const touch = useMediaQuery('(pointer: coarse)', { noSsr: true });
  return (
    <>
      <Choice
        icon={PhotoCameraRounded}
        title={touch ? 'Take a photo of homework' : 'Add a photo of homework'}
        hint="We help you with it, or we check it"
        first={photoIsFirst(step)}
        onClick={onPhoto}
        data-mst="home-photo"
      />
      <Choice
        icon={ChatBubbleRounded}
        title="Ask a question"
        hint="Type it or say it"
        to={familyPath(child.id, 'ask')}
        data-mst="home-ask"
      />
      <Choice
        icon={EditRounded}
        title="Practise"
        hint={`A quiz or a test for ${isolated(child.displayName)}`}
        to={familyPath(child.id, 'practise')}
        data-mst="home-practise"
      />
    </>
  );
}
