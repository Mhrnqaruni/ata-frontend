// Something that isn't there yet (Phase 1.71, design B3, B5, B12): the page that waits, "That didn't work", "We need one
// more photo" and "We can't check this yet". None of them is a dead end.
// Area: family

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ChatBubbleRounded from '@mui/icons-material/ChatBubbleRounded';
import PhotoCameraRounded from '@mui/icons-material/PhotoCameraRounded';
import { useAuth } from '../../../hooks/useAuth';
import { queryClient } from '../../../services/queryCache';
import useAskLink from '../ask/useAskLink';
import { familyPath } from '../familyPaths';
import { isRunning } from '../familyWords';
import { thingPath } from '../making';
import { parentApi, parentKeys } from '../parentApi';
import { Picture } from '../photo/Pages';
import { materialsOf } from '../photo/fileWords';
import { practiseKey } from '../practise/practiseKinds';
import { useChooser } from '../photo/PhotoInput';
import { NONE, isPdf, useSavedPages, useUrls } from '../photo/files';
import { hold } from '../photo/inHand';
import { sheetOf } from '../photo/photoRules';
import { problemWords } from '../problemWords';
import { InnerPage } from '../ui/Frame';
import Say from '../ui/Say';
import Words from '../ui/Words';
import { directionOf } from '../ui/inSentence';
import { Button, Message, Quiet, QuietLinks, Steps, Title } from '../ui/parts';
import useOneMore from './useOneMore';
import { CANT_CHECK, isOneUpload, photoOf, sentenceAfter, stepsOf, stillHere, waitingWords } from './waiting';
import { ONE_MORE_PHOTO } from './checkRules';
import './result.css';

export default function NotReady({ activity, child }) {
  if (isRunning(activity)) return <Waiting activity={activity} child={child} />;
  if (activity.result?.unreadable) return <Unreadable activity={activity} child={child} />;
  if (activity.status === 'needs_input') return <OneMore activity={activity} child={child} />;
  return <Failed activity={activity} child={child} />;
}

/**
 * The chooser for a new photo, which then takes this page's place with "What do you want to do?". `sheet` is the homework,
 * when it's the same one (photoRules.js).
 */
function useNewPhoto(childId, sheet) {
  const navigate = useNavigate();
  return useChooser((picked) =>
    navigate(familyPath(childId, 'photo'), { replace: true, state: { photos: hold(picked), sheet } })
  );
}

/** How long ago `time` was, looked at every second. */
function useSince(time) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);
  return now - Date.parse(time);
}

function Waiting({ activity, child }) {
  const { title, tab, say, sentences } = waitingWords(activity, child.displayName);
  const showing = sentenceAfter(useSince(activity.createdAt), activity.kind);
  const retake = useNewPhoto(child.id);
  return (
    <InnerPage>
      <Title tab={tab}>{title}</Title>
      {/* one sentence of three in the same place: the longest one's space is kept, so nothing moves */}
      <p className="pa-lead rs-changing" aria-live="polite">
        {sentences.map((words, n) => (
          <span key={words} data-off={n === showing ? undefined : ''}>
            {words}
          </span>
        ))}
      </p>
      <div className="pa-card">
        <Steps steps={stepsOf(activity, child.displayName)} />
      </div>
      <Say name={child.displayName} lines={[say]} />
      <Button second to={familyPath(child.id)} data-mst="back-home">
        Back to Home
      </Button>
      {isOneUpload(activity) ? (
        <p className="rs-quiet">
          Wrong photo?{' '}
          <Quiet onClick={retake.open} data-mst="wrong-photo">
            Take a new one
          </Quiet>
        </p>
      ) : null}
      {retake.input}
    </InnerPage>
  );
}

/** The photo or file it was about, the first one; its place is kept while it loads. */
function ThePhoto({ childId, materialId }) {
  const pages = useSavedPages(childId, materialId, { first: true });
  const urls = useUrls(pages.data ?? NONE);
  const file = pages.data?.[0];
  return (
    <div className="rs-photo">
      {!file ? null : isPdf(file) ? (
        <Picture file={file} />
      ) : urls[0] ? (
        <img className="pa-photo" src={urls[0]} alt="Your photo" />
      ) : null}
    </div>
  );
}

