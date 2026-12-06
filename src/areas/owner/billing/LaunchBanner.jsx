// "Plans aren't launched yet": the banner every billing page shows while plans are dormant (SOT-20.1, SOT-21.1). Every
// answer of the billing API says `launched`; the banner shows only when it is false, and points to Plan settings.
// Area: owner

import { Link } from 'react-router-dom';
import { Alert, AlertTitle, Button } from '@mui/material';
import { DORMANT } from './billingWords';

export default function LaunchBanner({ launched, settings = true }) {
  if (launched !== false) return null;
  const action = settings ? (
    <Button color="inherit" component={Link} size="small" to="/owner/plan-settings">
      {DORMANT.link}
    </Button>
  ) : null;
  return (
    <Alert action={action} className="owner-banner" data-mst="owner-dormant" severity="info">
      <AlertTitle>{DORMANT.title}</AlertTitle>
      {DORMANT.text}
    </Alert>
  );
}
