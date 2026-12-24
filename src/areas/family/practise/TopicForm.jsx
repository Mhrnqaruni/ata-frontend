// The card that makes something from a few words, photos or files (Phase 1.71, design B7, C8): a quiz, cards, a story or a
// mind map, with one button. It says what's missing only after the button was pressed.
// Area: family

import { useRef } from 'react';
import { onTheWay, SENDING } from '../photo/addRules';
import { Button, Message } from '../ui/parts';
import useProblems from '../ui/useProblems';
import About from './About';
import { cardProblems } from './choiceRules';
import './practise.css';

/**
 * `card` is the page's useCard(); `onMake()` makes it, `busy` and `problem` belong to that press, `gone` is useMakingAt()'s.
 * `first`: the button is the page's blue one. What the parent can choose stands between the words and the button
 * (`children`), `under` below it.
 */
export default function TopicForm({
  child,
  card,
  button,
  first = false,
  busy,
  problem,
  gone,
  onMake,
  children,
  under,
}) {
  const { wrong, refs, stop, clear } = useProblems(['pages', 'topic']);
  const form = useRef(null);
  const sending = onTheWay(card.rows);
  function submit(event) {
    event.preventDefault();
    if (busy || sending) return;
    if (!stop(cardProblems(card))) return onMake();
    // The words for the mistake come into sight, in the middle: the bar on top would cover them.
    requestAnimationFrame(() => form.current?.querySelector('.pa-wrong')?.scrollIntoView({ block: 'center' }));
  }
  return (
    <form ref={form} className="pa-card pa-topic" onSubmit={submit} noValidate>
      <About
        child={child}
        card={card}
        wrong={wrong}
        refs={refs}
        clear={clear}
        gone={gone}
        onEnter={submit}
        enterKeyHint="go"
      />
      {children}
      {problem ? <Message>{problem}</Message> : null}
      <Button
        type="submit"
        soft={!first}
        busy={busy || sending}
        busyWords={sending ? SENDING : undefined}
        data-mst="make-from-words"
      >
        {button}
      </Button>
      {under}
    </form>
  );
}
