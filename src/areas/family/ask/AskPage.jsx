// Ask (Phase 1.71, design B4): three questions to press for a new talk, or the whole talk on one page, with the write
// field at the bottom. Home, a photo and a result come here with a question in the router's state, which is sent once.
// Area: family

import { useEffect, useRef } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import { useAuth } from '../../../hooks/useAuth';
import { familyPath } from '../familyPaths';
import { useMaking, wish } from '../making';
import { parentApi, parentKeys } from '../parentApi';
import { hold } from '../photo/inHand';
import { QUIZ_START, quizNow } from '../practise/choiceRules';
import { TEST_KEY } from '../practise/practiseKinds';
import { InnerPage } from '../ui/Frame';
import { Button, Press, Quiet, Rows, Shape, Title } from '../ui/parts';
import { useFamily } from '../useFamily';
import TalkView from './TalkView';
import WriteBar from './WriteBar';
import useFollowTalk from './useFollowTalk';
import { draftOf, stateAfter } from './draft';
import useTalk from './useTalk';
import { isolated } from '../ui/inSentence';
import { EXPLAIN_AGAIN, examples, practiseFrom, talkPhotos, testAsked } from './talkRules';
import './ask.css';

export default function AskPage() {
  const { child } = useFamily();
  const { chat_id: chatId = '' } = useParams();
  const { state } = useLocation();
  const made = useRef(''); // the talk this page made itself, so that its new address doesn't start the page again
  const draft = !chatId || chatId === made.current ? draftOf(state) : chatId;
  return <AskTalk key={`${child.id}.${draft}`} chatId={chatId} draft={draft} made={made} />;
}

// The first one names the newest topic, so the rows wait for it, unseen: nothing moves when it comes.
function Examples({ child, onPress }) {
  const userId = useAuth().user?.id;
  const home = useQuery({
    queryKey: parentKeys.home(userId, child.id),
    queryFn: ({ signal }) => parentApi.home(child.id, { signal }),
  });
  const questions = examples({ name: child.displayName, year: child.gradeLevel, topic: home.data?.topic });
  return (
    <>
      <p className="pa-small">Press one, or write your own below. You can write in any language.</p>
      <Rows style={home.isPending ? { visibility: 'hidden' } : undefined}>
        {questions.map((question) => (
          <li key={question}>
            <Press
              className="pa-row"
              style={{ gridTemplateColumns: 'minmax(0, 1fr) auto' }}
              onClick={() => onPress(question)}
              data-mst="ask-example"
            >
              <span>{question}</span>
              <ChevronRightRounded aria-hidden />
            </Press>
          </li>
        ))}
      </Rows>
    </>
  );
}

function CannotShow({ error, onRetry }) {
  const gone = error?.response?.status === 404;
  return (
    <>
      <p className="pa-lead">
        {gone ? 'We can’t find this page.' : 'We can’t show this just now. Everything is safe.'}
      </p>
      {gone ? (
        <Button second to="/family">
          Home
        </Button>
      ) : (
        <Button second onClick={onRetry}>
          Try again
        </Button>
      )}
    </>
  );
}

function AskTalk({ chatId, draft, made }) {
  const { child } = useFamily();
  const location = useLocation();
  const navigate = useNavigate();
  const making = useMaking();
  const from = location.state?.from === 'work' ? 'work' : 'home';
  const talk = useTalk(child.id, chatId, draft, (id) => {
    made.current = id;
    navigate(familyPath(child.id, 'ask', id), { replace: true, state: stateAfter(location.state) });
  });
  const { questionRef, answerRef } = useFollowTalk(talk.turns, talk.outgoing);

  // A question that came with the address is sent at once, once: it's taken out of the address first.
  const send = useRef(null);
  send.current = talk.send;
  const sent = useRef('');
  useEffect(() => {
    const { ask, materialIds } = location.state || {};
    if (!ask || sent.current === location.key) return;
    sent.current = location.key;
    navigate(location.pathname, { replace: true, state: stateAfter(location.state) });
    void send.current({ text: ask, materialIds, kind: 'arrive' });
  }, [location, navigate]);

  const talking = Boolean(chatId) || talk.turns.length > 0 || Boolean(talk.outgoing);
  const photos = talkPhotos(talk.turns);

  function ask() {
    const photo = talk.photo.attached;
    if (photo?.state === 'sending') return;
    if (photo?.state === 'failed')
      return talk.setProblem(
        photo.fix === 'again' ? 'Send it again, or remove it.' : 'Add another one, or remove this one.'
      );
    void talk.send({ text: talk.text, materialIds: photo?.ids });
  }
  function practise({ text }, topic, wants) {
    if (!topic && !photos.length) return navigate(familyPath(child.id, 'practise')); // there she says what about
    const asked = wants === 'quiz' ? quizNow(QUIZ_START, text, child) : {}; // "ten hard questions" (D61)
    void making.make(wish({ ...practiseFrom(photos, topic), ...asked }));
  }
  const next = {
    name: isolated(child.displayName),
    again: (turn) => talk.send({ text: EXPLAIN_AGAIN, detail: 'expanded', targetMessageId: turn.id, kind: 'again' }),
    practise,
    test: ({ text }, topic) =>
      navigate(familyPath(child.id, 'practise', TEST_KEY), {
        state: { text: testAsked(topic, text), materialIds: photos },
      }),
    // Files never travel in the address: the photo page finds them by this id.
    check: (files) => navigate(familyPath(child.id, 'photo'), { state: { photos: hold(files) } }),
    making: making.busy,
    problem: making.problem,
  };

  return (
    <InnerPage
      from={from}
      backTo={location.state?.back} // a talk that began at a result leads back to it (D79)
      foot={
        <WriteBar
          childId={child.id}
          text={talk.text}
          onText={(value) => {
            talk.setText(value);
            talk.setProblem('');
          }}
          onSend={ask}
          busy={Boolean(talk.busy)}
          problem={talk.problem}
          photo={talk.photo}
          getTalkId={talk.newTalkId}
        />
      }
    >
      <div className={talking ? 'pa-sr' : undefined}>
        <Title tab="Ask">{talking ? 'Your question' : 'What would you like to know?'}</Title>
      </div>
      {talk.loading ? <Shape /> : null}
      {talk.failed ? <CannotShow error={talk.error} onRetry={() => talk.reload()} /> : null}
      {!talking ? <Examples child={child} onPress={(text) => talk.send({ text, kind: 'example' })} /> : null}
      {talk.hasOlder ? <Quiet onClick={talk.loadOlder}>Show earlier messages</Quiet> : null}
      {talking ? (
        <TalkView
          childId={child.id}
          turns={talk.turns}
          outgoing={talk.outgoing}
          photo={photos.length > 0}
          next={next}
          questionRef={questionRef}
          answerRef={answerRef}
          onRetry={(turn) => talk.send({ text: turn.text, kind: 'retry' })}
          busy={talk.busy}
        />
      ) : null}
    </InnerPage>
  );
}
