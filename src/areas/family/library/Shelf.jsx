// "Which chemistry book does Mia use?" (design C12): what everybody learns for who doesn't know the book, the books, and
// photos of the pages of another one.
// Area: family

import FormatListBulletedRounded from '@mui/icons-material/FormatListBulletedRounded';
import PhotoCameraRounded from '@mui/icons-material/PhotoCameraRounded';
import { Row, Rows } from '../ui/parts';
import { Kind } from '../ui/Score';
import Cover from './Cover';
import { shelfRows, unbroken, whichBook } from './libraryRules';

/** `subject` is the server's; `onOpen(id)` opens one of its lists, `onPhoto()` asks for photos. */
export default function Shelf({ childName, subject: { subject, entries }, onOpen, onPhoto }) {
  const rows = {
    unknown: ({ id }) => ({
      lead: <Kind icon={FormatListBulletedRounded} />,
      title: 'I don’t know the book',
      small: 'Choose from what everybody learns',
      onClick: () => onOpen(id),
      'data-mst': 'books-unknown',
    }),
    book: ({ id, title, publisher }) => ({
      lead: <Cover subject={subject} />,
      title: unbroken(title),
      small: publisher,
      onClick: () => onOpen(id),
      'data-book': '',
      'data-mst': 'books-open',
    }),
    another: () => ({
      lead: <Kind icon={PhotoCameraRounded} />,
      title: 'Another book',
      small: 'Take photos of its pages',
      onClick: onPhoto,
      'data-mst': 'books-photo',
    }),
  };
  return (
    <>
      <h2 className="pa-h2">{whichBook(subject, childName)}</h2>
      <p className="pa-small">We don’t have the books, only their chapters or topics.</p>
      <Rows>
        {shelfRows(entries).map((one) => (
          <Row key={one.id} {...rows[one.row](one)} />
        ))}
      </Rows>
    </>
  );
}
