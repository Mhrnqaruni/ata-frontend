// What the pages before knew about a student's paper, for the first moment of its own page (Phase 1.73, design part 8):
// its row in the assessment's results, or else the names from the lists of students and of assessments.
// Area: assessments

import { useAuth } from '../../hooks/useAuth';
import { useKnownRow, useKnownStudent } from '../../hooks/useTeacherData';
import { queryClient, sessionGeneration } from '../../services/queryCache';

/**
 * It never asks the server and never waits: whatever nobody knows is undefined.
 * @returns {{ studentName?: string, assessmentName?: string, score?: number|null, max?: number }} score: null as long as
 *   an answer waits for its mark
 */
export default function useKnownPaper(jobId, entityId) {
  const { user } = useAuth();
  const student = useKnownStudent(entityId);
  const assessment = useKnownRow('assessments', jobId);
  const results = queryClient.getQueryData(['teacher', sessionGeneration(), user?.id, 'results', jobId]);
  const row = results?.students?.find((one) => String(one.entityId) === String(entityId));
  return {
    studentName: row?.studentName ?? student?.name,
    assessmentName: results?.assessmentName ?? assessment?.assessmentName,
    score: row?.totalScore,
    max: row?.maxTotalScore ?? undefined,
  };
}
