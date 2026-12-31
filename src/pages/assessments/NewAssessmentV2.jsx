// The new-assessment wizard: set up, read and check the questions, add answer sheets, then start grading.
// It also restarts a failed assessment (retry) and resumes a saved question analysis after a refresh.
// Area: assessments

import AudienceSelector from '../../components/tags/AudienceSelector';

import React, { useState, useReducer, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Box,
  Stepper,
  Step,
  StepLabel,
  Button,
  Paper,
  Alert,
  AlertTitle,
  CircularProgress,
  TextField,
  Skeleton,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import AutoAwesomeRounded from '@mui/icons-material/AutoAwesomeRounded';
import FileCopyOutlined from '@mui/icons-material/FileCopyOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import PageHeader from '../../components/common/PageHeader';
import ChoiceCards from '../../components/common/ChoiceCards';

// Import our full suite of components
import StructureReviewer from '../../components/assessments/uploader/StructureReviewer';
import CheckNotices from '../../areas/assessments/CheckNotices';
import Step1Setup from '../../components/assessments/wizard/Step1Setup';
import Step3Upload from '../../components/assessments/wizard/Step3Upload';
import Step4Review from '../../components/assessments/wizard/Step4Review';
import { stepBlocker, stepDescriptions, stepReady, steps } from '../../areas/assessments/wizardRules';
import useFilesNotSent from '../../areas/assessments/useFilesNotSent';
import useReading from '../../areas/assessments/useReading';
import useWizardSteps from '../../areas/assessments/useWizardSteps';
import DefineSources from '../../areas/assessments/DefineSources';
import DraftNotice, { DraftRefused, draftSubtitle } from '../../areas/assessments/DraftNotice';
import ManualUploader from '../../components/assessments/uploader/ManualUploader';
import WizardStep from '../../components/assessments/WizardStep';

import assessmentService, { isPlanLimit } from '../../services/assessmentService';
import classService from '../../services/classService';
import { useSnackbar } from '../../hooks/useSnackbar';
import { wizardReducerV2, stateAtFirst, filesChanged, papersNotSent, sameFiles } from './NewAssessmentV2.state';
import { submitConfig } from './newAssessmentConfig';

const NewAssessmentV2 = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const retryJobId = new URLSearchParams(location.search).get('retryJobId');
  const analysisId = new URLSearchParams(location.search).get('analysisId');
  const [retryDraft, setRetryDraft] = useState(null);
  const [retainedIds, setRetainedIds] = useState([]);
  const [retryLoading, setRetryLoading] = useState(Boolean(retryJobId));
  const [retryError, setRetryError] = useState(null);
  const { showSnackbar } = useSnackbar();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  // Nothing waits for its data (Phase 1.73, W5): a name can be typed at once, and a draft opens on Define.
  const [state, dispatch] = useReducer(wizardReducerV2, analysisId, stateAtFirst);
  const wizard = useWizardSteps(analysisId ? 1 : 0);
  const { activeStep, setActiveStep, setActiveStepRaw, stepDir } = wizard;
  const [classes, setClasses] = useState([]);
  const reading = useReading({
    state,
    dispatch,
    step: activeStep,
    setStep: setActiveStepRaw,
    analysisId,
    retryJobId,
    retryLoading,
  });
  const { kept, server } = reading;

  useEffect(() => {
    if (!retryJobId) return;
    let alive = true;
    setRetryLoading(true);
    assessmentService
      .getRetryDraft(retryJobId)
      .then((draft) => {
        if (!alive) return;
        setRetryDraft(draft);
        setRetainedIds(draft.files.map((file) => file.id));
        dispatch({ type: 'RESTORE_RETRY', payload: draft });
        // Every file was held: the fix is a new file, so open on "Upload answers".
        setActiveStepRaw(draft.failureCode === 'ALL_FILES_HELD' ? 2 : 3);
      })
      .catch((error) => {
        if (alive) setRetryError(error.message);
      })
      .finally(() => {
        if (alive) setRetryLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [retryJobId, setActiveStepRaw]);
  const retainedFiles = (retryDraft?.files || []).filter((file) => retainedIds.includes(file.id));
  const missingRetained = retainedFiles.some((file) => !file.available);
  const stagedCount =
    state.uploadMode === 'batch'
      ? state.answerSheetFiles.length
      : Object.values(state.manualStudentFiles).flat().length;
  const retryReady = Boolean(
    retryDraft &&
    !missingRetained &&
    retainedFiles.length + stagedCount > 0 &&
    state.assessmentName.trim() &&
    state.config?.sections.every((section) => section.questions.every((q) => q.text.trim() && q.maxScore > 0))
  );
  const retry = retryJobId
    ? { ready: retryReady, audience: Boolean(retryDraft?.audience), scripts: retainedFiles.length + stagedCount }
    : null;
  useFilesNotSent(stagedCount + papersNotSent(state, Boolean(reading.line)), state.status === 'submitting');

  useEffect(() => {
    classService
      .getAllClasses()
      .then(setClasses)
      .catch((err) => showSnackbar(err.message || 'Failed to load class list.', 'error'));
  }, [showSnackbar]);

  // Grading uses one teacher-reviewed basis shared by all readings.
  const handleSubmit = async () => {
    dispatch({ type: 'START_SUBMITTING' });

    try {
      // Retry is an explicit same-ID command, never the new-assessment endpoints.
      if (retryJobId) {
        const form = new FormData();
        form.append(
          'config',
          JSON.stringify({ ...state.config, assessmentName: state.assessmentName, classId: state.classId })
        );
        form.append('draft_version', retryDraft.draftVersion);
        form.append('request_id', retryDraft.requestId);
        form.append('upload_mode', state.uploadMode);
        form.append('keep_file_ids', JSON.stringify(retainedIds));
        form.append('outsider_names', JSON.stringify(state.outsiders));
        if (state.uploadMode === 'batch') state.answerSheetFiles.forEach((file) => form.append('answer_sheets', file));
        else {
          const outsiders = new Set(state.outsiders.map((item) => item.id));
          Object.entries(state.manualStudentFiles).forEach(([id, files]) =>
            files.forEach((file) => form.append(`${outsiders.has(id) ? 'outsider' : 'student'}_${id}_files`, file))
          );
        }
        await assessmentService.startRetry(retryJobId, form);
      } else if (state.uploadMode === 'manual') {
        await server.start(() =>
          assessmentService.createAssessmentJobWithManualUploads({
            config: submitConfig(state),
            manualStudentFiles: state.manualStudentFiles,
            outsiders: state.outsiders,
          })
        );
      } else {
        const formData = new FormData();
        formData.append('config', JSON.stringify(submitConfig(state)));
        state.answerSheetFiles.forEach((file) => formData.append('answer_sheets', file));
        await server.start(() => assessmentService.createAssessmentJobV2(formData));
      }

      showSnackbar(
        retryJobId ? 'The same assessment has been queued again.' : 'Assessment job created! Grading has begun.',
        'success'
      );
      kept.clear(); // started: nothing to come back to
      navigate('/assessments');
    } catch (error) {
      const errorMessage = isPlanLimit(error) || error.shown ? null : error.message || 'An unexpected error occurred.';
      dispatch({ type: 'SUBMIT_FAILURE', payload: errorMessage }); // so no banner stays after the papers fit (QA P3-C2)
      if (errorMessage) showSnackbar(errorMessage, 'error'); // a plan's dialog, or the draft's line, says the others
    }
  };

  // The button and the line above it share one rule (SOT-4): Define's is defineReady.
  const isStepValid = () => stepReady(activeStep, { state, retry, filesDiffer });

  const handleNext = async () => {
    if (activeStep === steps.length - 1) return handleSubmit();
    if (activeStep === 0) await reading.name(); // from here on it's a draft in Assessments (Phase 1.73)
    setActiveStep(activeStep + 1);
  };

  const handleBack = () => {
    setActiveStep((prev) => prev - 1);
  };

  // The questions are read-only while a reading or a start runs, or the files differ from the files read (SOT-4).
  const isProcessing = Boolean(reading.line) || server.naming || state.status === 'submitting';
  const filesDiffer = filesChanged(state);
  const unread = Boolean(reading.failed) && sameFiles(state);
  // Why Next is grey, in one line just above the bar (SOT-4); `mt` spaces it under a list.
  const why = stepBlocker(activeStep, { state, retry, unread, filesDiffer });
  const whyLine = (mt = 0) =>
    why && (
      <Box component="p" className="mst-hint" id="wizard-next-why" role="status" sx={{ m: 0, mt }}>
        {why}
      </Box>
    );
  const getStepContent = (step) => {
    switch (step) {
      case 0:
        return (
          <Box sx={{ display: 'grid', gap: 2 }}>
            <TextField
              label="Assessment name"
              value={state.assessmentName}
              onChange={(e) =>
                dispatch({ type: 'UPDATE_FIELD', payload: { field: 'assessmentName', value: e.target.value } })
              }
              disabled={isProcessing}
            />
            {retryJobId ? (
              <Alert severity="info">Retry keeps the original students and audience.</Alert>
            ) : (
              <AudienceSelector
                value={state.audience}
                disabled={isProcessing}
                onChange={(spec) => dispatch({ type: 'UPDATE_FIELD', payload: { field: 'audience', value: spec } })}
                onPreview={(data) => {
                  dispatch({
                    type: 'UPDATE_FIELD',
                    payload: { field: 'audienceStudents', value: data?.students || null },
                  });
                  dispatch({
                    type: 'UPDATE_FIELD',
                    payload: { field: 'classId', value: data?.students?.[0]?.classes?.[0]?.id || '' },
                  });
                }}
              />
            )}
            {whyLine()}
          </Box>
        );
      case 1:
        return (
          <Box>
            {retryDraft && (
              <Alert severity="info" sx={{ mb: 2 }}>
                {retryDraft.message}
              </Alert>
            )}
            <DefineSources
              state={state}
              dispatch={dispatch}
              reading={reading}
              filesDiffer={filesDiffer}
              unread={unread}
              disabled={isProcessing}
              why={whyLine()}
            />
            {reading.warning && (
              <Alert severity="warning" sx={{ mt: 2 }}>
                {reading.warning}
              </Alert>
            )}
            {state.error && !reading.failed && (
              <Alert severity="error" sx={{ mt: 2 }}>
                {state.error}
              </Alert>
            )}
            {state.config && (
              <Box className="mst-reviewer" mt={4}>
                <h3 className="mst-subhead">Check the questions</h3>
                <CheckNotices
                  config={state.config}
                  reading={reading.result}
                  drafting={reading.drafting}
                  disabled={isProcessing || filesDiffer}
                  onDraft={reading.prepare}
                />
                <StructureReviewer
                  config={state.config}
                  dispatch={dispatch}
                  disabled={isProcessing || filesDiffer}
                  reading={reading.result}
                  openAt={wizard.openAt}
                />
                {whyLine(2)}
              </Box>
            )}
          </Box>
        );
      case 2:
        return (
          <Box>
            {retryDraft && (
              <Box sx={{ mb: 2 }}>
                <h3>Saved student answers</h3>
                {retainedFiles.length === 0 && <p>No saved files selected. Add replacement files below.</p>}
                {retainedFiles.map((file) => (
                  <Alert
                    key={file.id}
                    severity={file.available ? 'info' : 'warning'}
                    sx={{ mb: 1 }}
                    action={
                      <Button
                        disabled={isProcessing}
                        onClick={() => setRetainedIds((ids) => ids.filter((id) => id !== file.id))}
                      >
                        Remove
                      </Button>
                    }
                  >
                    {file.name} —{' '}
                    {retryDraft?.failureCode === 'ALL_FILES_HELD'
                      ? "Wasn't graded last time"
                      : file.available
                        ? 'Saved file ready to reuse'
                        : 'File unavailable here. Remove and upload a replacement.'}
                  </Alert>
                ))}
                {!(retryDraft?.failureCode === 'ALL_FILES_HELD') && (
                  <p>
                    Adding pages for a saved student appends them. To replace the saved submission, remove it above
                    first.
                  </p>
                )}
              </Box>
            )}
            <Box sx={{ mb: 3 }}>
              <ChoiceCards
                disabled={isProcessing}
                legend="How are the sheets arranged?"
                name="upload-mode"
                onChange={(value) => {
                  if (value !== state.uploadMode) setRetainedIds([]);
                  dispatch({ type: 'UPDATE_FIELD', payload: { field: 'uploadMode', value } });
                }}
                options={[
                  {
                    value: 'batch',
                    label: 'All at once',
                    description: 'One file per student.',
                    icon: <FileCopyOutlined />,
                  },
                  {
                    value: 'manual',
                    label: 'One student at a time',
                    description: "Add each student's pages next to their name.",
                    icon: <PersonOutlined />,
                  },
                ]}
                value={state.uploadMode}
              />
            </Box>
            {state.uploadMode === 'batch' && <Step3Upload state={state} dispatch={dispatch} disabled={isProcessing} />}
            {state.uploadMode === 'manual' && (
              <ManualUploader
                classId={state.classId}
                audienceStudents={state.audienceStudents}
                stagedFiles={state.manualStudentFiles}
                outsiders={state.outsiders}
                onFilesStaged={(payload) => dispatch({ type: 'STAGE_MANUAL_FILES', payload })}
                onAddOutsider={(name) => dispatch({ type: 'ADD_OUTSIDER', payload: name })}
                disabled={isProcessing}
              />
            )}
            {stagedCount > 0 && (
              <Box component="p" className="mst-hint" sx={{ m: 0, mt: 2 }}>
                Your answer sheets are sent when you press Start grading.
              </Box>
            )}
            {whyLine(2)}
          </Box>
        );
      case 3:
        return (
          <Step4Review
            state={state}
            classes={classes}
            retryDraft={retryDraft}
            retainedFiles={retainedFiles}
            missingRetained={missingRetained}
            onQuestion={wizard.goToQuestion}
          />
        );
      default:
        return 'Unknown step';
    }
  };

  if (retryError)
    return (
      <Alert severity="error">
        {retryError}
        <Button onClick={() => navigate('/assessments')}>Back to assessments</Button>
      </Alert>
    );
  if (retryLoading) {
    return (
      <Box>
        <Skeleton height={64} sx={{ mb: 3.5, maxWidth: 360 }} variant="rounded" />
        <Skeleton height={460} sx={{ maxWidth: 960, mx: 'auto' }} variant="rectangular" />
      </Box>
    );
  }

  const isLast = activeStep === steps.length - 1;

  return (
    <Box>
      <PageHeader
        breadcrumbs={[
          { label: 'Assessments', to: '/assessments' },
          { label: retryJobId ? 'Retry assessment' : 'New assessment' },
        ]}
        title={retryJobId ? 'Retry assessment' : 'New assessment'}
        subtitle={retryJobId ? retryDraft?.config?.assessmentName : draftSubtitle(server, reading.title)}
      />
      <DraftNotice closed={server.closed} otherSpace={server.otherSpace}>
        <Paper className="mst-rim mst-wizard" data-enter="">
          {retryDraft?.failureReason && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              <AlertTitle>Why the last attempt failed</AlertTitle>
              {retryDraft.failureReason}
            </Alert>
          )}
          {isMobile ? (
            <div className="mst-stepper-compact" aria-live="polite">
              <span>
                Step {activeStep + 1} of {steps.length} · {steps[activeStep]}
              </span>
              <span aria-hidden="true" className="mst-stepper-bars">
                {steps.map((label, i) => (
                  <span data-done={i <= activeStep ? 'true' : undefined} key={label} />
                ))}
              </span>
            </div>
          ) : (
            <Stepper activeStep={activeStep} alternativeLabel>
              {steps.map((label) => (
                <Step key={label}>
                  <StepLabel>{label}</StepLabel>
                </Step>
              ))}
            </Stepper>
          )}
          {server.refused && <DraftRefused words={server.refused} />}
          {state.error && activeStep !== 1 && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {state.error}
            </Alert>
          )}
          <div className="mst-step mst-wizard-body" data-dir={stepDir} key={activeStep}>
            <WizardStep
              title={steps[activeStep]}
              description={activeStep === 1 && (state.config || reading.line) ? null : stepDescriptions[activeStep]}
            >
              {getStepContent(activeStep)}
            </WizardStep>
          </div>
        </Paper>
        <div className="mst-builder-foot mst-wizard-bar">
          <Button disabled={activeStep === 0 || isProcessing} onClick={handleBack} variant="text">
            Back
          </Button>
          <Button
            className={isLast ? 'mst-ai' : undefined}
            aria-describedby={why ? 'wizard-next-why' : undefined}
            disabled={!isStepValid() || isProcessing}
            onClick={handleNext}
            size="large"
            startIcon={
              isLast ? (
                state.status === 'submitting' ? (
                  <CircularProgress size={18} color="inherit" />
                ) : (
                  <AutoAwesomeRounded />
                )
              ) : server.naming ? (
                <CircularProgress size={18} color="inherit" />
              ) : undefined
            }
            variant="contained"
          >
            {isLast
              ? state.status === 'submitting'
                ? 'Starting…'
                : retryJobId
                  ? 'Start grading again'
                  : 'Start grading'
              : ['Next: Define questions', 'Next: Student answers', 'Review assessment'][activeStep]}
          </Button>
        </div>
      </DraftNotice>
    </Box>
  );
};

export default NewAssessmentV2;
