// "Your privacy" on a member's organisation page (Phase 1.52 S4.2; design §3.5): who in the organisation sees what of
// them, in two rows, each starting with its subject in semibold (the admins' row also says Personal is never seen).
// Area: organizations

import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import { PRIVACY } from './orgWords';
import './organization.css';

/** The member page's privacy rows; the words are the same for every organisation. */
export default function YourPrivacy() {
  const rows = [
    [AdminPanelSettingsOutlined, PRIVACY.admins],
    [PeopleAltOutlined, PRIVACY.teachers],
  ];
  return (
    <section className="mst-org-section" data-mst="your-privacy">
      <h2 className="mst-card-title">{PRIVACY.title}</h2>
      <ul className="mst-g1 mst-rim mst-org-privacy">
        {rows.map(([Icon, { subject, rest }]) => (
          <li key={subject}>
            <Icon aria-hidden="true" />
            <span>
              <strong>{subject}</strong>
              {rest}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
