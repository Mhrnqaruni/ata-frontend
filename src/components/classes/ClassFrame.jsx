// The class page while the class is on its way: its real head, the three figures with their words, and the roster's head
// (Phase 1.73, design part 8). What the list of classes knew already stands there at once.
// Area: academics

import { Box, Button } from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import FunctionsOutlined from '@mui/icons-material/FunctionsOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import PersonAddOutlined from '@mui/icons-material/PersonAddOutlined';
import PageHeader from '../common/PageHeader';
import InfoCard from '../home/InfoCard';
import SelectionBar from '../common/SelectionBar';
import { FrameTable, TitleLine } from '../common/frame/Frame';
import { REMOVAL } from './removalWords.js';

const COLUMNS = [
  { className: 'mst-select-cell', width: 48 }, // the boxes, as in the roster
  { words: 'Student', width: '42%', line: '46%' },
  { words: 'Student ID', line: '50%' },
  { words: 'Overall grade', line: '60%' },
  { words: 'Actions', align: 'right', width: 196 },
];

// The row "Select all" at rest, so the table stands where it will stay.
const NOBODY = { chosen: [], all: false, some: false, toggleAll() {}, clear() {} };

/** @param {{ known?: { name?: string, description?: string, studentCount?: number } }} props - the class's row in the list */
export default function ClassFrame({ known }) {
  return (
    <Box>
      <PageHeader
        actions={
          <>
            <Button disabled startIcon={<PersonAddOutlined />} variant="contained">
              Add students
            </Button>
            <Button className="mst-ai" disabled startIcon={<AutoAwesomeIcon />} variant="contained">
              Analytics with AI
            </Button>
          </>
        }
        breadcrumbs={[{ label: 'Classes', to: '/classes' }, { label: known?.name || 'Class' }]}
        subtitle={known?.description || undefined}
        titleAdornment={<Box aria-hidden="true" sx={{ height: 40, width: 40 }} />} // the options' button comes here
        title={known?.name || <TitleLine words="Loading the class" />}
      />
      <div className="mst-grid mst-grid-3">
        <InfoCard icon={<PeopleAltOutlined />} title="Students" value={known?.studentCount ?? '—'} />
        <InfoCard icon={<FunctionsOutlined />} title="Class grade" value="—" />
        <InfoCard icon={<FactCheckOutlined />} title="Assessments graded" tone="ok" value="—" />
      </div>
      <Box inert="">
        <SelectionBar selection={NOBODY} sx={{ mt: 3, mb: 1 }} words={REMOVAL} />
      </Box>
      <FrameTable className="mst-select-table mst-sortable-table" columns={COLUMNS} label="Student roster" />
    </Box>
  );
}
