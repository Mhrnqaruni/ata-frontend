// The small buttons under an answer in the chat beside a result (follow-up 2, K14; D98): the same question another way, more
// like it, the next one; a quiz; or the parent's own word on a mark of ours that was wrong, which is the page's own press.
// Area: family

import CheckRounded from '@mui/icons-material/CheckRounded';
import PersonOutlineRounded from '@mui/icons-material/PersonOutlineRounded';
import { ANOTHER_WAY } from '../ask/talkRules';
import useMakeIt from '../ask/useMakeIt';
import { materialsOf } from '../photo/fileWords';
import { TEST } from '../test/testName';
import { Message, Quiet } from '../ui/parts';
import { COUNT_IT, buttonsOf, isOnPage, moreLike } from './nextRules';

/**
 * `message` is the answer's (line.js) with the question that it's about as `asked` (askedIn), and `activity` what the talk is
 * about. `own` is what YourWord gets for that question, or null; `next` the question to go on with, { number, onPress }, or
 * null; `others` are questions about all of it that she could press, too, with `onOther(text)`; `onAsk(text)` asks about the same one.
 * `canCount`: the page has the button "Count it as right". `hasCard`: her own message shows the question; without it the button
 * says whose mark it changes.
 */
export default function After({
  child,
  activity,
  message,
  isNewest,
  own,
  next,
  others,
  onAsk,
  onOther,
  canCount,
  hasCard,
}) {
  const { text, asked, parts } = message;
  const making = useMakeIt({
    child,
    topic: parts.practise ?? '',
    photos: materialsOf(activity),
    typed: asked ? '' : text,
    from: activity.id,
  });
  const names = buttonsOf(message, own, isNewest);
  const has = (name) => names.includes(name);
  const isCounted = has('back');
  if (canCount && isOnPage(message))
    return <p className="pa-small">“{COUNT_IT}” stands at the question on the page.</p>;
  const starts = parts.serious || (names.length && !asked) ? [] : others;
  if (!names.length && !starts.length) return null;
  return (
    <>
      {isCounted ? (
        <p className="pa-counted">
          <PersonOutlineRounded aria-hidden />
          {own.said}
        </p>
      ) : null}
      {making.problem || own?.problem ? <Message>{making.problem || own.problem}</Message> : null}
      <div className="pa-after">
        {!hasCard && (has('count') || isCounted) ? <span className="pa-small">Question {asked.number}</span> : null}
        {has('count') || isCounted ? (
          // One button in one place, so that the focus stays on it.
          <Quiet
            icon={isCounted ? undefined : CheckRounded}
            plain={isCounted}
            busy={own.busy}
            onClick={own.onPress}
            data-mst={isCounted ? 'chat-take-back' : 'chat-count'}
          >
            {own.sending ? 'One moment…' : isCounted ? 'Take it back' : COUNT_IT}
          </Quiet>
        ) : null}
        {has('another') ? (
          <Quiet onClick={() => onAsk(ANOTHER_WAY)} data-mst="chat-another-way">
            Explain it to me another way
          </Quiet>
        ) : null}
        {has('more') ? (
          <Quiet onClick={() => onAsk(moreLike(asked.number))} data-mst="chat-more-like">
            More like question {asked.number}
          </Quiet>
        ) : null}
        {has('quiz') ? (
          <Quiet busy={making.busy} onClick={making.makeQuiz} data-mst="chat-quiz">
            Make a quiz about this
          </Quiet>
        ) : null}
        {has('test') ? (
          <Quiet onClick={making.makeTest} data-mst="chat-test">
            Make a {TEST.word} about this
          </Quiet>
        ) : null}
        {has('next') && next ? (
          <Quiet onClick={next.onPress} data-mst="chat-next">
            {next.number ? `Next: question ${next.number}` : 'Next one'}
          </Quiet>
        ) : null}
        {starts.map((words) => (
          <Quiet key={words} onClick={() => onOther(words)} data-mst="chat-start">
            {words}
          </Quiet>
        ))}
      </div>
    </>
  );
}
