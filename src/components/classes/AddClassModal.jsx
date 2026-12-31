// The Create a class window (Phase 1.42, design §3.2): the name, then any class lists, checked before the class and its
// students are made in one call, or not at all. In an organisation it first offers the teacher's own (Phase 1.58).
// Area: academics

import { useEffect, useState } from 'react';
import BringButton from '../../areas/space_moves/BringButton';
import { openMove } from '../../areas/space_moves/MoveHost';
import { OFFER } from '../../areas/space_moves/offerWords';
import { useOffer } from '../../areas/space_moves/queries';
import { Button, CircularProgress, Dialog, DialogActions, DialogTitle, IconButton, TextField } from '@mui/material';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import classService from '../../services/classService';
import ConfirmationModal from '../common/ConfirmationModal';
import NotAddedAlert from './NotAddedAlert';
import RosterImport, { useRosterImport } from './RosterImport';
import { notAdded, plural } from './rosterImport';

// On a phone the count leaves the button, since the summary shows it (Designer P3-1).
const withCount = (count) => (
  <>
    Create class<span className="mst-roster-count">{` with ${plural(count, 'student')}`}</span>
  </>
);

const STUDENTS_LABEL = (
  <>
    Students <span className="mst-roster-optional">(optional)</span>
  </>
);

/**
 * @param {object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {(made: {id: string, name: string}, notice: string) => void} props.onCreated - opens the new class's page
 */
export default function AddClassModal({ open, onClose, onCreated }) {
  const roster = useRosterImport(undefined);
  const { reset } = roster;
  const { offer } = useOffer();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState(null);
  const [why, setWhy] = useState(null); // why the students weren't added
  const [asking, setAsking] = useState(null); // what "Discard" goes on with

  // A closed window starts fresh: its reads are dropped, and nothing was saved (SOT-15).
  useEffect(() => {
    if (open) return undefined;
    const timer = setTimeout(() => {
      reset();
      setName('');
      setNameError(null);
      setWhy(null);
    }, 300);
    return () => clearTimeout(timer);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const trimmed = name.trim();
  const withRows = roster.count > 0;
  // Any name that isn't blank: schools name classes "7B" (#396).
  const ready = trimmed.length > 0 && !roster.busy && !saving && (!withRows || roster.canAdd);
  const label = saving
    ? 'Creating…'
    : roster.busy || !withRows
      ? 'Create class'
      : roster.fixCount
        ? `Fix ${plural(roster.fixCount, 'row')} first`
        : withCount(roster.count);

  const leave = (go) => {
    if (saving) return;
    if (roster.hasList) setAsking(() => go);
    else go();
  };
  const close = () => leave(onClose);
  const bring = () =>
    leave(() => {
      onClose();
      openMove();
    });

  // With rows, one call makes the class and its students (SOT-5); without, today's empty class.
  const create = async () => {
    setSaving(true);
    setNameError(null);
    setWhy(null);
    try {
      if (withRows) {
        const made = await classService.createClassWithRows(
          roster.requestId(trimmed),
          trimmed,
          roster.payload,
          roster.workspaceId
        );
        const students = made.outcome.created + made.outcome.linked;
        onCreated(made.class, `Created ${made.class.name} with ${plural(students, 'student')}.`);
      } else {
        const made = await classService.createClass({ name: trimmed });
        onCreated(made, `Created ${made.name}.`);
      }
    } catch (err) {
      if (withRows) {
        setWhy(notAdded(err)); // a refusal for the other space has its words already (services/api.js)
        roster.retryCheck(); // a row someone took meanwhile shows as a fix
      } else {
        setNameError(err.message || 'The class could not be created. Try again.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Dialog
        disableEscapeKeyDown={saving}
        maxWidth={false}
        onClose={close}
        open={open}
        PaperProps={{ className: 'mst-roster-dialog', 'data-mst': 'create-class-window' }}
      >
        <DialogTitle>
          Create a class
          <IconButton aria-label="Close" disabled={saving} onClick={close}>
            <CloseOutlined />
          </IconButton>
        </DialogTitle>
        <div className="mst-roster-body">
          {offer?.first ? (
            <div className="mst-roster-offer">
              {OFFER.inPersonal(offer)}.
              <BringButton onClick={bring} size="small" />
            </div>
          ) : null}
          <TextField
            autoFocus
            disabled={saving}
            error={Boolean(nameError)}
            fullWidth
            helperText={nameError || undefined}
            inputProps={{ maxLength: 100 }}
            label="Class name"
            name="className"
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && ready && create()}
            placeholder="For example: 7B Science"
            required
            value={name}
          />
          <RosterImport
            label={STUDENTS_LABEL}
            readingHint={`Usually under a minute.${trimmed ? '' : ' You can type the class name meanwhile.'}`}
            roster={roster}
          />
          <NotAddedAlert why={why} />
        </div>
        <DialogActions>
          <Button disabled={saving} onClick={close} variant="outlined">
            Cancel
          </Button>
          <Button
            data-mst="create-class"
            disabled={!ready}
            onClick={create}
            startIcon={saving ? <CircularProgress color="inherit" size={20} /> : null}
            variant="contained"
          >
            {label}
          </Button>
        </DialogActions>
      </Dialog>
      <ConfirmationModal
        cancelLabel="Keep checking"
        confirmLabel="Discard"
        description="Nothing has been added yet."
        onClose={() => setAsking(null)}
        onConfirm={() => {
          setAsking(null);
          asking();
        }}
        open={Boolean(asking)}
        title="Discard this list?"
      />
    </>
  );
}
