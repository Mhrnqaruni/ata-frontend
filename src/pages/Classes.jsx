// The teacher's classes as a grid of cards, with Create a class (with or without class lists), and a Student groups
// tab. Student list opens every student at /students (#409, #451); the old ?view=students address goes there.
// Area: academics

import { useTeacherData } from '../hooks/useTeacherData';
import QueryNotice from '../components/common/QueryNotice';
import TagsPanel from '../components/tags/TagsPanel';

// --- Core React Imports ---
import React, { useState, useEffect, useCallback } from 'react';
import AddCard from '../components/common/AddCard';
import { Link as RouterLink, Navigate, useNavigate, useSearchParams } from 'react-router-dom';

// --- MUI Component Imports ---
import { Box, Button, Skeleton, Alert, AlertTitle, Tabs, Tab } from '@mui/material';
import SchoolOutlined from '@mui/icons-material/SchoolOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';

// --- Custom Component Imports ---
import ClassCard from '../components/classes/ClassCard';
import AddClassModal from '../components/classes/AddClassModal';
import BringButton from '../areas/space_moves/BringButton';
import { OFFER } from '../areas/space_moves/offerWords';
import { useOffer } from '../areas/space_moves/queries';

import PageHeader from '../components/common/PageHeader';
import EmptyState from '../components/common/EmptyState';

// Each tab's header (design §3.2). The tab follows the address's ?view=, not its place, so group links keep working.
const VIEWS = {
  classes: { title: 'Classes', subtitle: "Your rosters, grades and each student's progress." },
  tags: {
    title: 'Student groups',
    subtitle: "Private groups of students across your classes. Groups don't change AI grading.",
  },
};

// --- Sub-Component for the Empty State ---
/**
 * The main dashboard page for the "Your Classes" feature. This is the final,
 * robust version with all bug fixes and defensive checks.
 */
const Classes = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get('view') === 'tags' ? 'tags' : 'classes';
  const [newTagRequest, setNewTagRequest] = useState(0);
  const classesQuery = useTeacherData('classes');
  const classes = classesQuery.data || [];
  const { waiting, offer } = useOffer();
  const isLoading = classesQuery.isPending || (classes.length === 0 && waiting);
  const bringing = classes.length === 0 && offer?.kind === 'bring'; // their classes are in Personal: that comes first
  const error = classesQuery.data === undefined && classesQuery.error;
  const [isModalOpen, setIsModalOpen] = useState(false);

  // An old bookmark of the Students tab opens the Students page, before this page paints (#409).
  if (searchParams.get('view') === 'students') return <Navigate replace to="/students" />;

  const handleOpenModal = () => setIsModalOpen(true);
  const handleCloseModal = () => setIsModalOpen(false);

  // The new class's page opens with its notice (design §3.6).
  const handleCreated = (made, notice) => {
    setIsModalOpen(false);
    navigate(`/classes/${made.id}`, { state: { notice } });
  };

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="mst-grid mst-grid-auto">
          {Array.from(new Array(3)).map((_, index) => (
            <Skeleton height={168} key={index} variant="rectangular" />
          ))}
        </div>
      );
    }
    if (error) {
      return null;
    }
    if (!Array.isArray(classes)) {
      return <Alert severity="warning">Could not display class data due to an unexpected format.</Alert>;
    }
    if (bringing) {
      return (
        <EmptyState
          action={<BringButton variant="contained" />}
          icon={<SchoolOutlined />}
          title={OFFER.inPersonal(offer)}
        >
          {offer.what === 'classes' ? OFFER.withStudents(offer) : OFFER.withResults(offer)}
        </EmptyState>
      );
    }
    if (classes.length === 0) {
      return (
        <EmptyState
          action={
            <Button
              data-mst="create-class-open"
              onClick={handleOpenModal}
              startIcon={<AddOutlined />}
              variant="contained"
            >
              Create class
            </Button>
          }
          icon={<SchoolOutlined />}
          title="Create your first class"
        >
          Give it a name, and drop in a class list if you have one.
        </EmptyState>
      );
    }
    return (
      <div className="mst-grid mst-grid-auto">
        {classes.map((classItem) => (
          <ClassCard key={classItem.id} classData={classItem} />
        ))}
        <AddCard hint="With or without a class list" label="Create a class" onClick={handleOpenModal} />
      </div>
    );
  };

  return (
    <>
      <Box>
        <PageHeader
          actions={
            <>
              {/* Student list is on both tabs, as a link; only the main action follows the tab (#451) */}
              <Button component={RouterLink} startIcon={<PeopleAltOutlined />} to="/students" variant="outlined">
                Student list
              </Button>
              <Button
                onClick={view === 'tags' ? () => setNewTagRequest((value) => value + 1) : handleOpenModal}
                startIcon={<AddOutlined />}
                variant={bringing && view === 'classes' ? 'outlined' : 'contained'}
              >
                {view === 'tags' ? 'New group' : 'Create class'}
              </Button>
            </>
          }
          subtitle={VIEWS[view].subtitle}
          title={VIEWS[view].title}
        />
        {/* The pills scroll in their own row if they ever don't fit, so the page never scrolls sideways. */}
        <Tabs
          value={view}
          onChange={(_, next) => setSearchParams(next === 'classes' ? {} : { view: next })}
          aria-label="Classes and student groups"
          scrollButtons={false}
          variant="scrollable"
          sx={{ mb: 2 }}
        >
          <Tab label="Classes" value="classes" />
          <Tab label="Student groups" value="tags" />
        </Tabs>
        {view === 'classes' ? (
          <>
            <QueryNotice query={classesQuery} label="classes" />
            {renderContent()}
          </>
        ) : (
          <TagsPanel newRequest={newTagRequest} />
        )}
      </Box>

      <AddClassModal open={isModalOpen} onClose={handleCloseModal} onCreated={handleCreated} />
    </>
  );
};

export default Classes;
