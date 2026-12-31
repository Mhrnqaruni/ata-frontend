// "Choose classes": one tick for each class, for classes that go together, and for the work with no class (Phase 1.58; design.md
// section 3.2; SOT C). What is ticked here counts as soon as the page is left.
// Area: space_moves

import { useId } from 'react';
import { Checkbox } from '@mui/material';
import { chosenOf, inOrder } from './moveRules';
import { TextButton } from './parts';
import { CHOOSE } from './words';

// One row, and all of it can be pressed: the tick, the name with a small line under it, and how many students.
const Row = ({ chosen, onPress, name, note, students }) => (
  <label className="mst-move-row">
    <Checkbox checked={chosen} onChange={onPress} />
    <span className="mst-move-name">
      {name}
      {note ? <small>{note}</small> : null}
    </span>
    {students}
  </label>
);

export default function ChooseClasses({ move }) {
  const title = useId();
  const groups = inOrder(move.ticks.class_groups);
  const loose = move.ticks.no_class;
  const { n, of } = chosenOf(move.ticks);
  const all = n === of;
  // Puts the tick on these groups, or takes it off.
  const tick = (these, chosen) =>
    move.tick({ class_groups: groups.map((group) => (these.includes(group) ? { ...group, chosen } : group)) });
  return (
    <>
      <div aria-labelledby={title} className="mst-move-box" role="group">
        <div className="mst-move-sub">
          <h3 aria-live="polite" id={title}>
            {CHOOSE.count(n, of)}
          </h3>
          <TextButton onClick={() => tick(groups, !all)}>{all ? CHOOSE.none : CHOOSE.all}</TextButton>
        </div>
        {groups.map((group) => (
          <Row
            chosen={group.chosen}
            key={group.classes[0].id}
            name={CHOOSE.names(group.classes)}
            note={group.classes.length > 1 && CHOOSE.together}
            onPress={() => tick([group], !group.chosen)}
            students={<span className="mst-move-num">{CHOOSE.students(group.students)}</span>}
          />
        ))}
      </div>
      {loose ? (
        <div className="mst-move-box">
          <Row
            chosen={loose.chosen}
            name={CHOOSE.noClass}
            note={CHOOSE.work(loose)}
            onPress={() => move.tick({ no_class: { ...loose, chosen: !loose.chosen } })}
          />
        </div>
      ) : null}
    </>
  );
}
