// A dialog to add a student to a class or edit one: full name (2 or more characters) and student ID, both required.
// Area: academics

// --- Core React Imports ---
import React, { useState, useEffect } from 'react';

// --- MUI Component Imports ---
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Stack,
  IconButton,
  CircularProgress,
  Alert,
} from '@mui/material';

// --- Icon Imports ---
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import StudentFields from './StudentFields';

/**
 * A controlled modal component for adding a new student or editing an existing one.
 * It manages its own form state but is controlled by its parent for visibility,
 * submission logic, and loading/error states.
 *
 * @param {object} props
 * @param {boolean} props.open - Controls whether the modal is visible.
 * @param {function} props.onClose - Callback to close the modal.
 * @param {function} props.onSubmit - Async callback to handle form submission.
 * @param {'add' | 'edit'} props.mode - Determines the modal's behavior and titles.
 * @param {object|null} props.initialData - Student data for pre-filling the form in 'edit' mode.
 * @param {boolean} props.isLoading - Whether a submission is in progress.
 * @param {string|null} props.error - An error message from a failed submission.
 */
const StudentModal = ({ open, onClose, onSubmit, mode, initialData, isLoading, error }) => {
  // --- Internal State Management for Form Fields ---
  const [formData, setFormData] = useState({ name: '', studentId: '' });

  // --- Side Effect to Synchronize Form State ---
  // This useEffect hook runs whenever the modal's 'open' status changes.
  // It correctly populates the form when opening in 'edit' mode, and clears
  // it for 'add' mode, ensuring the form is always in the correct state.
  useEffect(() => {
    if (open) {
      // Only run this logic when the modal is opened.
      if (mode === 'edit' && initialData) {
        setFormData({ name: initialData.name, studentId: initialData.studentId });
      } else {
        setFormData({ name: '', studentId: '' });
      }
    }
  }, [open, mode, initialData]); // Dependencies for the effect.

  // --- Event Handlers ---
  const handleSubmit = (event) => {
    event.preventDefault(); // Prevent default browser form submission.
    onSubmit(formData); // Delegate the submission logic to the parent component.
  };

  // --- Real-time Client-Side Validation ---
  // A name of 2 or more characters, as Add students asks and the server requires.
  const isFormValid = formData.name.trim().length >= 2 && formData.studentId.trim() !== '';

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" disableEscapeKeyDown={isLoading}>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        {mode === 'add' ? 'Add a student' : 'Edit student'}
        <IconButton aria-label="close" onClick={onClose} disabled={isLoading}>
          <CloseOutlined />
        </IconButton>
      </DialogTitle>

      {/* The form tag enables submission via the 'Enter' key. */}
      <form onSubmit={handleSubmit}>
        <DialogContent>
          <Stack spacing={3} sx={{ pt: 1 }}>
            {/* Display any submission error passed down from the parent. */}
            {error && <Alert severity="error">{error}</Alert>}

            <StudentFields disabled={isLoading} onChange={setFormData} value={formData} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={onClose} variant="outlined" disabled={isLoading}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={!isFormValid || isLoading}
            startIcon={isLoading ? <CircularProgress size={20} color="inherit" /> : null}
          >
            {/* The button text dynamically changes based on the mode. */}
            {mode === 'add' ? 'Add student' : 'Save changes'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

export default StudentModal;
