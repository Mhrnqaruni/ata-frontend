// The page that hands a test in (Phase 1.71's follow-up, C7): which questions have no answer yet, each a press away, and
// "I'm done", after which nothing can be changed.
// Area: family

import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import { InnerPage } from '../ui/Frame';
import { directionOf, isolated } from '../ui/inSentence';
import Words from '../ui/Words';
import { Button, Press, Rows, Title } from '../ui/parts';
import { GO_ON } from './QuestionPage';
import { TEST } from './testName';
import { gapsOf } from './testRules';
import { backToTest, gapWords } from './testWords';
import './test.css';

/** `onDone` hands it in, or, without a single answer, throws the try away. */
export default function HandInPage({ questions, child, attempt, views, onDone }) {
  const name = isolated(child.displayName);
  const gaps = gapsOf(questions, attempt.answers);
  const { title, lead } = gapWords(gaps.length, name);
  // Opened after the last question, or from the test's own page with "End the test now".
  const back = views.below === 'questions' ? `Question ${questions.length}` : backToTest(name);
  return (
    <InnerPage backTo={views.own} backWords={back} offline={GO_ON}>
      <Title tab={TEST.name}>{title}</Title>
      {gaps.length ? (
        <>
          <p className="pa-lead">{lead}</p>
          <Rows>
            {gaps.map(({ question, index }) => (
              <li key={question.id}>
                <Press
                  className="pa-row ts-gap"
                  onClick={() => views.open('gap', { at: index })}
                  aria-label={`Question ${index + 1}`}
                  data-mst="test-gap"
                >
                  <span className="ts-no">{index + 1}</span>
                  <b dir={directionOf(question.text)}>
                    <Words text={question.text} />
                  </b>
                  <ChevronRightRounded aria-hidden />
                </Press>
              </li>
            ))}
          </Rows>
        </>
      ) : null}
      <p className="pa-small">After “I’m done”, nothing can be changed.</p>
      <Button second={gaps.length > 0} onClick={onDone} data-mst="test-done">
        I’m done
      </Button>
    </InnerPage>
  );
}
