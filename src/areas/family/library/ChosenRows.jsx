// The chapters in the card of "Practise" (follow-up, design C12): one row for each book or list, however many chapters,
// with a cross that takes all of it out. A press on the row leads back to its ticks.
// Area: family

import CloseRounded from '@mui/icons-material/CloseRounded';
import FormatListBulletedRounded from '@mui/icons-material/FormatListBulletedRounded';
import { Link } from 'react-router-dom';
import { familyPath } from '../familyPaths';
import { Message } from '../ui/parts';
import { Kind } from '../ui/Score';
import Cover from './Cover';
import { byList, NOT_THE_BOOK, rowWords, unbroken } from './libraryRules';
import './library.css';

/**
 * `chosen` is the card's chapters and `onChange(chosen)` changes them; `toOther` is useCard()'s state for another page.
 * `problem`: what the server said about them, in red under the rows.
 */
export default function ChosenRows({ childId, chosen, toOther, problem, onChange }) {
  return (
    <div className="pa-chosen-rows">
      <ul className="pa-files">
        {byList(chosen).map((list) => {
          const { entryId, kind, subject, year } = list[0];
          const { names, numbers, title } = rowWords(list);
          return (
            <li key={entryId} className="pa-file">
              {kind === 'book' ? <Cover subject={subject} /> : <Kind icon={FormatListBulletedRounded} />}
              <Link
                to={familyPath(childId, 'books')}
                state={{ ...toOther, open: { year, subject, entryId } }}
                data-mst="open-chosen"
              >
                <b dir="auto">{unbroken(names)}</b>
                <span className="pa-small">
                  {numbers ? (
                    <>
                      {numbers}
                      <br />
                    </>
                  ) : null}
                  {unbroken(title)}
                </span>
              </Link>
              <button
                type="button"
                aria-label={`Take out ${names}`}
                onClick={() => onChange(chosen.filter((one) => one.entryId !== entryId))}
                data-mst="take-chapters-out"
              >
                <CloseRounded aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
      {problem ? <Message>{problem}</Message> : null}
      {chosen.some(({ kind }) => kind === 'book') ? <p className="pa-small">{NOT_THE_BOOK}</p> : null}
    </div>
  );
}
