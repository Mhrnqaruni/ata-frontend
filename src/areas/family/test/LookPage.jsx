// The questions of a test with their right answers, for the parent (Phase 1.71's follow-up, C7): what each mark is for,
// too. Closed from the child's first question until the test is handed in.
// Area: family

import ShareButton from '../paper/ShareButton';
import { InnerPage } from '../ui/Frame';
import { directionOf, isolated } from '../ui/inSentence';
import Words from '../ui/Words';
import { Title } from '../ui/parts';
import { TEST } from './testName';
import { marksWords } from './testWords';
import './test.css';

export default function LookPage({ questions, child, views }) {
  return (
    <InnerPage backTo={views.own} end={<ShareButton onClick={() => views.open('answers')} />}>
      <Title tab={TEST.name}>The questions and answers</Title>
      <p className="pa-lead">
        For you. Don’t show them to {isolated(child.displayName)} before the {TEST.word}.
      </p>
      <ol className="ts-list">
        {questions.map(({ id, text, marks, options = [], correctIndex, answer, points = [] }, n) => (
          <li key={id}>
            <span className="ts-no">{n + 1}</span>
            <div>
              <p dir={directionOf(text)}>
                <Words text={text} />
              </p>
              <p>
                <span className="pa-small">Right answer</span>
                <b dir={directionOf(options[correctIndex] ?? answer)}>
                  <Words text={options[correctIndex] ?? answer} />
                </b>
              </p>
              {points.length ? (
                <ul className="pa-small ts-points">
                  {points.map((point) => (
                    <li key={point} dir="auto">
                      1 mark: <Words text={point} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="pa-small">{marksWords(marks)}</p>
              )}
            </div>
          </li>
        ))}
      </ol>
      <p className="pa-small">Other right words count, too.</p>
    </InnerPage>
  );
}
