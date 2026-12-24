// The card on top of a child's work (Phase 1.71, design B9): what the last checks say the child can do and should
// practise more, with a button that makes a short quiz about the first of those.
// Area: family

import { useMaking, wish } from '../making';
import { directionOf, inSentence, isolated } from '../ui/inSentence';
import { Button, Mark, Message, Quiet, QuietLinks } from '../ui/parts';

/** `can` and `more` as the server sends them: at most three each, and one without a name is left out. */
export default function CanCard({ name, can: did = [], more: hard = [] }) {
  const making = useMaking();
  const [can, more] = [did, hard].map((list) => list.filter((one) => one.title));
  const practise = (one) =>
    making.make(
      wish({
        kind: 'quiz',
        materialIds: one.materialIds,
        chapters: one.chapters,
        topic: one.title,
        focus: one.title,
        from: one.activityId,
      })
    );
  const words = (one) => `Practise ${inSentence(one.title)}`;
  if (!can.length && !more.length) return null;
  return (
    <section className="pa-card pa-can">
      {can.length ? (
        <div>
          <Mark kind="can" name={isolated(name)} />
          {can.map((one) => (
            <p key={one.title} dir={directionOf(one.title)}>
              {one.title}
            </p>
          ))}
        </div>
      ) : null}
      {more.length ? (
        <div>
          <Mark kind="more" />
          {more.map((one) => (
            <p key={one.title} dir={directionOf(one.title)}>
              {one.title}
            </p>
          ))}
        </div>
      ) : null}
      {more.length ? (
        <Button second busy={making.busy} onClick={() => practise(more[0])} data-mst="work-practise">
          {words(more[0])}
        </Button>
      ) : null}
      {making.problem ? <Message>{making.problem}</Message> : null}
      {more.length > 1 ? (
        <QuietLinks>
          {more.slice(1).map((one) => (
            <Quiet key={one.title} busy={making.busy} onClick={() => practise(one)} data-mst="work-practise-other">
              {words(one)}
            </Quiet>
          ))}
        </QuietLinks>
      ) : null}
    </section>
  );
}
