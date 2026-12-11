// The loading skeleton of the organisation's Settings sections and of the /organisation redirect: three bars.
// Area: organizations

import { Skeleton } from '@mui/material';
import './organization.css';

export default function OrgLoading() {
  return (
    <div aria-busy="true" className="mst-org-loading">
      <Skeleton height={56} />
      <Skeleton height={56} />
      <Skeleton height={56} />
    </div>
  );
}
