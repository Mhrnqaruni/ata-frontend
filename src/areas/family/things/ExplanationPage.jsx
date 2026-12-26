// An explanation saved from before (Phase 1.71, design B8, B13): a page to read, with its day,
// the chat beside it and one button, a quiz about it.
// Area: family

import useAskAbout from '../chat/useAskAbout';
import FamilyMarkdown from '../FamilyMarkdown';
import { dateWords } from '../work/workWords';
import Made, { AskThing, Nothing, QuizButton, TopLine } from './Made';
import { aboutOf } from './thingRules';

export default function ExplanationPage({ activity, child }) {
  const text = (activity.result?.explanation ?? '').trim();
  const day = dateWords(activity.finishedAt || activity.createdAt);
  const kind = 'explanation';
  const { askAbout, chat } = useAskAbout({ child, kind, title: aboutOf(activity), activity, isShut: !text });
  const dayLine = day ? <p className="pa-small">{day}</p> : null;
  return (
    <Made {...{ activity, child, chat }} main={text ? <QuizButton activity={activity} /> : null}>
      {text ? (
        <>
          <TopLine>
            {dayLine}
            <AskThing kind={kind} ask={askAbout()} />
          </TopLine>
          <div className="pa-answer pa-read">
            <FamilyMarkdown text={text} />
          </div>
        </>
      ) : (
        <>
          {dayLine}
          <Nothing activity={activity} />
        </>
      )}
    </Made>
  );
}
