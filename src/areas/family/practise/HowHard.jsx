// "How hard?", the same question for a quiz and a test (follow-up, design C6).
// Area: family

import { PickOne, Question } from '../ui/Choices';
import { LEVELS, levelHint } from './choiceRules';

/** `mst` names it in our log: quiz-level or test-level. `years`: those of her chapters' lists, else the child's `year`. */
export default function HowHard({ level, year, years, onPick, mst }) {
  return (
    <Question ask="How hard?" small={levelHint(level, year, years)}>
      <PickOne options={LEVELS} value={level} onPick={onPick} mst={mst} />
    </Question>
  );
}
