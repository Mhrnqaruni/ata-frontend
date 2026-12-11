// Plan settings' working part: the form, and the save. Save first asks the server what it would record and who a lower
// amount affects (SOT-3), then the confirmation shows those lines, with a required reason (design §3.2, SOT-9).
// Area: owner

import { useState } from 'react';
import { Alert, Button } from '@mui/material';
import { useSnackbar } from '../../../hooks/useSnackbar';
import { usePreviewSettings, useSaveSettings } from '../ownerQueries';
import ReasonDialog from './ReasonDialog';
import SettingsForm from './SettingsForm';
import { settingsConfirmation } from './changeWords';
import { checkProblem, settingsAsked, settingsToForm, validateSettings } from './settingsRules';
import { fromLondonField, ukTime } from './ukTime';
import './creditSettings.css';

// What saving does to the launch, when it is part of the change; nothing otherwise.
function launchSentence(form, before) {
  if (form.launchNow) return 'Plans launch as soon as you save: teachers see their plans, and limits start.';
  if (form.launch === before.launch) return '';
  if (!form.launch) return 'The launch date is cleared: plans stay dormant.';
  return `Plans launch on ${ukTime(fromLondonField(form.launch))} (UK time). Until then nothing changes for anyone.`;
}

// Every line, before → after, each with what it does under it: the warn part first, then the plain rest. The dialog's
// body scrolls when they don't fit (design §3.2).
function Confirmation({ blocks, sentence }) {
  return (
    <div className="owner-confirm">
      {blocks.map((block, index) => (
        <div className="owner-confirm-block" key={`${index}:${block.line}`}>
          <p className="owner-confirm-line">{block.line}</p>
          {block.notes.map((note) => (
            <p className="owner-confirm-note" key={`${note.warn}${note.text}`}>
              {note.warn ? <span className="owner-confirm-warn">{note.warn}</span> : null}
              {note.text}
            </p>
          ))}
        </div>
      ))}
      {sentence ? <p className="owner-dialog-line">{sentence}</p> : null}
    </div>
  );
}

export default function SettingsEditor({ settings }) {
  const { showSnackbar } = useSnackbar();
  const before = settingsToForm(settings);
  const [form, setForm] = useState(before);
  const [reviewing, setReviewing] = useState(null); // { asked, blocks } while the confirmation is open
  const [problem, setProblem] = useState(''); // a refusal or a failed check, above Save as on Edit plan
  const preview = usePreviewSettings();
  const save = useSaveSettings();
  const errors = validateSettings(form, settings);
  const asked = settingsAsked(form, settings);
  const canSave = Object.keys(asked).length > 0 && Object.keys(errors).length === 0;

  async function review(event) {
    event.preventDefault();
    if (!canSave || preview.isPending) return;
    setProblem('');
    try {
      const answer = await preview.mutateAsync({ body: asked });
      setReviewing({ asked, blocks: settingsConfirmation(answer, settings?.plans_launch_at) });
    } catch (failure) {
      setProblem(checkProblem(failure));
    }
  }

  // The save sends exactly what was checked, with the reason.
  async function confirm(reason) {
    await save.mutateAsync({ body: { ...reviewing.asked, reason } });
    setReviewing(null);
    showSnackbar('Plan settings saved.', 'success');
  }

  const edit = (next) => {
    setForm(next);
    setProblem('');
  };
  return (
    <>
      <form noValidate onSubmit={review}>
        <SettingsForm errors={errors} form={form} onChange={edit} settings={settings} />
        {problem ? <Alert severity="error">{problem}</Alert> : null}
        <div className="owner-form-actions mst-g1 mst-rim">
          <Button
            data-mst="owner-settings-save"
            disabled={!canSave || preview.isPending}
            type="submit"
            variant="contained"
          >
            {preview.isPending ? 'Checking…' : 'Save changes'}
          </Button>
        </div>
      </form>
      {reviewing ? (
        <ReasonDialog
          intro={<Confirmation blocks={reviewing.blocks} sentence={launchSentence(form, before)} />}
          onClose={() => setReviewing(null)}
          onSubmit={confirm}
          title="Save plan settings?"
          verb="Save changes"
        />
      ) : null}
    </>
  );
}