function Failed({ activity, child }) {
  const userId = useAuth().user?.id;
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const photo = photoOf(activity);

  async function again() {
    setBusy(true);
    setProblem('');
    try {
      const made = await parentApi.again(child.id, activity.id);
      void queryClient.invalidateQueries({ queryKey: parentKeys.home(userId, child.id) });
      navigate(thingPath(child.id, made.kind, made.id), { replace: true });
    } catch (error) {
      setProblem(problemWords(error));
    }
    setBusy(false);
  }

  return (
    <InnerPage>
      <Title>That didn’t work</Title>
      {photo ? (
        <>
          <p className="pa-lead">It’s not your fault. {stillHere(activity.sourceFiles)}</p>
          <ThePhoto childId={child.id} materialId={photo} />
        </>
      ) : null}
      <Button onClick={again} busy={busy} data-mst="try-again">
        Try again
      </Button>
      <Button second to={familyPath(child.id)} data-mst="back-home">
        Back to Home
      </Button>
      {problem ? <Message>{problem}</Message> : null}
    </InnerPage>
  );
}

/**
 * Another page is needed, or a first photo of something that a parent only named ("page 24 of the book"): the AI's own
 * sentence says which. Without a photo there's a second way: to type what's on the page.
 */
function OneMore({ activity, child }) {
  const materialId = photoOf(activity);
  const add = useOneMore(child.id, activity);
  const why = activity.result?.needsPage || activity.result?.message || activity.error;
  return (
    <InnerPage>
      <Title>{materialId ? ONE_MORE_PHOTO : 'We need a photo of it'}</Title>
      {why ? (
        <p className="pa-lead" dir={directionOf(why)}>
          <Words text={why} />
        </p>
      ) : null}
      <Button icon={PhotoCameraRounded} onClick={add.open} data-mst="add-photo">
        Add a photo
      </Button>
      {materialId ? null : (
        <Button second to={familyPath(child.id, 'practise', practiseKey(activity.kind))} data-mst="type-it-instead">
          Type it instead
        </Button>
      )}
      {add.input}
    </InnerPage>
  );
}

const HOLD_STILL = 'Hold the phone still, from above, in good light. The whole page should be in the picture.';

/**
 * Nothing on it could be checked: too dark, no homework, only a page to read. The AI's sentence says which. "Add a photo"
 * is right in every case, for no page gets lost; a letter from school belongs into a talk.
 */
function Unreadable({ activity, child }) {
  const photo = photoOf(activity);
  const add = useOneMore(child.id, activity);
  const retake = useNewPhoto(child.id, sheetOf(activity));
  const askLink = useAskLink(child.id);
  const why = activity.result?.message || activity.result?.needsPage;
  return (
    <InnerPage>
      <Title>{CANT_CHECK}</Title>
      {photo ? <ThePhoto childId={child.id} materialId={photo} /> : null}
      <p dir={directionOf(why)}>
        <Words text={why || HOLD_STILL} />
      </p>
      <Button icon={PhotoCameraRounded} onClick={add.open} data-mst="add-photo">
        Add a photo
      </Button>
      {photo ? (
        <Button second onClick={retake.open} data-mst="photo-take">
          Take a new photo
        </Button>
      ) : null}
      {/* nothing was marked, so help in a talk still works with it (SOT-B B2.2, 6) */}
      <QuietLinks>
        <Quiet
          icon={ChatBubbleRounded}
          {...(photo ? askLink('We need help with this.', materialsOf(activity)) : askLink())}
          data-mst="ask-instead"
        >
          {photo ? 'Ask about it' : 'Ask a question instead'}
        </Quiet>
      </QuietLinks>
      {add.input}
      {retake.input}
    </InnerPage>
  );
}
