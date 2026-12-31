// Giving a paper to a student and taking it back, with the message that says so (Phase 1.73, W4; design.md 5.3, 5.4). The
// message's Undo is the same as "Take it back", and works wherever the teacher has gone by then.
// Area: assessments

import { confirmLeave } from '../../../services/leaving';
import { useSnackbar } from '../../../hooks/useSnackbar';
import matchingService from './matchingService';
import { WORDS } from './words';

export default function useMatching(jobId) {
  const { showSnackbar } = useSnackbar();

  // Both give the paper's page another address, so a mark that isn't saved yet would be lost: the page asks first.
  const takeBack = async (studentId) => {
    if (!confirmLeave()) return;
    try {
      await matchingService.takeBack(jobId, studentId);
      showSnackbar(WORDS.takenBack, 'success');
    } catch (error) {
      showSnackbar(error.message, 'error', error.reference);
    }
  };

  // paper: { id, name, number }; student: one of the window's list. A refusal is thrown, for the window to show.
  // Answers whether it was done.
  const give = async (paper, student) => {
    if (!confirmLeave()) return false;
    const studentId = await matchingService.give(jobId, paper.id, student.id);
    showSnackbar(WORDS.matched(paper, student.name), 'success', null, {
      label: WORDS.undo,
      onClick: () => takeBack(studentId),
    });
    return true;
  };

  return { give, takeBack };
}
