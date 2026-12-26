// Ask (Phase 1.71, design B4): three questions to press for a new talk, or the whole talk on one page, with the write
// field at the bottom. Home, a photo and a result come here with a question in the router's state, which is sent once.
// Area: family

import { useEffect, useRef } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import { useAuth } from '../../../hooks/useAuth';
import { familyPath } from '../familyPaths';
import { parentApi, parentKeys } from '../parentApi';
import { InnerPage } from '../ui/Frame';
import { Message, Press, Quiet, Rows, Shape, Title } from '../ui/parts';
import { useFamily } from '../useFamily';
import NameAndLabels from '../work/NameAndLabels';
import useOwnWords from '../work/useOwnWords';
import CannotShow from './CannotShow';
import HomeAfter from './HomeAfter';
import Turn from './Turn';
import WriteBar from './WriteBar';
import { draftOf, stateAfter } from './draft';
import { examples } from './talkRules';
import useField from './useField';
import useFollowTalk from './useFollowTalk';
import useTakeOut from './useTakeOut';
import useTalk from './useTalk';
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

function AskTalk({ chatId, draft, made }) {
  const { child } = useFamily();
  const location = useLocation();
  const navigate = useNavigate();
  const from = location.state?.from === 'work' ? 'work' : 'home';
  const talk = useTalk({
    childId: child.id,
    chatId,
    draft,
    onMade(id) {
      made.current = id;
      navigate(familyPath(child.id, 'ask', id), { replace: true, state: stateAfter(location.state) });
    },
  });
  const field = useField(child.id, talk);
  const { outOf, question } = useTakeOut(talk, {
    name: child.displayName,
    // The talk isn't there any more: back to where she came from, as the arrow does.
    onGone() {
      const { back, listBelow } = location.state ?? {};
      if (listBelow) navigate(-Number(listBelow));
      else navigate(back ?? familyPath(child.id, ...(from === 'work' ? ['work'] : [])), { replace: true });
    },
  });
  const { messages } = talk;
  const { questionRef, answerRef } = useFollowTalk(messages);
  const own = useOwnWords(talk.talk);

  // A question that came with the address is sent at once, once: it's taken out of the address first.
  const ask = useRef(null);
  ask.current = talk.ask;
  const asked = useRef('');
  useEffect(() => {
    const { ask: text, materialIds } = location.state || {};
    if (!text || asked.current === location.key) return;
    asked.current = location.key;
    navigate(location.pathname, { replace: true, state: stateAfter(location.state) });
    ask.current({ text, materialIds });
  }, [location, navigate]);

  const talking = Boolean(chatId) || messages.length > 0;
  const photos = messages.flatMap((message) => message.photos);

  return (
    <InnerPage
      from={from}
      backTo={location.state?.back} // a talk that began at a result leads back to it (D79)
      foot={<WriteBar {...field} />}
    >
      <div className={talking && !own.name ? 'pa-sr' : undefined}>
        <Title tab="Ask">{own.name || (talking ? 'Your question' : 'What would you like to know?')}</Title>
      </div>
      {talking ? <NameAndLabels {...own} /> : null}
      {talk.isLoading ? <Shape /> : null}
      {talk.isFailed ? <CannotShow error={talk.error} onRetry={() => talk.reload()} /> : null}
      {!talking ? <Examples child={child} onPress={(text) => talk.ask({ text })} /> : null}
      {talk.hasOlder ? <Quiet onClick={talk.loadOlder}>Show earlier messages</Quiet> : null}
      {talk.olderProblem ? <Message>{talk.olderProblem}</Message> : null}
      {messages.map((message, n) => {
        const isNewest = n === messages.length - 1;
        return (
          <Turn
            key={message.id}
            childId={child.id}
            name={child.displayName}
            message={message}
            isNewest={isNewest}
            onRetry={talk.retry}
            onOut={outOf(message)}
            turnRef={isNewest ? questionRef : undefined}
            replyRef={isNewest ? answerRef : undefined}
          >
            {isNewest && message.parts ? (
              <HomeAfter child={child} text={message.text} parts={message.parts} photos={photos} />
            ) : null}
          </Turn>
        );
      })}
      {question}
    </InnerPage>
  );
}
