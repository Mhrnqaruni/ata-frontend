// What an answer offers to make (Phase 1.71, design B4; D60, D61): a quiz at once, or a test after one more look at its topic.
// Area: family

import { useNavigate } from 'react-router-dom';
import { familyPath } from '../familyPaths';
import { useMaking, wish } from '../making';
import { QUIZ_START, quizNow } from '../practise/choiceRules';
import { TEST_KEY } from '../practise/practiseKinds';
import { practiseFrom, testAsked } from './talkRules';

/**
 * `topic` is the answer's and `photos` the talk's; `typed` is what she asked, with its "ten hard questions", and `from` the
 * homework, quiz or test the talk is about. Gives { makeQuiz(), makeTest(), busy, problem }.
 */
export default function useMakeIt({ child, topic, photos, typed = '', from = '' }) {
  const navigate = useNavigate();
  const { make, busy, problem } = useMaking();
  function makeQuiz() {
    if (!topic && !photos.length) return navigate(familyPath(child.id, 'practise')); // there she says what about
    void make(wish({ ...practiseFrom(photos, topic), from, ...quizNow(QUIZ_START, typed, child) }));
  }
  const makeTest = () =>
    navigate(familyPath(child.id, 'practise', TEST_KEY), {
      state: { text: testAsked(topic, typed), materialIds: photos },
    });
  return { makeQuiz, makeTest, busy, problem };
}
