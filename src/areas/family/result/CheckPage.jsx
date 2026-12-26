// The homework's result (Phase 1.71, design B6, C7): the head that every result has, what the child can do and should
// practise, what to say, one main button, the chat, and every question. What shows when is in checkRules.js.
// Area: family

import { useLocation } from 'react-router-dom';
import PhotoCameraRounded from '@mui/icons-material/PhotoCameraRounded';
import { useAuth } from '../../../hooks/useAuth';
import { sessionGeneration } from '../../../services/queryCache';
import useAskAbout from '../chat/useAskAbout';
import { familyApi, familyKeys } from '../familyApi';
import { familyPath } from '../familyPaths';
import { useMaking, wish } from '../making';
import { fileWord, materialsOf } from '../photo/fileWords';
import ResultPaperPage from '../paper/ResultPaper';
import { sheetOfHomework } from '../paper/resultSheet';
import useShare from '../paper/useShare';
import { InnerPage } from '../ui/Frame';
import { directionOf } from '../ui/inSentence';
import Words from '../ui/Words';
import { Button, Message, Quiet, QuietLinks } from '../ui/parts';
import { useFamily } from '../useFamily';
import NameAndLabels from '../work/NameAndLabels';
import useOwnWords from '../work/useOwnWords';
import Head from './Head';
import Questions from './Questions';
import { checkView } from './checkRules';
import { AskAll, Cards, SayLines, Tools } from './pieces';
import { nameOf } from './segments';
import { takeNewer } from './takeNewer';
import useOneMore from './useOneMore';
import useWord from './useWord';
import { askWhose } from './whose';
import './result.css';

/** The main button, by what the page found, and under it the chat. Beside "Add a photo", the page's blue one, both are white. */
function Next({ view, activity, child, materialIds, askAbout }) {
  const making = useMaking();
  const { next, help, practise, harder, needsPage } = view;
  const make = (words, focus, level) => (
    <Button
      second={needsPage !== ''}
      busy={making.busy}
      onClick={() =>
        making.make(wish({ kind: 'quiz', materialIds, topic: activity.title, focus, level, from: activity.id }))
      }
      data-mst={`result-${next}`}
    >
      {words}
    </Button>
  );
  return (
    <>
      {next === 'practise' ? make(`Practise this with ${child.displayName}`, practise.focus, practise.level) : null}
      {next === 'harder' ? make('Try something a bit harder', harder, 'Challenge') : null}
      {next === 'help' ? (
        <Button onClick={askAbout(help.place).onClick} data-mst="result-help">
          Help us with {nameOf(help)}
        </Button>
      ) : null}
      <AskAll kind="homework" alone={!next && !needsPage} ask={askAbout()} />
      {making.problem ? <Message>{making.problem}</Message> : null}
    </>
  );
}

export default function CheckPage({ activity, child }) {
  const view = checkView(activity, child.displayName);
  const userId = useAuth().user?.id;
  const key = familyKeys.activity(sessionGeneration(), userId, child.id, activity.id);
  const { say, wordOf } = useWord(
    (place, right) => familyApi.countAnswer(child.id, activity.id, place, right),
    (state) => takeNewer(key, state, { userId, childId: child.id }),
    activity.result
  );
  // The parent's word on a question, for its card and for an answer about it in the chat; null where there's nothing to say.
  function ownOf(place) {
    const { state, byParent } = view.rows[place];
    if (view.writing || (state === 'right' && !byParent)) return null;
    return {
      said: byParent ? 'You counted this as right.' : '',
      onPress: () => say(place, !byParent, document.getElementById(`question-${place}`)),
      ...wordOf(place),
    };
  }
  const materialIds = materialsOf(activity);
  const [materialId = ''] = materialIds;
  const whose = askWhose(activity, child, useFamily().children);
  const location = useLocation();
  const share = useShare();
  const sheet = sheetOfHomework(activity, child);
  const add = useOneMore(child.id, activity);
  const own = useOwnWords(activity);
  const { askAbout, onAway, chat } = useAskAbout({
    child,
    kind: 'homework',
    title: activity.title,
    activity,
    rows: view.rows,
    writing: view.writing,
    ownOf,
  });
  if (sheet && share.isOpen) return <ResultPaperPage sheet={sheet} child={child} backTo={share.backTo} />;
  return (
    <InnerPage from={location.state?.from === 'work' ? 'work' : 'home'} foot={chat}>
      <Head
        percent={view.percent}
        title={view.title}
        tab="The homework’s result"
        lines={[view.number]}
        about={{ kind: 'homework', title: activity.title, ownName: own.name, at: activity.createdAt }}
      >
        <NameAndLabels {...own} />
      </Head>
      {view.lead.length ? <p className="pa-lead">{view.lead.join(' ')}</p> : null}
      {whose ? <p>{whose}</p> : null}
      <Tools
        childId={child.id}
        photo={materialId}
        word={fileWord(activity.sourceFiles ?? [])}
        share={sheet ? share.button : null}
      />
      {view.needsPage ? (
        <>
          <p dir={directionOf(view.needsPage)}>
            <Words text={view.needsPage} />
          </p>
          <Button icon={PhotoCameraRounded} onClick={add.open} data-mst="add-photo">
            Add a photo
          </Button>
          {add.input}
        </>
      ) : null}
      <Cards cards={view.cards} name={child.displayName} writing={view.writing} />
      <SayLines lines={view.say} name={child.displayName} />
      {view.comment ? (
        <section className="pa-card">
          <h2 className="pa-h2">What we saw</h2>
          <p dir={directionOf(view.comment)}>
            <Words text={view.comment} />
          </p>
        </section>
      ) : null}
      <Next {...{ view, activity, child, materialIds, askAbout }} />
      {view.rows.length ? (
        <Questions {...{ askAbout, onAway, ownOf }} name={child.displayName} rows={view.rows} writing={view.writing} />
      ) : null}
      <QuietLinks>
        <Quiet to={familyPath(child.id)} data-mst="result-enough">
          That’s enough for today
        </Quiet>
      </QuietLinks>
      <p className="pa-small rs-foot">A computer (AI) checked this, not a teacher. It can make mistakes.</p>
    </InnerPage>
  );
}
