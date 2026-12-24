// The homework's result (Phase 1.71, design B6, C7): the head that every result has, what the child can do and should
// practise, what to say, one main button, every question and the photo. What shows when is in checkRules.js.
// Area: family

import { useLocation } from 'react-router-dom';
import PhotoCameraRounded from '@mui/icons-material/PhotoCameraRounded';
import { useAuth } from '../../../hooks/useAuth';
import { sessionGeneration } from '../../../services/queryCache';
import useAskLink from '../ask/useAskLink';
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
import { Button, Message, Quiet } from '../ui/parts';
import { useFamily } from '../useFamily';
import Head from './Head';
import Questions from './Questions';
import { checkView } from './checkRules';
import { Cards, SayLines } from './pieces';
import { takeNewer } from './takeNewer';
import useOneMore from './useOneMore';
import useWord from './useWord';
import { askWhose } from './whose';
import './result.css';

/** The one main button and the second one, by what the page found. */
function Actions({ view, activity, child, materialIds }) {
  const making = useMaking();
  const askLink = useAskLink(child.id);
  const make = (focus, level) =>
    making.make(wish({ kind: 'quiz', materialIds, topic: activity.title, focus, level, from: activity.id }));
  const buttons = {
    practise: [
      `Practise this with ${child.displayName}`,
      { onClick: () => make(view.practise.focus, view.practise.level) },
    ],
    harder: ['Try something a bit harder', { onClick: () => make(view.harder, 'Challenge') }],
    help: [`Help us with ${view.help}`, askLink(`We need help with ${view.help}.`, materialIds)],
    // The question goes along: Ask keeps the photo only together with one.
    ask: materialIds.length
      ? ['Ask about it', askLink('We need help with this.', materialIds)]
      : ['Ask a question', askLink()],
    enough: ['That’s enough for today', { to: familyPath(child.id) }],
  };
  return (
    <>
      {view.actions.map((key, n) => {
        const [words, press] = buttons[key];
        return (
          <Button
            key={key}
            second={n > 0 || view.needsPage !== ''}
            busy={making.busy && press.onClick !== undefined}
            data-mst={`result-${key}`}
            {...press}
          >
            {words}
          </Button>
        );
      })}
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
  const materialIds = materialsOf(activity);
  const [materialId = ''] = materialIds;
  const whose = askWhose(activity, child, useFamily().children);
  const location = useLocation();
  const share = useShare();
  const sheet = sheetOfHomework(activity, child);
  const add = useOneMore(child.id, materialId);
  const look = materialId ? (
    <Quiet to={familyPath(child.id, 'photos', materialId)} state={{ from: location.pathname }} data-mst="look-photo">
      Look at your {fileWord(activity.sourceFiles ?? [])}
    </Quiet>
  ) : null;
  if (sheet && share.isOpen) return <ResultPaperPage sheet={sheet} child={child} backTo={share.backTo} />;
  return (
    <InnerPage from={location.state?.from === 'work' ? 'work' : 'home'} end={sheet ? share.button : null}>
      <Head
        percent={view.percent}
        title={view.title}
        tab="The homework’s result"
        lines={[view.number]}
        about={{ kind: 'homework', title: activity.title, at: activity.createdAt }}
      />
      {view.lead.length ? <p className="pa-lead">{view.lead.join(' ')}</p> : null}
      {whose ? (
        <div className="rs-needs">
          <p>{whose}</p>
          {look}
        </div>
      ) : null}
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
      <Actions view={view} activity={activity} child={child} materialIds={materialIds} />
      {view.rows.length ? (
        <Questions {...{ child, materialIds, wordOf }} rows={view.rows} writing={view.writing} onWord={say} />
      ) : null}
      {look ? <div className="pa-links">{look}</div> : null}
      <p className="pa-small rs-foot">A computer (AI) checked this, not a teacher. It can make mistakes.</p>
    </InnerPage>
  );
}
