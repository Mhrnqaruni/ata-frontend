// The marking review page for one student, its head there from the first moment: every question with the map, the AI's reading
// before each mark, marks and feedback saved card by card with Undo (Phase 1.47), Download, feedback for all (Phase 1.73).
// Area: assessments

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Alert, AlertTitle, Box, Button, CircularProgress } from '@mui/material';
import AutoAwesomeRounded from '@mui/icons-material/AutoAwesomeRounded';
import ErrorAlert from '../../components/common/ErrorAlert';
import { TitleLine } from '../../components/common/frame/Frame';
import OriginalScriptDialog from '../../components/assessments/OriginalScriptDialog';
import { PaperFeedbackLine } from '../../areas/assessments/progress/FeedbackLines';
import { usePaperReady } from '../../areas/assessments/progress/useFeedback';
import ReportDownloadMenu from '../../areas/assessments/ReportDownloadMenu';
import realisticService from '../../areas/assessments/realisticService';
import { preparedWords, WORDS } from '../../areas/assessments/realisticRules';
import ReviewHeader from '../../components/review/ReviewHeader';
import ReviewLayout from '../../components/review/ReviewLayout';
import UndoToast from '../../components/review/UndoToast';
import useLeaveGuard from '../../components/review/useLeaveGuard';
import useReviewSaves from '../../components/review/useReviewSaves';
import AssessmentReviewCard from '../../areas/assessments/AssessmentReviewCard';
import PaperFrame, { PaperLine, TotalLine } from '../../areas/assessments/PaperFrame';
import useKnownPaper from '../../areas/assessments/useKnownPaper';
import { reasonFromFeedback } from '../../areas/assessments/HeldReason';
import MatchButton from '../../areas/assessments/matching/MatchButton';
import MatchedBox from '../../areas/assessments/matching/MatchedBox';
import { useFollowPaper } from '../../areas/assessments/matching/paperMoved';
import * as rules from '../../areas/assessments/reviewRules';
import { plural } from '../../components/classes/rosterImport';
import { useSnackbar } from '../../hooks/useSnackbar';
import reviewService from '../../services/reviewService';
import { questionLabels, questionName } from '../../utils/questionLabels';

const BACK = 'Back to results';
// Below about 1420 px the condensed bar's actions wrap to two rows, and it would cover the opened card and the
// map's filter: the header sticks from 1440 (the Designer's final check, Phase 1.68).
const STICK_FROM = 1440;
const SCRIPT = 'View submitted script';
const RESULTS = (jobId) => `/assessments/${jobId}/results`;

// A held answer's reason once went into its feedback (TODO #106): its box starts empty (design §3.5), and an older
// result's reason goes on the reason line instead.
const opened = (q) => (rules.isHeld(q) ? { ...q, feedback: '', oldReason: reasonFromFeedback(q.feedback) } : q);

