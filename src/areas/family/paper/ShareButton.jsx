// "Share or print": the small button of a page that has a paper (Phase 1.71's follow-up, C9 and K6).
// Area: family

import IosShareRounded from '@mui/icons-material/IosShareRounded';
import { Quiet } from '../ui/parts';

export default function ShareButton({ onClick }) {
  return (
    <Quiet icon={IosShareRounded} onClick={onClick} data-mst="share-or-print">
      Share or print
    </Quiet>
  );
}
