// The results page of one assessment: summary figures, the student results table and the analytics tab, with Download marked
// papers in its head and a bar while feedback is written. It stands there at once, from the page's memory (Phase 1.73).
// Area: assessments

import AssessmentAnalytics from '../../components/assessments/AssessmentAnalytics';
import TagAnalytics from '../../components/tags/TagAnalytics';
import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useParams, useSearchParams } from 'react-router-dom';
import { Box, Alert, AlertTitle, Button, Link, Tabs, Tab } from '@mui/material';
import DownloadRounded from '@mui/icons-material/DownloadRounded';
import ExploreOffOutlined from '@mui/icons-material/ExploreOffOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import FunctionsOutlined from '@mui/icons-material/FunctionsOutlined';
import RateReviewOutlined from '@mui/icons-material/RateReviewOutlined';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { useAuth } from '../../hooks/useAuth';
import { useKnownRow } from '../../hooks/useTeacherData';
import { sessionGeneration } from '../../services/queryCache';
import reviewService from '../../services/reviewService';
import ResultsTable from '../../components/assessments/ResultsTable';
import StatusChip from '../../components/assessments/StatusChip';
import PageHeader from '../../components/common/PageHeader';
import InfoCard from '../../components/home/InfoCard';
import EmptyState from '../../components/common/EmptyState';
import ErrorAlert from '../../components/common/ErrorAlert';
import { GreyLine, TitleLine } from '../../components/common/frame/Frame';
import QueryNotice from '../../components/common/QueryNotice';
import { ClassFeedbackLine } from '../../areas/assessments/progress/FeedbackLines';
import { useClassReady } from '../../areas/assessments/progress/useFeedback';
import HeldQuestionsAlert from '../../areas/assessments/HeldQuestionsAlert';
import AnswerKeyDialog, { AnswerKeyNote } from '../../areas/assessments/QuickAnswerKey';
import MarkedPapersDialog from '../../areas/assessments/MarkedPapersDialog';
import { WORDS as PAPERS } from '../../areas/assessments/markedPapers';

// The status that nobody knows yet: a grey chip. On a phone it's under the title, as beside all but the shortest names.
const WAITING_CHIP = (
  <Box component="span" sx={{ display: 'block', '@media (max-width: 640px)': { width: 'calc(100vw - 32px)' } }}>
    <GreyLine height={24} width={104} />
  </Box>
);

// The results that were open last, by name: a saved mark drops their rows from memory, but not what they're called.
let last = {};

// Three figures worked out from the rows on screen (nothing extra is fetched)
const summarise = (rows = []) => {
  const present = rows.filter((s) => s.status !== 'ABSENT');
  const graded = present.filter((s) => s.status !== 'PENDING_REVIEW' && s.totalScore != null && s.maxTotalScore > 0);
  const average = graded.length
    ? graded.reduce((sum, s) => sum + (s.totalScore / s.maxTotalScore) * 100, 0) / graded.length
    : null;
  return { students: rows.length, average, pending: rows.filter((s) => s.status === 'PENDING_REVIEW').length };
};

