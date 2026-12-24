// "Share or print" at the top right of a page that has a paper (Phase 1.71's follow-up, C9).
// Area: family

import IosShareRounded from '@mui/icons-material/IosShareRounded';
import './share.css';

export default function ShareButton({ onClick }) {
  return (
    <button type="button" className="pa-share" onClick={onClick} data-mst="share-or-print">
      <IosShareRounded aria-hidden />
      <span>Share or print</span>
    </button>
  );
}
