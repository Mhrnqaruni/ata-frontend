// "Show them": the students who are already where the work goes, by the same number and the same name, each with a way to say
// that it's somebody else (Phase 1.58; design.md section 3.2). What is pressed here counts at once.
// Area: space_moves

import { effectOf, keyOf, pairsOf } from './moveRules';
import { Facts, TextButton, Whole } from './parts';
import { THERE } from './words';

export default function AlreadyThere({ move }) {
  const { check, answers } = move;
  const byName = [...check.already_there].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <p className="mst-move-say">{THERE.why}</p>
      <ul className="mst-move-box">
        {byName.map((pair) => {
          const same = answers[keyOf(pair)].answer === 'same';
          return (
            <li className="mst-move-row" key={keyOf(pair)}>
              <div>
                {pair.name}
                <p>
                  {same ? (
                    <Facts facts={[pair.number, THERE.yours(pair.classes), THERE.there(pair.there)]} />
                  ) : (
                    <Whole text={`${THERE.nowDifferent} ${effectOf(pairsOf(check), answers, pair).text}`} />
                  )}
                </p>
              </div>
              <TextButton onClick={() => move.answer(pair, same ? 'different' : 'same')}>
                {same ? THERE.different : THERE.undo}
              </TextButton>
            </li>
          );
        })}
      </ul>
    </>
  );
}
