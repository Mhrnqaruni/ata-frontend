// A reusable confirmation dialog with Cancel and a red confirm button, shown before deleting something.
// Used on the class, assessment, AI tool history and organisation screens.
// Area: platform

import React from 'react';
import { Alert, Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions, Button } from '@mui/material';

/**
 * A generic, reusable modal for confirming a user action.
 *
 * @param {object} props
 * @param {boolean} props.open - Controls whether the modal is visible.
 * @param {function} props.onClose - Callback to close the modal (e.g., clicking Cancel).
 * @param {function} props.onConfirm - Callback to execute when the confirm button is clicked.
 * @param {string} props.title - The title to display in the modal header.
 * @param {string} props.description - The descriptive text/question for the modal body.
 * @param {string} [props.cancelLabel] - The words on the button that keeps things as they are.
 * @param {string} [props.busyLabel] - The words on the confirm button while it works.
 * @param {string} [props.error] - A failure to show above the buttons.
 * @param {boolean} [props.destructive] - False for a plain primary confirm button instead of the red one.
 */
const ConfirmationModal = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  busy = false,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  busyLabel = 'Deleting…',
  error = '',
  destructive = true,
}) => {
  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onClose}
      aria-labelledby="confirmation-dialog-title"
      aria-describedby="confirmation-dialog-description"
      PaperProps={{ 'data-mst': 'confirm-dialog' }}
    >
      <DialogTitle id="confirmation-dialog-title">{title}</DialogTitle>
      <DialogContent>
        {description ? <DialogContentText id="confirmation-dialog-description">{description}</DialogContentText> : null}
        {error ? (
          <Alert severity="error" sx={{ mt: description ? 2 : 0 }}>
            {error}
          </Alert>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button data-mst="cancel" disabled={busy} onClick={onClose} variant="outlined">
          {cancelLabel}
        </Button>
        <Button
          data-mst="confirm"
          disabled={busy}
          onClick={onConfirm}
          color={destructive ? 'error' : 'primary'}
          variant="contained"
        >
          {busy ? busyLabel : confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ConfirmationModal;
