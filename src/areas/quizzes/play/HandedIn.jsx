// Proof of handing in (design.md §3.12; SP9; Phase 1.68 §3.1): "Handed in to Ms Patel", the time under it, the score
// line (the score, or "Checking your answers…" while the AI marks), See my answers when feedback is on, and Done.
// Area: quizzes

import { useState } from 'react';
import { Alert, Box, Button, Paper, Typography } from '@mui/material';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import AnswerReview from './AnswerReview';
import ScoreLine from './ScoreLine';
import { getHomeworkProgress, getHomeworkReview } from './api';
import { homeworkMarks, markingDone, markingStage, reviewStaleTime } from './marking';
import { useMarkingWatch } from './useMarkingWatch';
import { PLAY, handedInWhen } from './words';

// run: the join answer (its settings decide what shows); result: the hand-in answer, or { submitted_at } when the pupil
// came back after handing in; teacher: the teacher's name from the join lookup.
export default function HandedIn({ run, result, teacher }) {
  const navigate = useNavigate();
  const [reviewing, setReviewing] = useState(false);
  const [asked, setAsked] = useState(null); // the latest progress reply, read while a mark was still to come
  const feedbackOn = run.settings?.show_answer_feedback !== false;
  const scoreOn = run.settings?.show_final_score_to_students !== false;
  const marks = homeworkMarks(result, asked, run);
  // Asks every 5 s, for up to 4 minutes, while a typed answer's mark is still to come: it stops at the score and at an
  // answer the teacher must mark. A pupil who came back (marks not known yet) is asked once, at once.
  const expired = useMarkingWatch({
    active: scoreOn && (!marks.known || (marks.pending && !marks.needsTeacher)),
    ask: () => getHomeworkProgress(run.session_id, run.student_token),
    onReply: setAsked,
    isDone: markingDone,
    immediate: !marks.known,
  });
  const review = useQuery({
    queryKey: ['quizPupil', run.session_id, 'homeworkReview'],
    queryFn: () => getHomeworkReview(run.session_id, run.student_token),
    enabled: reviewing && feedbackOn,
    staleTime: reviewStaleTime, // read again on each opening while marks wait
    retry: false,
  });
  if (reviewing && review.data) return <AnswerReview review={review.data} onBack={() => setReviewing(false)} />;
  const when = result?.submitted_at ? handedInWhen(result.submitted_at) : '';
  // Never null as 0: the score shows only when the server sent one.
  const scored = Number.isFinite(marks.score) && Number.isFinite(marks.total);
  return (
    <Paper
      className="mst-rim"
      sx={{ p: 3, mt: 3, borderRadius: '20px', display: 'grid', gap: 1.5, textAlign: 'center' }}
      data-mst="pupil-handed-in"
    >
      <CheckCircleRounded aria-hidden="true" sx={{ fontSize: 48, color: 'var(--mst-ok-ink)', justifySelf: 'center' }} />
      <Typography
        component="h1"
        sx={{ fontFamily: 'var(--font-display)', fontSize: 24, lineHeight: '30px', fontWeight: 600 }}
      >
        {PLAY.handedIn(teacher)}
      </Typography>
      {when ? (
        <Typography
          sx={{ fontSize: 15, lineHeight: '24px', color: 'var(--mst-ink-2)', fontVariantNumeric: 'tabular-nums' }}
        >
          {when}
        </Typography>
      ) : null}
      {scoreOn ? (
        <ScoreLine stage={markingStage({ ...marks, expired })} answersShown={feedbackOn}>
          {scored ? (
            <Typography sx={{ fontSize: 17, lineHeight: '24px', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
              {PLAY.yourPoints(marks.score, marks.total)}
            </Typography>
          ) : null}
        </ScoreLine>
      ) : null}
      {review.isError && !review.data ? (
        <Alert severity="info">{review.error?.status === 403 ? PLAY.later : PLAY.reviewFailed}</Alert>
      ) : null}
      {!feedbackOn ? (
        <Typography sx={{ fontSize: 15, lineHeight: '24px', color: 'var(--mst-ink-2)' }}>{PLAY.later}</Typography>
      ) : null}
      <Box sx={{ display: 'grid', gap: 1, mt: 1 }}>
        {feedbackOn ? (
          <Button
            variant="outlined"
            size="large"
            onClick={() => setReviewing(true)}
            disabled={reviewing && review.isPending}
            sx={{ minHeight: 56 }}
          >
            {PLAY.seeAnswers}
          </Button>
        ) : null}
        <Button
          variant="contained"
          size="large"
          onClick={() => navigate('/join', { replace: true })}
          sx={{ minHeight: 56 }}
        >
          {PLAY.done}
        </Button>
      </Box>
    </Paper>
  );
}
