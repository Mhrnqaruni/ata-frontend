// "Import from the shared library" (design §3.4): one window, two steps. First the files to choose from, then the Import with
// AI form with that file preset. The questions go to the quiz the same way a worksheet's do (onAdd). It can't close while AI reads.
// Area: quizzes

import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, useMediaQuery } from '@mui/material';
import ImportPicker from '../../shared_library/ImportPicker';
import { PICK } from '../../shared_library/importWords';
import '../../shared_library/library.css';
import LibraryImportForm from './LibraryImportForm';

// The two steps: choosing the file (kept chosen while the teacher goes Back from the form), then the form.
function Steps({ onBusy, onAdd, onClose }) {
  const [picked, setPicked] = useState(null);
  const [step, setStep] = useState('pick');
  if (step === 'form' && picked) {
    return <LibraryImportForm file={picked} onBack={() => setStep('pick')} onBusy={onBusy} onAdd={onAdd} />;
  }
  return (
    <>
      <DialogTitle>{PICK.title}</DialogTitle>
      <DialogContent>
        <ImportPicker selected={picked?.id ?? null} onSelect={setPicked} />
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" onClick={onClose} data-mst="library-import-cancel">
          {PICK.cancel}
        </Button>
        <Button variant="contained" disabled={!picked} onClick={() => setStep('form')} data-mst="library-import-next">
          {PICK.next}
        </Button>
      </DialogActions>
    </>
  );
}

// onAdd(questions, asked) adds the imported questions (the page then closes the window); onClose() closes it.
export default function LibraryImport({ open, onAdd, onClose }) {
  const phone = useMediaQuery('(max-width:599px)');
  const [busy, setBusy] = useState(false);
  const close = () => {
    setBusy(false);
    onClose();
  };
  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : close}
      maxWidth="sm"
      fullWidth
      fullScreen={phone}
      className="mst-lib-dialog"
      PaperProps={{ sx: phone ? { borderRadius: 0 } : undefined, 'data-mst': 'library-import-dialog' }}
    >
      {open ? (
        <Steps
          onBusy={setBusy}
          onAdd={(questions, asked) => {
            setBusy(false);
            onAdd(questions, asked);
          }}
          onClose={close}
        />
      ) : null}
    </Dialog>
  );
}
