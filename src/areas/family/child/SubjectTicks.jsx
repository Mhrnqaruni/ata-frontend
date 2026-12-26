// The card of "What does Mia study?" (follow-up, design C11): the year's subjects in two columns, the others under "More
// subjects", and her own words. No tick's name goes into the log: they're all "subject-tick".
// Area: family

import { useState } from 'react';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import { FieldFrame } from '../ui/fields';
import { LONGEST, shownName } from './subjectRules';
import '../practise/practise.css'; // .pa-how, the line that opens
import './subjects.css';

/** `subjects`: useSubjects(). */
export default function SubjectTicks({ subjects }) {
  const { lists, opened, page, tick, type, add } = subjects;
  const under = [...lists.more, ...page.extra];
  const [open] = useState(() => [...lists.more, ...opened.extra].some((name) => opened.on.includes(name)));
  const onEnter = (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    add();
  };
  return (
    <section className="pa-card">
      <Ticks names={lists.top} on={page.on} onTick={tick} />
      <details className="pa-how" open={open}>
        <summary data-mst="more-subjects">
          <span>More subjects</span>
          <KeyboardArrowDownRounded aria-hidden />
        </summary>
        <div>
          <Ticks names={under} on={page.on} onTick={tick} />
          <FieldFrame label="A subject that isn’t here">
            {(attributes) => (
              <span className="pa-with">
                <input
                  {...attributes}
                  name="subject"
                  dir="auto"
                  maxLength={LONGEST}
                  value={page.typed}
                  onChange={(event) => type(event.target.value)}
                  onKeyDown={onEnter}
                />
                <button type="button" className="pa-show" onClick={add} data-mst="add-subject">
                  Add
                </button>
              </span>
            )}
          </FieldFrame>
        </div>
      </details>
    </section>
  );
}

function Ticks({ names, on, onTick }) {
  return (
    <div className="pa-ticks" data-two="">
      {names.map((name) => (
        <label key={name} className="pa-tick">
          <input type="checkbox" checked={on.includes(name)} onChange={() => onTick(name)} data-mst="subject-tick" />
          <span dir="auto">{shownName(name)}</span>
        </label>
      ))}
    </div>
  );
}
