// The organisation's MUI theme (Phase 1.61, SOT-6, design §6): the teacher theme with only the primary colour changed to
// the organisation's accent for each mode, so buttons, links and focus rings match the CSS tokens. Pure, so it is tested.
// Area: platform

import { createTheme } from '@mui/material/styles';

/** The accent-solid of design §6 for each mode (white text on it is 6.2:1 in light and 5.5:1 in dark). */
export const ORG_PRIMARY = { light: '#2b5fb3', dark: '#3a64c8' };

/**
 * Nested under the teacher theme (MUI v5 theme nesting): `outer` is the theme above. Its options go through createTheme
 * again with a new `primary`, so primary.light, dark and contrastText are worked out for it; `outer` is not edited.
 */
export function orgTheme(outer) {
  const mode = outer.palette.mode === 'dark' ? 'dark' : 'light';
  return createTheme({ ...outer, palette: { ...outer.palette, primary: { main: ORG_PRIMARY[mode] } } });
}
