// "Add a file" (design §3.3): a drop area, the chosen file as a chip, who can see it (all teachers to begin with) and Add file.
// It sends with a progress bar and says each refusal under the drop area; a refused size or type waits for another file.
// Area: shared_library

import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, useMediaQuery } from '@mui/material';
import UploadDropzone from '../../components/common/UploadDropzone';
import { EXTENSION_KINDS, kindFrom, refusalOf, uploadFile } from '../../services/sharedLibraryService';
import { usePeople } from '../organizations/queries';
import ShareChoices from '../organizations/share/ShareChoices';
import { CHOICES, MAX_PEOPLE, listTeachers, toggled } from '../organizations/share/shareRules';
import { SHARE } from '../organizations/share/shareWords';
import FileChip from './FileChip';
import { checkUpload, libraryName, sizeText, uploadWords } from './fileRules';
import { ADD } from './words';

const ACCEPT = {
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
};
const PICKER_TYPES = Object.keys(EXTENSION_KINDS)
  .map((extension) => `.${extension}`)
  .join(',');

// organization: { id, name }; onClose(); onAdded(file) once the server has the file (the page shows My files then).
export default function AddFileDialog({ organization, onClose, onAdded }) {
  const phone = useMediaQuery('(max-width:599px)');
  const people = usePeople(organization.id);
  const teachers = useMemo(() => listTeachers(people.data, null), [people.data]);
  const [file, setFile] = useState(null);
  const [refused, setRefused] = useState(null); // the file the server refused for its size or type: sending it again can't work
  const [choice, setChoice] = useState(CHOICES.everyone); // a new file is for all teachers: this is the shared library
  const [picked, setPicked] = useState([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(null); // the upload's AbortController, while one is under way
  const picker = useRef(null);
  const ticksOk = choice !== CHOICES.people || (picked.length >= 1 && picked.length <= MAX_PEOPLE);

  useEffect(() => () => sending.current?.abort(), []); // leaving the page stops it

  const choose = (files) => {
    const chosen = files[0];
    if (!chosen) return;
    const problem = checkUpload(chosen);
    setError(problem ? (problem === 'size' ? ADD.tooBig : ADD.wrongType) : '');
    if (!problem) setFile(chosen);
  };

  const add = async () => {
    setBusy(true);
    setError('');
    setProgress(0);
    sending.current = new AbortController();
    try {
      const share = { scope: choice, userIds: choice === CHOICES.people ? picked : [] };
      const added = await uploadFile(
        { file, name: libraryName(file.name), share },
        { onProgress: setProgress, signal: sending.current.signal }
      );
      onAdded(added);
    } catch (failure) {
      if (sending.current.signal.aborted) return;
      const reason = refusalOf(failure);
      if (reason === 'recipients') void people.refetch(); // someone left meanwhile: the list is read again
      if (reason === 'size' || reason === 'type') setRefused(file);
      setError(reason === 'recipients' ? SHARE.chosenGone(organization.name) : uploadWords(reason));
      setBusy(false);
      setProgress(null);
    }
  };

  const cancel = () => {
    sending.current?.abort();
    onClose();
  };

  return (
    <Dialog
      open
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="sm"
      fullScreen={phone}
      className="mst-share-dialog"
      aria-labelledby="add-file-title"
      PaperProps={{ sx: phone ? { borderRadius: 0 } : undefined, 'data-mst': 'add-file-dialog' }}
    >
      <DialogTitle id="add-file-title">{ADD.title}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2.5, alignContent: 'start' }}>
        {file ? (
          <Box sx={{ display: 'grid', gap: 1, justifyItems: 'start', width: '100%' }}>
            <Box sx={{ width: '100%' }}>
              <FileChip
                kind={kindFrom({ filename: file.name })}
                name={file.name}
                line={sizeText(file.size)}
                progress={progress}
              />
            </Box>
            <Button variant="text" size="small" disabled={busy} onClick={() => picker.current?.click()}>
              {ADD.another}
            </Button>
          </Box>
        ) : (
          <UploadDropzone
            size="compact"
            title={ADD.drop}
            hint={ADD.hint}
            accept={ACCEPT}
            onDrop={choose}
            onDropRejected={() => setError(ADD.wrongType)}
          />
        )}
        <input
          ref={picker}
          type="file"
          hidden
          accept={PICKER_TYPES}
          onChange={(event) => {
            choose([...event.target.files]);
            event.target.value = ''; // so the same file can be chosen again
          }}
        />
        {error ? <Alert severity="error">{error}</Alert> : null}
        <div>
          <p className="mst-share-label">{SHARE.who}</p>
          <ShareChoices
            choice={choice}
            disabled={busy}
            onChoice={setChoice}
            onSearch={setSearch}
            onToggle={(id) => setPicked((now) => toggled(now, id))}
            organization={organization}
            people={people}
            picked={picked}
            search={search}
            teachers={teachers}
          />
          {choice === CHOICES.none ? null : <p className="mst-share-meaning">{SHARE.meaningFile}</p>}
        </div>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" onClick={cancel} data-mst="add-file-cancel">
          {ADD.cancel}
        </Button>
        <Button
          variant="contained"
          disabled={!file || busy || !ticksOk || file === refused}
          onClick={add}
          data-mst="add-file-confirm"
          sx={{ minWidth: 128 }}
        >
          {busy ? ADD.adding : choice === CHOICES.none ? ADD.add : ADD.addShare}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
