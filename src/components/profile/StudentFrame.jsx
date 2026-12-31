// A student's page while their results are on the way: the real head, the grade's panel and the table's head (Phase 1.73,
// design part 8). The name and number stand there at once when a list knew them.
// Area: academics

import { Box, Button, Card } from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import PageHeader from '../common/PageHeader';
import { FrameTable, GreyLine, TextLine, TitleLine } from '../common/frame/Frame';
import { initialsOf } from '../classes/StudentTable';
import StudentNumber from '../../areas/organizations/StudentNumber';
import GradeRing from './GradeRing';

const COLUMNS = [
  { words: 'Type', width: 96, line: '70%' },
  { words: 'Assessment', width: '34%', line: '64%' },
  { words: 'Date', line: '50%' },
  { words: 'Mark', line: '54%' },
  { words: 'Actions', align: 'right', width: 200 },
];

/** @param {{ known?: { name?: string, studentId?: string } }} props - the student's row in a list that was open before */
export default function StudentFrame({ known }) {
  return (
    <Box>
      <PageHeader
        actions={
          <Button className="mst-ai" disabled startIcon={<AutoAwesomeIcon />} variant="contained">
            Analytics with AI
          </Button>
        }
        breadcrumbs={[
          { label: 'Classes', to: '/classes' },
          { label: 'Students', to: '/students' },
          { label: known?.name || 'Student' },
        ]}
        leading={
          <span aria-hidden="true" className="mst-avatar" data-size="lg">
            {known?.name ? initialsOf(known.name) : ''}
          </span>
        }
        subtitle={known ? <StudentNumber student={known} /> : <TextLine width={90} />}
        title={known?.name || <TitleLine words="Loading the student" />}
      />
      <section aria-label="Grades" className="mst-g1 mst-rim mst-profile-hero">
        <GradeRing value={null} />
        <div className="mst-profile-hero-text">
          <div className="mst-profile-hero-label">Overall grade</div>
          <div className="mst-profile-hero-note">Weighted by points across every graded quiz and exam.</div>
          <div className="mst-profile-hero-avg">
            Overall average <strong>—</strong>
          </div>
        </div>
        <div className="mst-minis mst-profile-minis">
          {['Graded', 'Waiting for you', 'Absent'].map((label) => (
            <div className="mst-mini" key={label}>
              <span className="mst-mini-value">—</span>
              <span className="mst-mini-label">{label}</span>
            </div>
          ))}
        </div>
      </section>
      <Card className="mst-rim mst-class-section">
        <div className="mst-card-head">
          <GreyLine height={16} width={140} />
        </div>
        <FrameTable card={false} columns={COLUMNS} label="Assessments" />
      </Card>
    </Box>
  );
}
