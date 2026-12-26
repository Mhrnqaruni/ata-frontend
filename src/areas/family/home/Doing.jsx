// "How Ben is doing" on Home (Phase 1.71, design B9, K17): what the last checks say the child can do and should practise
// more. "Practise" beside a topic makes a short quiz about it.
// Area: family

import { useMaking, wish } from '../making';
import { directionOf, inSentence, isolated } from '../ui/inSentence';
import { Mark, Message, Quiet } from '../ui/parts';

const Topic = ({ title }) => <p dir={directionOf(title)}>{title}</p>;

/** `can` and `more` as doingOf() gives them, at most three topics each. */
export default function Doing({ name, can, more }) {
  const making = useMaking();
  if (!can.length && !more.length) return null;
  const practise = ({ title, materialIds, chapters, activityId }) =>
    making.make(wish({ kind: 'quiz', materialIds, chapters, topic: title, focus: title, from: activityId }));
  return (
    <>
      <h2 className="pa-h2 pa-gap">How {isolated(name)} is doing</h2>
      <section className="pa-card pa-doing">
        {can.length ? (
          <div>
            <Mark kind="can" name={isolated(name)} />
            {can.map(({ title }) => (
              <Topic key={title} title={title} />
            ))}
          </div>
        ) : null}
        {more.length ? (
          <div>
            <Mark kind="more" />
            {more.map((one) => (
              <div key={one.title} className="pa-doing-more">
                <Topic title={one.title} />
                <Quiet
                  busy={making.busy}
                  aria-label={`Practise ${inSentence(one.title)}`}
                  onClick={() => practise(one)}
                  data-mst="home-practise-this"
                >
                  Practise
                </Quiet>
              </div>
            ))}
          </div>
        ) : null}
        {making.problem ? <Message>{making.problem}</Message> : null}
      </section>
    </>
  );
}