const AssessmentResultsPage = () => {
  const { job_id } = useParams();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'analytics' ? 'analytics' : 'students';
  const session = sessionGeneration();
  // Shown at once when the page was open before, and asked again quietly at each visit. A saved mark, a matched paper or a
  // renamed student drops it, in every tab (cacheFamilies), so an old mark never comes back.
  const query = useQuery({
    queryKey: ['teacher', session, user?.id, 'results', job_id],
    queryFn: () => reviewService.getResultsOverview(job_id),
    enabled: Boolean(user?.id),
    staleTime: 0,
  });
  const { data: results, error } = query;
  const known = useKnownRow('assessments', job_id); // the list's row: until the results are here, its name and status
  useEffect(() => {
    if (results) last = { session, id: job_id, name: results.assessmentName };
  }, [results, session, job_id]);
  const [keyOpen, setKeyOpen] = useState(false);
  const [papersOpen, setPapersOpen] = useState(false); // Download marked papers; each opening reads the list afresh
  const rows = results?.students ?? [];
  const feedbackReady = useClassReady(job_id, rows); // asked beside the results; the page doesn't wait for it

  // A deleted assessment, or a wrong link, gets the app's not-found card (Phase 1.54, #136); other errors keep the
  // alert with its reference.
  if ((error?.status ?? error?.response?.status) === 404) {
    return (
      <div className="mst-notfound">
        <EmptyState
          action={
            <Button component={RouterLink} to="/assessments" variant="contained">
              Back to assessments
            </Button>
          }
          icon={<ExploreOffOutlined />}
          title="This assessment isn't available"
        >
          It may have been deleted, or the link is wrong.
        </EmptyState>
      </div>
    );
  }

  if (error && !results) {
    return <ErrorAlert error={error}>{error.message || 'An error occurred while fetching results.'}</ErrorAlert>;
  }

  // From here on the page stands as it will be; without results its figures say "—" and its rows are grey lines.
  const name =
    results?.assessmentName ||
    known?.assessmentName ||
    (last.session === session && last.id === job_id ? last.name : undefined);
  const status = results?.status || known?.status;
  const sum = results ? summarise(rows) : { students: '—', average: null, pending: '—' };
  const held = results?.heldFiles ?? [];
  // A Quick assessment whose answer key the AI wrote, all or in part; a student's review carries the key itself.
  const answerKey = results?.answerKey?.writtenByAI > 0 ? results.answerKey : null;
  const keyEntityId = (rows.find((s) => s.status !== 'ABSENT') ?? rows[0])?.entityId;
  const unmatched = results?.assessmentOnly ? 0 : rows.filter((s) => s.isOutsider).length;
  const toUnmatched = (event) => {
    event.preventDefault();
    document.getElementById('not-matched')?.scrollIntoView({ block: 'start' });
  };

  return (
    <Box className={activeTab === 'analytics' ? 'mst-analytics-page' : undefined}>
      <PageHeader
        breadcrumbs={[
          { label: 'Assessments', to: '/assessments' },
          { label: activeTab === 'analytics' ? 'Analytics' : name || 'Results' },
        ]}
        title={name || (results ? 'Assessment results' : <TitleLine words="Loading the results" />)}
        titleAdornment={status ? <StatusChip status={status} /> : !results && WAITING_CHIP}
        subtitle={
          (feedbackReady || answerKey) && (
            <>
              {feedbackReady}
              {feedbackReady && answerKey ? ' · ' : null}
              {answerKey && <AnswerKeyNote answerKey={answerKey} onView={() => setKeyOpen(true)} />}
            </>
          )
        }
        actions={
          rows.length > 0 || !results ? (
            <Button
              data-mst="marked-papers-open"
              disabled={!results}
              onClick={() => setPapersOpen(true)}
              startIcon={<DownloadRounded />}
              variant="contained"
            >
              {PAPERS.open}
            </Button>
          ) : null
        }
      />
      {papersOpen && (
        <MarkedPapersDialog
          assessmentOnly={results?.assessmentOnly}
          jobId={job_id}
          onClose={() => setPapersOpen(false)}
          rows={rows}
        />
      )}
      {answerKey && (
        <AnswerKeyDialog
          open={keyOpen}
          onClose={() => setKeyOpen(false)}
          jobId={job_id}
          entityId={keyEntityId}
          answerKey={answerKey}
          heldQuestions={results.heldQuestions}
        />
      )}
      <QueryNotice label="these results" query={query} />
      {results && <ClassFeedbackLine jobId={job_id} rows={rows} />}
      <Tabs
        value={activeTab}
        onChange={(_, value) => {
          const next = new URLSearchParams(searchParams);
          value === 'analytics' ? next.set('tab', value) : next.delete('tab');
          setSearchParams(next);
        }}
        aria-label="Assessment results views"
        sx={{ mb: 3 }}
      >
        <Tab value="students" label="Students" id="students-tab" aria-controls="students-panel" />
        <Tab value="analytics" label="Analytics" id="analytics-tab" aria-controls="analytics-panel" />
      </Tabs>
      {activeTab === 'analytics' ? (
        <Box role="tabpanel" id="analytics-panel" aria-labelledby="analytics-tab">
          <AssessmentAnalytics jobId={job_id} assessmentOnly={results && Boolean(results.assessmentOnly)} />
        </Box>
      ) : (
        <Box role="tabpanel" id="students-panel" aria-labelledby="students-tab">
          <HeldQuestionsAlert jobId={job_id} held={results?.heldQuestions ?? []} />
          {held.length > 0 && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              <AlertTitle>
                {held.length === 1 ? "1 file wasn't graded" : `${held.length} files weren't graded`}
              </AlertTitle>
              {held.map((file, i) => (
                <div key={file.id} style={i ? { marginTop: 8 } : undefined}>
                  {file.reason}
                </div>
              ))}
            </Alert>
          )}
          <dl className="mst-results-summary" aria-label="Assessment summary">
            <div>
              <dt>Students shown</dt>
              <dd>{sum.students}</dd>
            </div>
            <div>
              <dt>Average of graded submissions</dt>
              <dd>{sum.average == null ? '—' : `${sum.average.toFixed(1)}%`}</dd>
            </div>
            <div>
              <dt>Needs review</dt>
              <dd>{sum.pending}</dd>
            </div>
            {unmatched > 0 && (
              <div>
                <dt>
                  <WarningAmberRounded
                    aria-hidden="true"
                    color="warning"
                    sx={{ fontSize: 16, verticalAlign: '-3px', mr: 0.5 }}
                  />
                  Not matched to the student list
                </dt>
                <dd>
                  <Link href="#not-matched" onClick={toUnmatched}>
                    {unmatched}
                  </Link>
                </dd>
              </div>
            )}
          </dl>
          <div className="mst-section-label">Students</div>
          {/* another number of unmatched papers: its figures are read afresh */}
          <TagAnalytics activityId={job_id} key={unmatched} />
          <ResultsTable rows={results?.students} assessmentOnly={results?.assessmentOnly} toUnmatched={toUnmatched} />
        </Box>
      )}
    </Box>
  );
};

export default AssessmentResultsPage;
