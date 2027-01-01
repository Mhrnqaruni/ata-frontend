// State and reducer of the new-assessment wizard: its fields, stage and every edit to questions and files.
// Area: assessments

// This helper creates a blank V2 question object for the review UI.
export const initialQuestionV2 = () => ({
  id: `q_${Math.random().toString(36).substr(2, 9)}`,
  text: '',
  rubric: '',
  maxScore: 10,
  answer: '',
});

// This is the initial state for our new V2 wizard.
export const initialStateV2 = {
  assessmentName: '',
  classId: '',
  audience: null,
  audienceStudents: null,
  questionFiles: [],
  answerKeyFiles: [],
  uploadMode: 'batch', // 'batch' or 'manual'
  config: null, // Will hold the AI-parsed V2 config object
  readFiles: null, // filesKey() of the files the questions were read from (Phase 1.64)
  answerSheetFiles: [],
  manualStudentFiles: {}, // New state: { [entityId]: File[] }
  outsiders: [], // New state: { id: string, name: string }[]
  status: 'setup', // 'setup', 'parsing', 'reviewing', 'submitting'
  error: null,
};

/** What the wizard starts with: blank, or a draft from the address that is just opening. */
export const stateAtFirst = (analysisId) => (analysisId ? { ...initialStateV2, status: 'parsing' } : initialStateV2);

// The question paper's and answer key's names and sizes, in order: what "the files differ" compares, with no hashing.
const filesKey = ({ questionFiles, answerKeyFiles }) =>
  JSON.stringify([questionFiles, answerKeyFiles].map((files) => files.map((file) => [file.name, file.size])));

/**
 * Whether the files differ from the files the questions were read from, by names, sizes or order (Phase 1.64, SOT-4).
 * While they do, the questions are read-only and Next waits for Read again. Adding a file and removing it again gives
 * the same files.
 */
export const filesChanged = (state) => Boolean(state.config) && filesKey(state) !== state.readFiles;

/**
 * How many question-paper and answer-key files were chosen and aren't on the server yet: the ones of the last reading
 * are. None while one runs: they're on their way, and closing the tab asks for them (sendingPapers.js).
 */
export function papersNotSent(state, running = false) {
  const there = new Set(
    JSON.parse(state.readFiles || '[]')
      .flat()
      .map(String)
  );
  const chosen = [...state.questionFiles, ...state.answerKeyFiles];
  return running ? 0 : chosen.filter((file) => !there.has(String([file.name, file.size]))).length;
}

/** Whether these are the files that couldn't be read, so "Try again" sends the same ones once more (Phase 1.73, W2). */
export const sameFiles = (state) => state.questionFiles.length > 0 && filesKey(state) === state.readFiles;

