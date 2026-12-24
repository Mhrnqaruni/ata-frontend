// The small parts of the page "Books" or "Topics" (design C12): the school year at the right of the title, the line about
// where the names come from, and the page of a child none of whose subjects has a list.
// Area: family

import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import PhotoCameraRounded from '@mui/icons-material/PhotoCameraRounded';
import { YEARS, yearWithAge } from '../familyWords';
import { Button, Quiet, QuietLinks } from '../ui/parts';
import { noneHere } from './libraryRules';

const LICENCE = 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/';

/** "Year 13" on the button, and in the phone's own list the years with their ages, as when a child is added. */
export const YearPick = ({ year, onPick }) => (
  <label className="pa-year">
    <span aria-hidden>
      {year}
      <KeyboardArrowDownRounded />
    </span>
    <select
      aria-label="School year"
      value={year}
      onChange={(event) => onPick(event.target.value)}
      data-mst="books-year"
    >
      {YEARS.map((one) => (
        <option key={one} value={one}>
          {yearWithAge(one)}
        </option>
      ))}
    </select>
  </label>
);

/** One line at the very end: the one that fits what's above it, never both. */
export const Source = ({ books }) => (
  <p className="pa-small" data-end="">
    {books ? (
      'We don’t belong to the publishers or the exam boards.'
    ) : (
      <>
        Topics: GOV.UK,{' '}
        <a href={LICENCE} target="_blank" rel="noreferrer">
          Open Government Licence v3.0
        </a>
        .
      </>
    )}
  </p>
);

/** `missing` are the child's subjects; `onWrite()` leads to the field, `onPhoto()` to a photo. */
export function Nothing({ word, missing, subjectsPath, onWrite, onPhoto }) {
  const { title, lead } = noneHere(word, missing);
  return (
    <>
      <section className="pa-card pa-nothing">
        <h2 className="pa-h2">{title}</h2>
        <p>{lead}</p>
        <Button onClick={onWrite} data-mst="books-write">
          Write what it’s about
        </Button>
        <Button second icon={PhotoCameraRounded} onClick={onPhoto} data-mst="books-photo">
          Take a photo of the page
        </Button>
      </section>
      <QuietLinks>
        <Quiet to={subjectsPath} state={{ from: 'library' }} data-mst="books-study">
          Change the subjects
        </Quiet>
      </QuietLinks>
    </>
  );
}
