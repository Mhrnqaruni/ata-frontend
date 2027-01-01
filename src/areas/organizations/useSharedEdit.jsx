// Before a student's name or number is corrected: when a colleague teaches them, too, the teacher is asked first, because
// both see the same ones (Phase 1.58; design.md 3.5). For the class page and the Students list.
// Area: organizations

import { useState } from 'react';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import { codeOf } from '../../services/organizationService';
import { SHARED_STUDENT } from './words';

/**
 * { save, question }. `save(student, send)` sends the correction of the student with this name: `send()`, and after a yes
 * to the question `send(true)`. A no ends it like a refusal, but without words: nothing has changed, and the edit window
 * stays as it is. `question` is the window that asks: draw it after the edit window.
 */
export default function useSharedEdit() {
  const [asked, setAsked] = useState({ open: false, student: '', teachers: [''] });

  async function save(student, send) {
    try {
      await send();
    } catch (error) {
      if (codeOf(error.cause) !== 'PUPIL_SHARED') throw error;
      const { teachers } = error.cause.response.data;
      const yes = await new Promise((answer) => setAsked({ open: true, student, teachers, answer }));
      setAsked((now) => ({ ...now, open: false })); // its words stay while it fades out
      if (!yes) throw new Error('', { cause: error });
      await send(true);
    }
  }

  const question = (
    <ConfirmationModal
      confirmLabel={SHARED_STUDENT.change(asked.teachers)}
      description={SHARED_STUDENT.text(asked.teachers, asked.student)}
      destructive={false}
      onClose={() => asked.answer(false)}
      onConfirm={() => asked.answer(true)}
      open={asked.open}
      title={SHARED_STUDENT.title(asked.teachers)}
    />
  );
  return { save, question };
}
