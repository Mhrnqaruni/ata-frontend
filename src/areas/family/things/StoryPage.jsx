// A story (Phase 1.71, design B8): every part to read together, the chat beside it, and one button, a quiz about it.
// Area: family

import useAskAbout from '../chat/useAskAbout';
import { directionOf } from '../ui/inSentence';
import Words from '../ui/Words';
import Made, { AskThing, Nothing, QuizButton, TopLine } from './Made';
import { aboutOf, storyOf } from './thingRules';

export default function StoryPage({ activity, child }) {
  const parts = storyOf(activity.result);
  const kind = 'story';
  const { askAbout, chat } = useAskAbout({ child, kind, title: aboutOf(activity), activity, isShut: !parts.length });
  return (
    <Made {...{ activity, child, chat }} main={<QuizButton activity={activity} />} childReads>
      {parts.length ? (
        <>
          <TopLine>
            <p className="pa-lead">Read it together.</p>
            <AskThing kind={kind} ask={askAbout()} />
          </TopLine>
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