function StudentReview({ jobId, entityId }) {
  const asked = useSearchParams()[0].get('question'); // the held-questions alert opens a student on one
  const navigate = useNavigate();
  const { showSnackbar } = useSnackbar();
  const feedbackReady = usePaperReady(jobId, entityId); // asked beside the review; the page doesn't wait for it
  const known = useKnownPaper(jobId, entityId); // for the head, until the paper itself is there
  const [load, setLoad] = useState({ loading: true, error: null, data: null });
  const [script, setScript] = useState(null); // the question whose submitted script is open
  const [inView, setInView] = useState(null);
  const [queueing, setQueueing] = useState(false); // "Prepare feedback for all students" is waiting for its answer

  // The review, with the time it was asked for, so a read older than a save never undoes it.
  const read = useCallback(async () => {
    const requestedAt = Date.now();
    const value = await reviewService.getStudentReview(jobId, entityId);
    return { ...value, perQuestion: (value.perQuestion || []).map(opened), requestedAt };
  }, [jobId, entityId]);
  useEffect(() => {
    let active = true;
    read()
      .then((data) => active && setLoad({ loading: false, error: null, data }))
      .catch((error) => active && setLoad({ loading: false, error, data: null }));
    return () => {
      active = false;
    };
  }, [read]);

  const data = load.data;
  const records = useMemo(() => data?.perQuestion ?? [], [data]);
  // The save's rules stay the server's (assessments/commands.py): the status becomes Teacher graded, the job turns
  // Completed when nothing is pending, the AI summary is cleared, and each question has its own revision check.
  const save = useCallback(
    async (values, record) => {
      const body = rules.saveBody(values, record);
      try {
        const confirmation = await reviewService.saveQuestion(jobId, entityId, record.questionId, body);
        return rules.afterSave(record, body, confirmation);
      } catch (error) {
        throw rules.refusal(error);
      }
    },
    [jobId, entityId]
  );
  const saves = useReviewSaves({
    records,
    idOf: rules.idOf,
    valuesOf: rules.valuesOf,
    isValid: rules.isValid,
    save,
    canUndo: rules.canUndo,
    requestedAt: data?.requestedAt,
  });
  useLeaveGuard(saves.unsaved, BACK);
  useFollowPaper(jobId, entityId, data?.studentId); // a paper that goes to a student has another address there

  // "Reload this question", after it changed somewhere else. It stays the same function, for the cards' memo.
  const { card } = saves;
  const reload = useCallback(
    async (id) => {
      try {
        const fresh = (await read()).perQuestion.find((q) => rules.idOf(q) === id);
        if (fresh) card(fresh).reset(fresh);
      } catch (error) {
        showSnackbar(error.message || 'Could not load this review.', 'error', error.reference);
      }
    },
    [read, card, showSnackbar]
  );

  if (load.error)
    return <ErrorAlert error={load.error}>{load.error.message || 'Could not load this review.'}</ErrorAlert>;
  if (!data && !load.loading) return <Alert severity="info">No review data found.</Alert>;

  const questions = records.map((q) => saves.card(q).record); // each card's freshest record
  const labels = questionLabels(questions);
  const byId = new Map(
    questions.map((q, index) => [rules.idOf(q), { question: q, name: questionName(labels[index]) }])
  );
  const pending = questions.filter(rules.isHeld).length;
  const start = questions.find((q) => rules.idOf(q) === asked) ?? questions.find(rules.isHeld); // asked, or first held
  const viewed = byId.get(inView)?.question ?? questions[0];
  const { total, maximum } = rules.totals(questions);
  const context = [
    data?.assessmentName,
    plural(questions.length, 'question'),
    pending ? `${pending} pending review` : null,
    feedbackReady,
  ];

  // Queues every student whose review is final, then says how many are queued and ready (SOT-6 API).
  const prepareAll = async () => {
    setQueueing(true);
    try {
      const words = preparedWords(await realisticService.prepareAll(jobId));
      showSnackbar(words, 'success', null, { label: WORDS.seeAll, onClick: () => navigate(RESULTS(jobId)) });
    } catch (error) {
      showSnackbar(error.message, 'error', error.reference);
    } finally {
      setQueueing(false);
    }
  };

  return (
    <Box className="mst-review-page" sx={{ minWidth: 0 }}>
      {script ? (
        <OriginalScriptDialog
          jobId={jobId}
          key={`${jobId}:${entityId}:${script.questionId}:${script.sourceExecutionId}`}
          name={byId.get(rules.idOf(script))?.name}
          onClose={() => setScript(null)}
          question={script}
          studentId={entityId}
          studentName={data.studentName}
          assessmentName={data.assessmentName}
        />
      ) : null}
      <ReviewHeader
        backLabel={BACK}
        backTo={RESULTS(jobId)}
        breadcrumbs={[
          { label: 'Assessments', to: '/assessments' },
          { label: 'Results', to: RESULTS(jobId) },
          { label: 'Review' },
        ]}
        max={data ? maximum : known.max}
        score={data ? total : known.score}
        stickFrom={STICK_FROM}
        subtitle={data ? context.filter(Boolean).join(' · ') : <PaperLine assessmentName={known.assessmentName} />}
        title={data ? data.studentName || 'Review' : known.studentName || <TitleLine words="Loading the paper" />}
      >
        {data || known.max !== undefined ? null : <TotalLine />}
        {viewed || !data ? (
          <Button disabled={!viewed} onClick={() => setScript(viewed)} variant="outlined">
            {SCRIPT}
          </Button>
        ) : null}
        <Button
          disabled={queueing || !data}
          onClick={prepareAll}
          startIcon={queueing ? <CircularProgress size={16} /> : <AutoAwesomeRounded />}
          variant="outlined"
        >
          {WORDS.prepareAll}
        </Button>
        {(data ? total : known.score) === null ? null : (
          <ReportDownloadMenu disabled={!data} entityId={entityId} jobId={jobId} name={data?.studentName} />
        )}
      </ReviewHeader>
      {data ? <MatchedBox jobId={jobId} review={data} /> : null}
      <PaperFeedbackLine entityId={entityId} jobId={jobId} />
      {data?.isOutsider && data.matchNote ? (
        <Alert action={<MatchButton jobId={jobId} paper={data} />} severity="warning" sx={{ mb: 2 }}>
          <AlertTitle>Not matched to the student list</AlertTitle>
          {data.matchNote}
        </Alert>
      ) : null}
      {data ? (
        <ReviewLayout
          initialId={start ? rules.idOf(start) : undefined}
          items={questions.map((q, index) => rules.mapItem(q, labels[index]))}
          legend={rules.LEGEND}
          onActive={setInView}
          renderCard={(item) => {
            const { question, name } = byId.get(item.id);
            return (
              <AssessmentReviewCard
                {...saves.card(question)}
                key={item.id}
                name={name}
                onReload={reload}
                onScript={setScript}
                question={question}
              />
            );
          }}
        />
      ) : (
        <PaperFrame />
      )}
      <UndoToast onClose={saves.closeToast} toast={saves.toast} />
    </Box>
  );
}

// Another student or assessment starts the page afresh: its own saves, map and toast.
const AssessmentReviewPage = () => {
  const { job_id, entity_id } = useParams();
  return <StudentReview entityId={entity_id} jobId={job_id} key={`${job_id}:${entity_id}`} />;
};
export default AssessmentReviewPage;
