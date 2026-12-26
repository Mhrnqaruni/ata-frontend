// "What's hard for Kai?" (follow-up, design C11): five ticks, each with what it changes, and "Anything else?". Only these
// are saved here, and nothing of them stands anywhere else. "Who can help" lies over the page, which keeps what's typed.
// Area: family

import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { saveChildPart } from '../child/childRules';
import { childSettingsPath } from '../familyPaths';
import { theirs } from '../familyWords';
import { useFamily } from '../useFamily';
import { useOpenDialog } from '../useDialogParam';
import { FieldFrame } from '../ui/fields';
import { InnerPage } from '../ui/Frame';
import { isolated } from '../ui/inSentence';
import { Button, Message, Quiet, QuietLinks, Title } from '../ui/parts';
import { HARD, NOTE_ROOM, hardChanged, hardPart } from './hardRules';
import SaveFirst from './SaveFirst';
import useSaveFirst, { justSaved } from './useSaveFirst';
import WhoCanHelp, { useHelpNumbers } from './WhoCanHelp';
import './settings.css';

export default function HardPage() {
  const { child } = useFamily();
  return child ? <HardForm key={child.id} child={child} /> : null;
}

function HardForm({ child }) {
  const { user } = useAuth();
  const [opened] = useState(() => ({ helps: child.helps ?? [], note: child.notes ?? '' }));
  const [page, setPage] = useState(opened);
  const [params] = useSearchParams();
  const helping = params.get('dialog') === 'help';
  const show = useOpenDialog();
  const numbers = useHelpNumbers();
  const leaving = useSaveFirst({
    changed: hardChanged(opened, page),
    up: childSettingsPath(child.id),
    paused: helping,
    async save({ back }) {
      await saveChildPart(child.id, hardPart(opened, page), user.id);
      if (back) justSaved(child.id);
    },
  });
  const tick = (value) =>
    setPage(({ helps, note }) => ({
      helps: helps.includes(value) ? helps.filter((one) => one !== value) : [...helps, value],
      note,
    }));
  const write = (event) => setPage(({ helps }) => ({ helps, note: event.target.value }));

  return (
    <>
      {helping ? (
        <WhoCanHelp child={child} numbers={numbers} />
      ) : (
        <HardView
          child={child}
          page={page}
          room={Math.max(NOTE_ROOM, opened.note.length)}
          onTick={tick}
          onWrite={write}
          onHelp={() => show('help', { listBelow: 1 })}
          leaving={leaving}
        />
      )}
      <SaveFirst leaving={leaving} />
    </>
  );
}

function HardView({ child, page, room, onTick, onWrite, onHelp, leaving }) {
  const name = isolated(child.displayName);
  const foot = (
    <footer className="pa-foot pa-save">
      {leaving.problem && !leaving.asking ? <Message>{leaving.problem}</Message> : null}
      <Button busy={leaving.busy} onClick={leaving.saveAndLeave} data-mst="save-hard">
        Save
      </Button>
    </footer>
  );
  return (
    <InnerPage from="settings" backTo={childSettingsPath(child.id)} backWords={child.displayName} foot={foot}>
      <Title tab="What’s hard">What’s hard for {name}?</Title>
      <div className="pa-lead-2">
        <p className="pa-lead">Tick what fits. We change the questions for {name}.</p>
        <p className="pa-small">{theirs(name)} quizzes and tests never show what you tick.</p>
      </div>
      <section className="pa-card pa-chapters">
        {HARD.map(({ value, words, small }) => (
          <label key={value} className="pa-tick">
            <input
              type="checkbox"
              checked={page.helps.includes(value)}
              onChange={() => onTick(value)}
              data-mst="hard-tick"
            />
            <span>
              <b>{words}</b>
              <span className="pa-small">{small}</span>
            </span>
          </label>
        ))}
      </section>
      <FieldFrame
        label="Anything else?"
        hint="For example: mixes up 6 and 9, loves football. Then some questions may be about football. A computer (AI) reads this, so please don’t write about health or family."
      >
        {(attributes) => (
          <textarea
            className="pa-note"
            name="note"
            rows={3}
            dir="auto"
            maxLength={room}
            value={page.note}
            onChange={onWrite}
            {...attributes}
          />
        )}
      </FieldFrame>
      {[...page.note].length > NOTE_ROOM ? <p className="pa-small">Only the first 500 letters are used.</p> : null}
      <QuietLinks>
        <Quiet onClick={onHelp}>
          {/* "Who can help" stays in one piece: a narrow phone breaks after the question mark */}
          Worried about {name}? Who{'\u00a0'}can{'\u00a0'}help
        </Quiet>
      </QuietLinks>
    </InnerPage>
  );
}
