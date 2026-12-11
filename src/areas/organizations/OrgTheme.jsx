// The organisation's look for the teacher shell (Phase 1.61, SOT-6): in an organisation, a nested MUI theme with the school's
// accent, and the CSS tokens that go with it. It wraps everything the space provider holds, dialogs and terms gate too.
// Area: organizations

import { useMemo } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import '../../theme/org-theme.css';
import { orgTheme } from '../../theme/orgTheme';
import { useSpace } from './SpaceProvider';

const unchanged = (outer) => outer;

/** Personal keeps today's theme exactly: the same provider stays in place (nothing remounts on a switch) and changes nothing. */
export default function OrgTheme({ children }) {
  const inOrganisation = Boolean(useSpace()?.space?.id);
  const theme = useMemo(() => (inOrganisation ? orgTheme : unchanged), [inOrganisation]);
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
}
