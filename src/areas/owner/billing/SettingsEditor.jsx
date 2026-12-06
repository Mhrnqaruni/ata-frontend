// Plan settings' working part: the form, and the save, which sends only what changed with a required reason (SOT-9).
// Settings make no plan version, and the dialog says what the save does, so a launch is never a surprise.
// Area: owner

import { useState } from 'react';
import { Button } from '@mui/material';
import { useSnackbar } from '../../../hooks/useSnackbar';
import { useSaveSettings } from '../ownerQueries';
import ReasonDialog from './ReasonDialog';
import SettingsForm from './SettingsForm';
import { changedLabels, settingsToBody, settingsToForm, validateSettings } from './settingsRules';
import { fromLondonField, ukTime } from './ukTime';

// What saving does to the launch, when it is part of the change; nothing otherwise.
function launchSentence(form, before) {
  if (form.launchNow) return 'Plans launch as soon as you save: teachers see their plans, and limits start.';
  if (form.launch === before.launch) return '';
  if (!form.launch) return 'The launch date is cleared: plans stay dormant.';
  return `Plans launch on ${ukTime(fromLondonField(form.launch))} (UK time). Until then nothing changes for anyone.`;
}

export default function SettingsEditor({ settings }) {
  const { showSnackbar } = useSnackbar();
  const before = settingsToForm(settings);
  const [form, setForm] = useState(before);
  const [asking, setAsking] = useState(false);
  const save = useSaveSettings();
  const errors = validateSettings(form, settings);
  const labels = changedLabels(form, settings);
  const canSave = labels.length > 0 && Object.keys(errors).length === 0;

  async function confirm(reason) {
    await save.mutateAsync({ body: settingsToBody(form, settings, reason) });
    setAsking(false);
    showSnackbar('Plan settings saved.', 'success');
  }

  const sentence = launchSentence(form, before);
  return (
    <>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (canSave) setAsking(true);
        }}
      >
        <SettingsForm errors={errors} form={form} onChange={setForm} settings={settings} />
        <div className="owner-form-actions mst-g1 mst-rim">
          <Button data-mst="owner-settings-save" disabled={!canSave} type="submit" variant="contained">
            Save changes
          </Button>
        </div>
      </form>
      {asking ? (
        <ReasonDialog
          intro={
            <>
              <p className="owner-dialog-line">You&apos;re changing: {labels.join(', ')}.</p>
              {sentence ? <p className="owner-dialog-line">{sentence}</p> : null}
            </>
          }
          onClose={() => setAsking(false)}
          onSubmit={confirm}
          title="Save plan settings?"
          verb="Save changes"
        />
      ) : null}
    </>
  );
}
