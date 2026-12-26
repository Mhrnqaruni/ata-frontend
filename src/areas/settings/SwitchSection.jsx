// Settings → Switch to parent (Phase 1.71, design A10): the one place where the school side leads to the parent side.
// Area: settings

import { Button } from '@mui/material';
import useSideSwitch from '../../components/common/useSideSwitch';
import { SWITCH } from './words';
import './settings.css';

export default function SwitchSection() {
  const switchTo = useSideSwitch();
  return (
    <div className="mst-set-stack" data-mst="settings-switch">
      <section className="mst-g1 mst-rim mst-set-card mst-set-switch">
        <p>{SWITCH.text}</p>
        <Button data-mst="switch-to-parent" onClick={() => switchTo('parent')} variant="contained">
          {SWITCH.button}
        </Button>
      </section>
    </div>
  );
}
