// A mind map (Phase 1.71, design B8): the big idea, then each part with its smaller ideas, all in sight and read from
// top to bottom. The chat beside it, about all of it or about one part, and one button, a quiz about it.
// Area: family

import { AskPicture } from '../chat/AskButton';
import useAskAbout from '../chat/useAskAbout';
import { directionOf } from '../ui/inSentence';
import Words from '../ui/Words';
import Made, { AskThing, Nothing, QuizButton, TopLine } from './Made';
import { aboutOf, ideasOf } from './thingRules';

const Ideas = ({ list }) =>
  list.length ? (
    <ul className="pa-ideas">
      {list.map((idea, n) => (
        <li key={n} dir={directionOf(`${idea.label} ${idea.why}`)}>
          <Words text={idea.label} />
          {idea.why ? (
            <span className="pa-small">
              <Words text={idea.why} />
            </span>
          ) : null}
          <Ideas list={idea.ideas} />
        </li>
      ))}
    </ul>
  ) : null;

export default function MapPage({ activity, child }) {
  const big = (activity.result?.explanation ?? '').trim();
  const branches = ideasOf(activity.result?.mindmap);
  const isThere = Boolean(big || branches.length);
  const kind = 'mind map';
  const { askAbout, chat } = useAskAbout({
    child,
    kind,
    title: aboutOf(activity),
    activity,
    rows: branches.map(({ label }, n) => ({ number: n + 1, state: '', question: label })),
    isShut: !isThere,
  });
  return (
    <Made {...{ activity, child, chat }} main={<QuizButton activity={activity} />} childReads>
      {isThere ? (
        <TopLine>
          <p className="pa-lead">Read it together.</p>
          <AskThing kind={kind} ask={askAbout()} />
        </TopLine>
      ) : null}
      {big ? (
        <p className="pa-big-idea" dir={directionOf(big)}>
          <Words text={big} />
        </p>
      ) : null}
      {branches.length ? (
        branches.map((branch, n) => (
          <section key={n} className="pa-card pa-branch" data-now={askAbout(n).isNow ? '' : undefined}>
            <div className="pa-branch-top">
              <h2 className="pa-h2" dir={directionOf(branch.label)}>
                <Words text={branch.label} />
              </h2>
              {branch.label ? <AskPicture words="Ask about this part" ask={askAbout(n)} /> : null}
            </div>
            {branch.why ? (
              <p dir={directionOf(branch.why)}>
                <Words text={branch.why} />
              </p>
            ) : null}
            <Ideas list={branch.ideas} />
          </section>
        ))
      ) : big ? null : (
        <Nothing activity={activity} />
      )}
    </Made>
  );
}
