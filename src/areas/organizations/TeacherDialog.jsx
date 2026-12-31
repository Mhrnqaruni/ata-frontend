// The teacher pop-up (Phase 1.52 S4.3; design §3.7): a read-only dialog for an admin, 760 px wide and full screen on a phone,
// with the teacher's name and a line under it, four pill tabs (Overview, Students, Quizzes, Assessments) and a Close button.
// Area: organizations

import { useId, useState } from 'react';
import { Dialog, DialogContent, IconButton, Tab, Tabs, useMediaQuery } from '@mui/material';
import CloseRounded from '@mui/icons-material/CloseRounded';
import { initialsOf } from './monogram';
import { POPUP } from './orgWords';
import { TeacherAssessments, TeacherOverview, TeacherPupils, TeacherQuizzes } from './TeacherTabs';
import { headerLine } from './teacherRules';
import './organization.css';

const TABS = [
  ['overview', POPUP.overview, TeacherOverview],
  ['pupils', POPUP.pupils, TeacherPupils],
  ['quizzes', POPUP.quizzes, TeacherQuizzes],
  ['assessments', POPUP.assessments, TeacherAssessments],
];

/** `teacher` is a table row ({ id, name, email, role, status, joinedAt }); `organization` is { id, name }. */
export default function TeacherDialog({ organization, teacher, onClose }) {
  const id = useId();
  const [tab, setTab] = useState('overview');
  const phone = useMediaQuery('(max-width:599px)');
  const Body = TABS.find(([value]) => value === tab)[2];
  return (
    <Dialog
      aria-labelledby={`${id}-name`}
      className="mst-org-sheet mst-org-popup"
      fullScreen={phone}
      onClose={onClose}
      open
      PaperProps={{ 'data-mst': 'teacher-popup' }}
    >
      <div className="mst-org-popup-head">
        <span aria-hidden="true" className="mst-avatar">
          {initialsOf(teacher.name) || '?'}
        </span>
        <div className="mst-org-popup-who">
          <h2 id={`${id}-name`}>{teacher.name}</h2>
          <p>{headerLine(teacher)}</p>
        </div>
        <IconButton
          aria-label={POPUP.close}
          className="mst-org-popup-close"
          data-mst="teacher-popup-close"
          onClick={onClose}
        >
          <CloseRounded sx={{ fontSize: 20 }} />
        </IconButton>
      </div>
      <Tabs aria-label={POPUP.tabs} className="mst-org-popup-tabs" onChange={(_, next) => setTab(next)} value={tab}>
        {TABS.map(([value, label]) => (
          <Tab data-mst={`teacher-tab-${value}`} key={value} label={label} value={value} />
        ))}
      </Tabs>
      <DialogContent className="mst-org-popup-body">
        <Body organization={organization} teacher={teacher} />
      </DialogContent>
    </Dialog>
  );
}
