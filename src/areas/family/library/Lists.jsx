// One list of "Books" or "Topics" (design C12): its head, its chapters or topics with a tick each, under the list's own
// headings where it has any, and what a list that isn't whole, or a book without its chapters, says at its end.
// Area: family

import EditRounded from '@mui/icons-material/EditRounded';
import FormatListBulletedRounded from '@mui/icons-material/FormatListBulletedRounded';
import PhotoCameraRounded from '@mui/icons-material/PhotoCameraRounded';
import { Quiet } from '../ui/parts';
import { Kind } from '../ui/Score';
import Cover from './Cover';
import {
  BARE_LINE,
  bareEnd,
  BOOK_LINE,
  chapterOf,
  HIGHER,
  isBare,
  NO_CHAPTERS,
  notWhole,
  topicsLine,
  unbroken,
} from './libraryRules';

/** `onBooks()`: back to the books, where the subject has any. */
function Head({ entry, subject, year, onBooks }) {
  const book = entry.kind === 'book';
  const bookLine = isBare(entry) ? BARE_LINE : BOOK_LINE;
  return (
    <div className="pa-book-head">
      {book ? <Cover subject={subject} big /> : <Kind icon={FormatListBulletedRounded} />}
      <div>
        <h2 className="pa-h2">{unbroken(entry.title)}</h2>
        <p className="pa-small">{book ? bookLine : topicsLine(year)}</p>
        {onBooks ? (
          <Quiet onClick={onBooks} data-mst="books-change">
            {book ? 'Another book' : 'Choose a book'}
          </Quiet>
        ) : null}
      </div>
    </div>
  );
}

const Words = ({ topic, chapter: { number, name, short, higherOnly } }) => {
  if (topic) {
    return (
      <span>
        <b>{unbroken(name)}</b>
        <span className="pa-small">{higherOnly ? HIGHER : unbroken(short)}</span>
      </span>
    );
  }
  return number ? (
    <span className="pa-chapter">
      <span>{number}</span>
      <span>{unbroken(name)}</span>
    </span>
  ) : (
    <span>{unbroken(name)}</span>
  );
};

// A list that isn't whole says so. A book we know no chapters of always says where else to go: to its own pages.
function End({ entry, childName, onWrite, onPhoto }) {
  const bare = isBare(entry);
  if (entry.whole && !bare) return null;
  return (
    <div className="pa-missing">
      <p>{bare ? bareEnd(childName, entry.whole) : notWhole(childName)}</p>
      {bare ? (
        <Quiet icon={PhotoCameraRounded} onClick={onPhoto} data-mst="books-photo">
          Take photos of its pages
        </Quiet>
      ) : null}
      <Quiet icon={EditRounded} onClick={onWrite} data-mst="books-write">
        Write what it’s about
      </Quiet>
    </div>
  );
}

/**
 * `entry` is a list of the `subject`'s in the `year` shown; `chosen` are the ticked chapters and `onTick(chapter, on)`
 * changes one; `onBooks()` opens the books, `onWrite()` leads to the field for what it's about, `onPhoto()` to photos.
 */
export default function List({ entry, subject, year, childName, chosen, onTick, onBooks, onWrite, onPhoto }) {
  const ticked = new Set(chosen.map(({ key }) => key));
  const places = new Map(entry.parts.flatMap(({ chapters }) => chapters).map(({ id }, place) => [id, place]));
  const parts = entry.parts.some(({ chapters }) => chapters.some(({ number }) => number?.length > 2));
  const topics = entry.kind === 'topics' || isBare(entry);
  return (
    <>
      <Head entry={entry} subject={subject} year={year} onBooks={onBooks} />
      {isBare(entry) ? <p>{NO_CHAPTERS}</p> : null}
      {entry.parts.map(({ name, chapters }) => (
        <section key={name} className="pa-part">
          {name ? <h2 className="pa-h2">{unbroken(name)}</h2> : null}
          <div className="pa-card pa-chapters" data-parts={parts ? '' : undefined}>
            {chapters.map((chapter) => {
              const one = chapterOf(entry, subject, year, chapter, places.get(chapter.id));
              return (
                <label key={one.key} className="pa-tick">
                  <input
                    type="checkbox"
                    checked={ticked.has(one.key)}
                    onChange={(event) => onTick(one, event.target.checked)}
                    data-mst="books-tick"
                  />
                  <Words topic={topics} chapter={chapter} />
                </label>
              );
            })}
          </div>
        </section>
      ))}
      <End entry={entry} childName={childName} onWrite={onWrite} onPhoto={onPhoto} />
    </>
  );
}
