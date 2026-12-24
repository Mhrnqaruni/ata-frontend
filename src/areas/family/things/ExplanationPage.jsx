// An explanation saved from before (Phase 1.71, design B8, B13): a page to read, with its day
// and one button, a quiz about it.
// Area: family

import FamilyMarkdown from '../FamilyMarkdown';
import { dateWords } from '../work/workWords';
import Made, { Nothing, QuizButton } from './Made';

export default function ExplanationPage({ activity, child }) {
  const text = (activity.result?.explanation ?? '').trim();
  const day = dateWords(activity.finishedAt || activity.createdAt);
  return (
    <Made activity={activity} child={child} main={text ? <QuizButton activity={activity} /> : null}>
      {day ? <p className="pa-small">{day}</p> : null}
      {text ? (
        <div className="pa-answer pa-read">
          <FamilyMarkdown text={text} />
        </div>
      ) : (
        <Nothing activity={activity} />
      )}
    </Made>
  );
}
