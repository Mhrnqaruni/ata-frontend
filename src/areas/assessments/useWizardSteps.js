// The new-assessment wizard's step and the way it moved (for the slide), and its way back to the upload step after the limit
// dialog's "Grade up to N papers now", where the hint counts down the scripts to remove (Phase 1.61, QA P1-C1).
// Area: assessments

import { useEffect, useState, useSyncExternalStore } from 'react';
import { currentFewer, subscribeFewer } from '../settings/fewerHint.js';
import { steps } from './wizardRules';

const uploadStep = steps.indexOf('Upload answers');

/** `first` is the step it opens on. */
export default function useWizardSteps(first = 0) {
  const [activeStep, setActiveStepRaw] = useState(first);
  const [stepDir, setStepDir] = useState('fwd');
  // The question that Define opens with, after "Go to the questions" on Review & start (Phase 1.73).
  const [openAt, setOpenAt] = useState(null);
  const setActiveStep = (next) => {
    setOpenAt(null);
    setActiveStepRaw((prev) => {
      const value = typeof next === 'function' ? next(prev) : next;
      setStepDir(value >= prev ? 'fwd' : 'back');
      return value;
    });
  };
  const goToQuestion = (id) => {
    setActiveStep(1);
    setOpenAt(id);
  };
  // Start grading is on the review step: choosing fewer papers there goes back to the answer sheets.
  const fewer = useSyncExternalStore(subscribeFewer, currentFewer);
  useEffect(() => {
    if (fewer === null) return;
    setActiveStepRaw((prev) => {
      if (prev <= uploadStep) return prev;
      setStepDir('back');
      return uploadStep;
    });
  }, [fewer]);
  return { activeStep, setActiveStep, setActiveStepRaw, stepDir, openAt, goToQuestion };
}
