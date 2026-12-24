// A story (Phase 1.71, design B8): every part to read together, and one button, a quiz about it.
// Area: family

import { directionOf } from '../ui/inSentence';
import Words from '../ui/Words';
import Made, { Nothing, QuizButton } from './Made';
import { storyOf } from './thingRules';

export default function StoryPage({ activity, child }) {
  const parts = storyOf(activity.result);
  return (
    <Made activity={activity} child={child} main={<QuizButton activity={activity} />} childReads>
      {parts.length ? (
        <>
          <p className="pa-lead">Read it together.</p>
          <article className="pa-card pa-story">
            {parts.map((part, n) => (
              <p key={n} dir={directionOf(part)}>
                <Words text={part} />
              </p>
            ))}
          </article>
        </>
      ) : (
        <Nothing activity={activity} />
      )}
    </Made>
  );
}
