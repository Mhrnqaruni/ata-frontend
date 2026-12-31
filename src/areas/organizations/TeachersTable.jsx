// The admin's Teachers table (Phase 1.51 design §3.4; Phase 1.52 design §3.6): each teacher, current ones first and former ones
// last, with their counts here and a Role select; a row opens the teacher's pop-up. A change to Admin applies at once.
// Area: organizations

import { useMemo, useState } from 'react';
import { Card, Menu, MenuItem, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import { useSnackbar } from '../../hooks/useSnackbar';
import { changeRole, codeOf, refreshOrganization, removeMember } from '../../services/organizationService';
import { usePlanMe } from '../settings/queries';
import OrgConfirm from './OrgConfirm';
import { makeMemberLine, roleLocked } from './orgRules';
import { CONFIRM, ORG, TEACHERS, codeWords } from './orgWords';
import TeacherDialog from './TeacherDialog';
import { useLastDays, useOrgUsage } from './queries';
import TeacherRow from './TeacherRow';
import { creditColumn, isFormer, teacherRows } from './teacherRules';
import '../../components/common/responsive-table.css';
import './organization.css';

/**
 * `organization` is { id, name }; `members` is the admin view's list and `teachers` the teachers read (null while it loads
 * or if it failed: the table then shows the members with no counts).
 */
export default function TeachersTable({ organization, members, teachers }) {
  const { showSnackbar } = useSnackbar();
  const [confirm, setConfirm] = useState(null); // { kind: 'demote' | 'remove', member }
  const [menu, setMenu] = useState(null); // { anchor, member }: the row menu
  const [saving, setSaving] = useState(null); // the member whose role is being made Admin
  const [open, setOpen] = useState(null); // the teacher whose pop-up is open
  const rows = useMemo(() => teacherRows(teachers, members), [teachers, members]);
  const current = useMemo(() => rows.filter((row) => !isFormer(row)), [rows]);
  // While credits are on, the last column is each teacher's credits (read here, as the teacher pop-up reads its stat).
  const { me, launched } = usePlanMe({ spaceId: organization.id });
  const usage = useOrgUsage(organization.id, launched).data;
  const credits = useMemo(() => creditColumn(me, usage), [me, usage]);
  const lastDays = useLastDays(organization.id, true).data; // read with the page, so the window has it at once

  async function promote(member) {
    setSaving(member.id);
    try {
      await changeRole(organization.id, member.id, 'admin');
      await refreshOrganization();
      showSnackbar(ORG.nowAdmin(member.name), 'success');
    } catch (failure) {
      showSnackbar(codeWords(codeOf(failure), organization.name), 'error');
      void refreshOrganization();
    } finally {
      setSaving(null);
    }
  }

  const onRole = (member, role) => (role === 'admin' ? promote(member) : setConfirm({ kind: 'demote', member }));
  const { kind, member: target } = confirm || {};

  return (
    <Card className="mst-rim">
      <TableContainer>
        <Table aria-label={ORG.teachers} className="mst-responsive-table mst-table mst-org-table mst-org-teachers">
          <TableHead>
            <TableRow>
              <TableCell>{TEACHERS.teacher}</TableCell>
              <TableCell sx={{ width: 136 }}>{ORG.role}</TableCell>
              <TableCell className="mst-org-num" sx={{ width: 100, textAlign: 'right' }}>
                {TEACHERS.classes}
              </TableCell>
              <TableCell className="mst-org-num" sx={{ width: 104, textAlign: 'right' }}>
                {TEACHERS.pupils}
              </TableCell>
              <TableCell className="mst-org-num" sx={{ width: 100, textAlign: 'right' }}>
                {TEACHERS.quizzes}
              </TableCell>
              <TableCell className="mst-org-num" sx={{ width: 140, textAlign: 'right' }}>
                {TEACHERS.assessments}
              </TableCell>
              <TableCell className="mst-org-num" sx={{ width: 184, textAlign: 'right' }}>
                {credits ? credits.title : TEACHERS.ai}
              </TableCell>
              <TableCell sx={{ width: 56 }} />
              <TableCell className="mst-org-facts-head" />
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TeacherRow
                key={row.id}
                locked={roleLocked(row, current)}
                onMenu={(anchor, member) => setMenu({ anchor, member })}
                onOpen={setOpen}
                onRole={onRole}
                credit={
                  credits
                    ? { title: credits.title, cell: credits.cells.get(row.id) ?? { text: '—', low: false } }
                    : null
                }
                row={row}
                saving={saving === row.id}
              />
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Menu anchorEl={menu?.anchor} onClose={() => setMenu(null)} open={Boolean(menu)}>
        <MenuItem
          data-mst="remove-teacher"
          onClick={() => {
            setConfirm({ kind: 'remove', member: menu.member });
            setMenu(null);
          }}
          sx={{ color: 'var(--mst-bad-ink)' }}
        >
          {ORG.removeTeacher}
        </MenuItem>
      </Menu>
      {kind === 'remove' ? (
        <OrgConfirm
          confirmLabel={CONFIRM.remove}
          line={CONFIRM.removeLine(organization.name, lastDays?.[target.id])}
          onClose={() => setConfirm(null)}
          orgName={organization.name}
          run={async () => {
            await removeMember(organization.id, target.id);
            await refreshOrganization();
            showSnackbar(CONFIRM.removed(target.name), 'success');
          }}
          title={CONFIRM.removeTitle(target.name)}
        />
      ) : null}
      {kind === 'demote' ? (
        <OrgConfirm
          confirmLabel={CONFIRM.makeMember}
          destructive={false}
          line={makeMemberLine(target, organization.name)}
          onClose={() => setConfirm(null)}
          orgName={organization.name}
          run={async () => {
            await changeRole(organization.id, target.id, 'member');
            await refreshOrganization();
            showSnackbar(ORG.nowMember(target.name), 'success');
          }}
          title={target.isYou ? CONFIRM.makeSelfTitle : CONFIRM.makeMemberTitle(target.name)}
        />
      ) : null}
      {open ? <TeacherDialog onClose={() => setOpen(null)} organization={organization} teacher={open} /> : null}
    </Card>
  );
}
