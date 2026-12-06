// The note under a student's overall grade when it includes another teacher's results (design §3.10): in an
// organisation, two teachers who use the same school ID share one student, and the grade blends their results.
// Area: organizations

import { NOTES } from './words';
import './spaces.css';

/** One line, shown only when the transcript says the grade includes results from classes that aren't the viewer's. */
export default function IncludesOthers({ show }) {
  return show ? (
    <div className="mst-includes-others" data-mst="grade-includes-others">
      {NOTES.includesOthers}
    </div>
  ) : null;
}
