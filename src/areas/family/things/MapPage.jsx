// A mind map (Phase 1.71, design B8): the big idea, then each part with its smaller ideas, all in sight and read from
// top to bottom. One button, a quiz about it.
// Area: family

import { directionOf } from '../ui/inSentence';
import Words from '../ui/Words';
import Made, { Nothing, QuizButton } from './Made';
import { ideasOf } from './thingRules';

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
  return (
    <Made activity={activity} child={child} main={<QuizButton activity={activity} />} childReads>
      {big ? (
        <p className="pa-big-idea" dir={directionOf(big)}>
          <Words text={big} />
        </p>
      ) : null}
      {branches.length ? (
        branches.map((branch, n) => (
          <section key={n} className="pa-card pa-branch">
            <h2 className="pa-h2" dir={directionOf(branch.label)}>
              <Words text={branch.label} />
            </h2>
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
