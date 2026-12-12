// The new-assessment wizard's step and the way it moved (for the slide), and its way back to the upload step after the limit
// dialog's "Grade up to N papers now", where the hint counts down the scripts to remove (Phase 1.61, QA P1-C1).
// Area: assessments

import { useEffect, useState, useSyncExternalStore } from 'react';
import { currentFewer, subscribeFewer } from '../settings/fewerHint.js';

/** `uploadStep` is the step that holds the answer sheets. */
export default function useWizardSteps(uploadStep) {
  const [activeStep, setActiveStepRaw] = useState(0);
  const [stepDir, setStepDir] = useState('fwd');
  const setActiveStep = (next) => {
    setActiveStepRaw((prev) => {
      const value = typeof next === 'function' ? next(prev) : next;
      setStepDir(value >= prev ? 'fwd' : 'back');
      return value;
    });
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
  }, [fewer, uploadStep]);
  return { activeStep, setActiveStep, setActiveStepRaw, stepDir };
}
