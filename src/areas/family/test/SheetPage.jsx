// The questions to read from while writing on any sheet of paper (Phase 1.71's follow-up, C7): all of them, big, with the
// letters of their options, and no answers.
// Area: family

import { InnerPage } from '../ui/Frame';
import { directionOf } from '../ui/inSentence';
import Words from '../ui/Words';
import { Title } from '../ui/parts';
import { TEST } from './testName';
import { marksWords } from './testWords';
import './test.css';

export default function SheetPage({ questions, views }) {
  return (
    <InnerPage backTo={views.own} childReads>
      <Title tab={TEST.name}>The {TEST.word}</Title>
      <p className="pa-lead">There are no answers on it.</p>
      <ol className="ts-list ts-sheet">
        {questions.map(({ id, text, marks, options = [] }, n) => (
          <li key={id}>
            <span className="ts-no">{n + 1}</span>
            <div>
              <p dir={directionOf(text)}>
                <Words text={text} />
              </p>
              {options.length ? (
                <ol className="ts-letters">
                  {options.map((option) => (
                    <li key={option}>
                      <span dir={directionOf(option)}>
                        <Words text={option} />
                      </span>
                    </li>
                  ))}
                </ol>
              ) : null}
              <p className="pa-small">{marksWords(marks)}</p>
            </div>
          </li>
        ))}
      </ol>
    </InnerPage>
  );
}
