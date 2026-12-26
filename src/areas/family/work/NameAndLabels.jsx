// Under a thing's name (follow-up, F3, design K23): the labels that the parent gave it, the small button "Name and labels",
// and its window. The rules are in ownWords.js.
// Area: family

import { useState } from 'react';
import CheckRounded from '@mui/icons-material/CheckRounded';
import EditRounded from '@mui/icons-material/EditRounded';
import { Window } from '../ui/Ask';
import { Field } from '../ui/fields';
import { Button, Message, Quiet } from '../ui/parts';
import useSending from '../ui/useSending';
import Labels from './Labels';
import { added, LONGEST, MOST, opened, pressed, toSave } from './ownWords';

/** Gets what useOwnWords() gives. While nobody knows whether there may be labels, only the button's place is there. */
export default function NameAndLabels({ labels, ...own }) {
  const [open, setOpen] = useState(false);
  return (
    <Labels labels={labels ?? []}>
      <button
        type="button"
        style={labels ? undefined : { visibility: 'hidden' }}
        onClick={() => setOpen(true)}
        data-mst="name-and-labels"
      >
        <EditRounded aria-hidden />
        Name and labels
      </button>
      {open ? <WordsWindow labels={labels} {...own} onClose={() => setOpen(false)} /> : null}
    </Labels>
  );
}

function WordsWindow({ ours, save, onClose, ...own }) {
  const [page, setPage] = useState(() => opened(own, ours));
  const words = toSave(page, ours);
  const tooMany = words.labels.length > MOST ? `You can choose ${MOST} labels at most. Take one off first.` : '';
  const { busy, problem, send } = useSending(async () => {
    if (tooMany) return;
    await save(words);
    onClose();
  });
  const add = () => setPage(added);
  const onEnter = (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    add();
  };
  return (
    <Window open title="Name and labels" onClose={busy ? undefined : onClose}>
      <form className="pa-form" noValidate onSubmit={send}>
        <Field
          label="Name"
          name="own-name"
          autoComplete="off"
          maxLength={LONGEST.name}
          value={page.name}
          onChange={({ target }) => setPage((now) => ({ ...now, name: target.value }))}
        />
        <div className="pa-field" role="group" aria-labelledby="pa-labels-title">
          <span className="pa-label" id="pa-labels-title">
            Labels
          </span>
          <div className="pa-toggles">
            {page.all.map((label) => (
              <button
                key={label}
                type="button"
                aria-pressed={page.on.includes(label)}
                onClick={() => setPage((now) => pressed(now, label))}
                data-mst="label"
              >
                <CheckRounded aria-hidden />
                <bdi>{label}</bdi>
              </button>
            ))}
          </div>
          <div className="pa-addone">
            <input
              name="own-label"
              aria-label="A new label"
              placeholder="A new label"
              autoComplete="off"
              dir="auto"
              maxLength={LONGEST.label}
              value={page.typed}
              onChange={({ target }) => setPage((now) => ({ ...now, typed: target.value }))}
              onKeyDown={onEnter}
            />
            <Quiet onClick={add} data-mst="add-label">
              Add
            </Quiet>
          </div>
        </div>
        <p className="pa-small">These words aren’t printed or shared.</p>
        {tooMany || problem ? <Message>{tooMany || problem}</Message> : null}
        <Button type="submit" busy={busy} data-mst="save-words">
          Save
        </Button>
        <Button second onClick={onClose}>
          Cancel
        </Button>
      </form>
    </Window>
  );
}
