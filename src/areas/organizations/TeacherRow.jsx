// One teacher in the admin's table (Phase 1.52 S4.3; design §3.6): the name as a link with the email under it, the Role select
// (or the Former member chip for one who is gone), the counts here, and ⋯. The row opens the pop-up; the select and ⋯ don't.
// Area: organizations

import { Chip, IconButton, MenuItem, Select, TableCell, TableRow, Tooltip } from '@mui/material';
import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded';
import { CREDITS } from '../settings/creditWords';
import { aiLine, creditLine, factsLine, figure, isFormer } from './teacherRules';
import { ORG, TEACHERS } from './orgWords';
import '../settings/credits.css';

// The Role select: the last admin's own is off, with its reason as a tooltip.
function RoleSelect({ member, locked, saving, onChange }) {
  const select = (
    <Select
      className="mst-org-role"
      disabled={locked || saving}
      inputProps={{ 'aria-label': ORG.roleOf(member.name) }}
      onChange={(event) => onChange(member, event.target.value)}
      size="small"
      value={member.role}
    >
      <MenuItem value="admin">{ORG.roleAdmin}</MenuItem>
      <MenuItem value="member">{ORG.roleMember}</MenuItem>
    </Select>
  );
  return locked ? (
    <Tooltip title={ORG.onlyAdmin}>
      <span>{select}</span>
    </Tooltip>
  ) : (
    select
  );
}

// A click on a control inside the row is that control's, never the row's.
const CONTROLS = 'button, a, input, [role="combobox"], [role="listbox"], [role="menu"], .MuiSelect-root';

/**
 * `row` is teacherRules' teacherRows row; `locked` and `saving` are the Role select's states; onRole(row, role),
 * onMenu(anchor, row) for ⋯ and onOpen(row) for the pop-up.
 */
export default function TeacherRow({ row, locked, saving, onRole, onMenu, onOpen, credit = null }) {
  const former = isFormer(row);
  const known = row.classes !== null;
  return (
    <TableRow
      className={former ? 'mst-org-former' : undefined}
      data-mst="teacher-row"
      hover
      onClick={(event) => {
        if (!event.target.closest(CONTROLS)) onOpen(row);
      }}
    >
      <TableCell component="th" data-label="Teacher" scope="row">
        <span className="mst-org-who">
          <span className="mst-org-name-line">
            <button
              aria-label={TEACHERS.open(row.name)}
              className="mst-org-name"
              data-mst="teacher-name"
              onClick={() => onOpen(row)}
              type="button"
            >
              {row.name}
            </button>
            {row.isYou ? <span className="mst-org-you">{ORG.you}</span> : null}
          </span>
          <span className="mst-org-email">{row.email}</span>
        </span>
      </TableCell>
      <TableCell data-label={ORG.role}>
        {former ? (
          <Chip className="mst-org-former-chip" label={TEACHERS.former} size="small" />
        ) : (
          <RoleSelect locked={locked} member={row} onChange={onRole} saving={saving} />
        )}
      </TableCell>
      {[row.classes, row.pupils, row.quizzes, row.assessments, ...(credit ? [] : [row.aiCalls])].map((value, index) => (
        <TableCell className="mst-org-num" key={index} sx={{ textAlign: 'right' }}>
          {figure(value)}
        </TableCell>
      ))}
      {credit ? (
        <TableCell className="mst-org-num" data-mst="teacher-credits" sx={{ textAlign: 'right' }}>
          {credit.cell.text}
          {credit.cell.low ? <span className="mst-org-low">{CREDITS.runningLowTail}</span> : null}
        </TableCell>
      ) : null}
      <TableCell align="right" className="mst-row-actions" data-label="Actions">
        {row.isYou || former ? null : (
          <IconButton
            aria-haspopup="menu"
            aria-label={ORG.actionsFor(row.name)}
            onClick={(event) => onMenu(event.currentTarget, row)}
          >
            <MoreHorizRounded fontSize="small" />
          </IconButton>
        )}
      </TableCell>
      <TableCell className="mst-org-facts" data-label="Facts">
        {known ? (
          <>
            <span>{factsLine(row)}</span>
            <span>{credit ? creditLine(credit.title, credit.cell) : aiLine(row)}</span>
          </>
        ) : null}
      </TableCell>
    </TableRow>
  );
}
