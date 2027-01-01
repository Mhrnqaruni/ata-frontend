// A student's number under their name, and the old ones that still work, too, as a colleague may have corrected it (Phase
// 1.58; design.md 3.5). The server lists old numbers only in an organisation, so nobody else sees anything new.
// Area: organizations

import { SHARED_STUDENT } from './words';
import './spaces.css';

export default function StudentNumber({ student }) {
  const old = student.old_numbers || [];
  return (
    <>
      Student ID {student.studentId}
      {old.length ? <span className="mst-old-numbers">{SHARED_STUDENT.oldNumbers(old)}</span> : null}
    </>
  );
}
