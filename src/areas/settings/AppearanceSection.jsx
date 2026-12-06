// Settings → Appearance (design §3.6): two cards, Light and Dark, with the current one ticked. It is the same setting as
// the account menu's, so the choice is kept in this browser.
// Area: settings

import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import ChoiceCards from '../../components/common/ChoiceCards';
import { useThemeMode } from '../../hooks/useThemeMode';
import { APPEARANCE } from './words';
import './settings.css';

export default function AppearanceSection() {
  const { mode, toggleThemeMode } = useThemeMode();
  const options = [
    { value: 'light', label: APPEARANCE.light, description: APPEARANCE.lightHint, icon: <LightModeOutlined /> },
    { value: 'dark', label: APPEARANCE.dark, description: APPEARANCE.darkHint, icon: <DarkModeOutlined /> },
  ];
  return (
    <div className="mst-set-stack mst-set-appearance" data-mst="settings-appearance">
      <ChoiceCards
        columns={2}
        legend={APPEARANCE.label}
        name="appearance"
        onChange={(value) => {
          if (value !== mode) toggleThemeMode();
        }}
        options={options}
        value={mode}
      />
    </div>
  );
}
