// A quiz row's title and its tags (Phase 1.47 R14; design.md §3.10): the title, the quiet "Shared" chip of a shared quiz, then up
// to 2 tag chips in the room left and "+3" for the rest. A title too long for them drops its chips into "+n", so it's never cut.
// Area: quizzes

import { Link as RouterLink } from 'react-router-dom';
import { Box, Chip, Link, Tooltip } from '@mui/material';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import { font } from '../../../theme/tokens';
import { TITLE_GAP, tagsThatFit } from './rows';
import { LIBRARY } from './words';

const ellipsis = { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
const CHIP_MAX = 112; // a long tag's chip is cut at this width
const CHIP_EDGES = 20; // a chip's label padding (9 px a side) and its border
const CHIP_ICON = 18; // an icon in a chip: 14 px, and its margins

// The width a line takes in a font, measured on a canvas; without one, an estimate from its length.
let canvas;
function textWidth(text, style) {
  if (canvas === undefined) canvas = typeof document === 'undefined' ? null : document.createElement('canvas');
  const context = canvas?.getContext('2d');
  if (!context) return text.length * 8;
  context.font = `${style} ${font}`;
  return Math.ceil(context.measureText(text).width) + 1;
}

// The title's tooltip: the whole title, which a narrow column cuts, then the description when there is one (§11.6).
const titleTip = (title, description) => (
  <>
    <Box component="span" sx={{ display: 'block', fontWeight: 600 }}>
      {title}
    </Box>
    {description ? (
      <Box component="span" sx={{ display: 'block', mt: 0.5 }}>
        {description}
      </Box>
    ) : null}
  </>
);

// title, description, tags: the row's; to: the page the title opens; room: the Quiz cell's inside width in px;
// max: the most chips shown (0 on a phone, where tags don't show); badge: { label, tip } for the Shared chip, if any.
export default function TagChips({ title, description, tags: given, to, room, max, badge }) {
  const tags = max && given?.length ? given : [];
  const widths = tags.map((tag) => Math.min(CHIP_MAX, textWidth(tag.name, '600 12px') + CHIP_EDGES));
  const badgeRoom = badge ? textWidth(badge.label, '600 12px') + CHIP_EDGES + CHIP_ICON + TITLE_GAP : 0; // chip and gap
  const shown = tags.length
    ? tagsThatFit({ title: textWidth(title, '600 14px') + badgeRoom, tags: widths, room, max })
    : 0;
  const rest = tags.slice(shown);
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
      <Tooltip title={titleTip(title, description)} placement="bottom-start">
        <Link
          component={RouterLink}
          to={to}
          underline="hover"
          sx={{ ...ellipsis, flex: '0 1 auto', color: 'var(--mst-ink)', fontWeight: 600 }}
        >
          {title}
        </Link>
      </Tooltip>
      {badge ? (
        <Tooltip title={badge.tip}>
          <Chip
            icon={<PeopleAltOutlined />}
            label={badge.label}
            size="small"
            variant="outlined"
            data-mst="shared-chip"
            sx={{ flex: 'none' }}
          />
        </Tooltip>
      ) : null}
      {shown || rest.length ? (
        <Box sx={{ display: 'flex', gap: 0.5, flex: 'none' }}>
          {tags.slice(0, shown).map((tag) => (
            <Chip key={tag.id} label={tag.name} size="small" variant="outlined" sx={{ maxWidth: CHIP_MAX }} />
          ))}
          {rest.length ? (
            <Tooltip title={rest.map((tag) => tag.name).join(', ')}>
              <Chip label={LIBRARY.moreTags(rest.length)} size="small" variant="outlined" />
            </Tooltip>
          ) : null}
        </Box>
      ) : null}
    </Box>
  );
}