// This reducer function manages all state transitions for the V2 wizard.
export function wizardReducerV2(state, action) {
  switch (action.type) {
    case 'RESTORE_ANALYSIS': {
      // A reading's files have downloaded. With no questions yet, they are the files that were read; during Read again
      // the old reading's files stay the ones compared with, until the new reading succeeds (Phase 1.64, SOT-4).
      const next = { ...state, ...action.payload, status: 'parsing', error: null };
      return state.config ? next : { ...next, readFiles: filesKey(next) };
    }

    case 'RESTORE_RETRY':
      return {
        ...initialStateV2,
        config: action.payload.config,
        readFiles: filesKey(initialStateV2), // its questions came with no files here: adding one shows Read again
        status: 'reviewing',
        assessmentName: action.payload.config.assessmentName,
        classId: action.payload.config.classId,
        audienceStudents: action.payload.audience?.students || null,
        uploadMode: action.payload.uploadMode,
        outsiders: action.payload.files
          .filter((file) => file.entityKind === 'outsider')
          .map((file) => ({ id: file.entityId, name: file.name })),
      };

    // A file change keeps the questions (Phase 1.64, R4): while the files differ, they're read-only (filesChanged).
    case 'SET_QUESTION_FILES':
      return {
        ...state,
        questionFiles: typeof action.payload === 'function' ? action.payload(state.questionFiles) : action.payload,
        error: null,
      };
    case 'SET_ANSWER_KEY_FILES':
      return {
        ...state,
        answerKeyFiles: typeof action.payload === 'function' ? action.payload(state.answerKeyFiles) : action.payload,
        error: null,
      };

    case 'UPDATE_FIELD':
      // When switching upload modes, reset all file states to prevent conflicts.
      if (action.payload.field === 'uploadMode' && action.payload.value !== state.uploadMode) {
        return {
          ...state,
          [action.payload.field]: action.payload.value,
          answerSheetFiles: [],
          manualStudentFiles: {},
          outsiders: [],
        };
      }
      return { ...state, [action.payload.field]: action.payload.value };
    case 'START_PARSING':
      // Keep the accepted questions while a replacement or reference is prepared.
      return { ...state, status: 'parsing', error: null };
    case 'PARSE_SUCCESS':
      // When parsing succeeds, we populate the config and move to the 'reviewing' state. The files it was read from
      // become the ones compared with, so a successful Read again makes them match.
      return { ...state, status: 'reviewing', config: action.payload, readFiles: filesKey(state) };
    case 'PARSE_FAILURE':
      return { ...state, status: 'setup', error: action.payload };
    case 'READ_FAILED':
      // A first reading failed. Its draft stays open with these files; its reason comes with its status (Phase 1.73).
      return { ...state, status: 'setup', error: null, readFiles: filesKey(state) };
    case 'START_SUBMITTING':
      return { ...state, status: 'submitting', error: null };
    case 'SUBMIT_FAILURE':
      return { ...state, status: 'reviewing', error: action.payload };

    // Actions for managing the student answer sheets
    case 'ADD_ANSWER_SHEETS':
      const newFiles = action.payload.filter(
        (nf) => !state.answerSheetFiles.some((ef) => ef.name === nf.name && ef.size === nf.size)
      );
      return { ...state, answerSheetFiles: [...state.answerSheetFiles, ...newFiles] };
    case 'REMOVE_ANSWER_SHEET':
      return { ...state, answerSheetFiles: state.answerSheetFiles.filter((f) => f.name !== action.payload) };

    // --- Actions for manual per-student uploads ---
    case 'ADD_OUTSIDER': {
      const newOutsider = {
        id: `outsider_${new Date().getTime()}`, // Temp ID for the UI
        name: action.payload,
      };
      return { ...state, outsiders: [...state.outsiders, newOutsider] };
    }
    case 'STAGE_MANUAL_FILES': {
      const { entityId, files } = action.payload;
      const existingFiles = state.manualStudentFiles[entityId] || [];
      const newFiles = files.filter((nf) => !existingFiles.some((ef) => ef.name === nf.name && ef.size === nf.size));
      return {
        ...state,
        manualStudentFiles: {
          ...state.manualStudentFiles,
          [entityId]: [...existingFiles, ...newFiles],
        },
      };
    }

    // --- New V2-specific actions for editing the config ---
    case 'UPDATE_CONFIG_FIELD': {
      const { field, value } = action.payload;
      if (!state.config) return state;
      return { ...state, config: { ...state.config, [field]: value } };
    }
    case 'UPDATE_SECTION_FIELD': {
      if (!state.config) return state;
      const { sectionId, field, value } = action.payload;
      const newSections = state.config.sections.map((s) => (s.id === sectionId ? { ...s, [field]: value } : s));
      return { ...state, config: { ...state.config, sections: newSections } };
    }
    case 'UPDATE_QUESTION_FIELD': {
      if (!state.config) return state;
      const { sectionId, questionId, field, value } = action.payload;
      const newSections = state.config.sections.map((s) => {
        if (s.id !== sectionId) return s;
        const newQuestions = s.questions.map((q) => (q.id === questionId ? { ...q, [field]: value } : q));
        return { ...s, questions: newQuestions };
      });
      return { ...state, config: { ...state.config, sections: newSections } };
    }
    case 'ADD_QUESTION': {
      if (!state.config) return state;
      const { sectionId } = action.payload;
      const newSections = state.config.sections.map((s) => {
        if (s.id !== sectionId) return s;
        return { ...s, questions: [...s.questions, initialQuestionV2()] };
      });
      return { ...state, config: { ...state.config, sections: newSections } };
    }
    case 'REMOVE_QUESTION': {
      if (!state.config) return state;
      const { sectionId, questionId } = action.payload;
      const newSections = state.config.sections.map((s) => {
        if (s.id !== sectionId) return s;
        if (s.questions.length <= 1) return s; // Prevent removing the last question
        const newQuestions = s.questions.filter((q) => q.id !== questionId);
        return { ...s, questions: newQuestions };
      });
      return { ...state, config: { ...state.config, sections: newSections } };
    }
    default:
      throw new Error(`Unhandled action type: ${action.type}`);
  }
}
