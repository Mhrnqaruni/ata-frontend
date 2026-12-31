// One class's page: its stats and student roster, with Add students (from files or one by one), edit, export and
// remove (only the class goes; its students stay), ticks to remove students or delete them for good, and an AI chat.
// Area: academics

import AddStudentsDialog from '../components/classes/AddStudentsDialog';
import ClassFrame from '../components/classes/ClassFrame';
import { useKnownRow, useTeacherData } from '../hooks/useTeacherData';
import { useSelection } from '../hooks/useSelection';
import { useSpace } from '../areas/organizations/SpaceProvider';
import useSharedEdit from '../areas/organizations/useSharedEdit';
import QueryNotice from '../components/common/QueryNotice';
import RemoveStudentsDialog from '../components/classes/RemoveStudentsDialog';
import { REMOVAL, classRemovalWords, failureWords } from '../components/classes/removalWords.js';

// --- Core React & Router Imports ---
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link as RouterLink, useNavigate, useLocation } from 'react-router-dom';

// --- MUI Component Imports ---
import { Box, Button, Alert, AlertTitle, IconButton, Tooltip, Menu, MenuItem, ListItemIcon } from '@mui/material';

// --- Icon Imports ---
import PersonAddOutlined from '@mui/icons-material/PersonAddOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import FunctionsOutlined from '@mui/icons-material/FunctionsOutlined';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';

// --- Custom Component Imports ---
import InfoCard from '../components/home/InfoCard';
import StudentTable from '../components/classes/StudentTable';
import StudentModal from '../components/classes/StudentModal';
import ConfirmationModal from '../components/common/ConfirmationModal';
import ClassEditModal from '../components/classes/ClassEditModal';
import FloatingChatWindow from '../components/chatbot/FloatingChatWindow';
import { chatSubject, trackerMessage } from '../components/classes/trackerChat';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import PageHeader from '../components/common/PageHeader';

// --- Service Import ---
import classService from '../services/classService';
import { useSnackbar } from '../hooks/useSnackbar';

// The remove dialog's words (design §3.1): only the class goes, and its students stay with their results.
const removeClassWords = (count) =>
  count
    ? `Only the class goes. Its ${count} ${count === 1 ? 'student stays' : 'students stay'} in your Students list with all their results, and quizzes keep their results. You can't bring the class back.`
    : "Only the class goes. Quizzes keep their results. You can't bring the class back.";
const NO_STUDENTS = [];

/**
 * The "Class Details" page, with full advanced management capabilities.
 */
const ClassDetails = () => {
  // --- Hooks ---
  const { class_id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { showSnackbar } = useSnackbar();

  // --- State Management ---
  const classQuery = useTeacherData('class', class_id);
  const classData = classQuery.data;
  const known = useKnownRow('classes', class_id); // the list's row: its name stands there from the first moment
  const isLoading = classQuery.isPending;
  const error = classData === undefined && classQuery.error;
  const selection = useSelection(classData?.students || NO_STUDENTS, class_id); // another class starts with none
  const inOrganization = Boolean(useSpace()?.space?.id); // the class-removal words differ there (design §3.5a)
  const sharedEdit = useSharedEdit(); // a colleague's student, too: it asks before the change (Phase 1.58)

  // State organized by feature for clarity
  const [addOpen, setAddOpen] = useState(false);
  // What was just added, or the new class's notice from Create a class (design §3.6).
  const [notice, setNotice] = useState(() => location.state?.notice || null);
  const [studentModal, setStudentModal] = useState({
    open: false,
    mode: 'edit',
    data: null,
    state: { isLoading: false, error: null },
  });
  const [classEditModal, setClassEditModal] = useState({ open: false, state: { isLoading: false, error: null } });
  const [deleteConfirmation, setDeleteConfirmation] = useState({ open: false, type: null, data: null });
  const [deleting, setDeleting] = useState({ open: false, students: [], key: 0 }); // Delete for good (design §3.5b)
  const [menuAnchorEl, setMenuAnchorEl] = useState(null);

  // Chat state: the window holds the class's chat, or a student's from their tracker (D13)
  const [chatOpen, setChatOpen] = useState(false);
  const [autoSendMessage, setAutoSendMessage] = useState(null);
  const [chatStudent, setChatStudent] = useState(null);

  // The notice shows once: a refresh or a return to this page doesn't bring it back.
  useEffect(() => {
    if (location.state?.notice) navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);

  // --- Event Handlers ---
  const handleStudentsAdded = (words) => {
    setAddOpen(false);
    setNotice(words);
  };
  const handleOpenEditStudentModal = (student) =>
    setStudentModal({ open: true, mode: 'edit', data: student, state: { isLoading: false, error: null } });
  const handleStudentModalClose = () => setStudentModal((prev) => ({ ...prev, open: false }));

  const handleStudentModalSubmit = async (formData) => {
    setStudentModal((prev) => ({ ...prev, state: { isLoading: true, error: null } }));
    const send = (shared) => classService.updateStudent(class_id, studentModal.data.id, { ...formData, shared });
    try {
      await sharedEdit.save(studentModal.data.name, send);
      showSnackbar('Student updated.', 'success');
      handleStudentModalClose();
    } catch (err) {
      setStudentModal((prev) => ({ ...prev, state: { isLoading: false, error: err.message } }));
    }
  };

  // Closing keeps the dialog's words, so they don't change while it fades out.
  const handleCloseConfirmDelete = () => setDeleteConfirmation((prev) => ({ ...prev, open: false }));
  // One student (the row's icon) or the ticked ones leave the class and stay in the account (design §3.5a). The
  // dialog stays open while it works, so a double click sends one request, and shows a failure itself.
  const openRemoveStudents = (students) =>
    setDeleteConfirmation({ open: true, type: 'students', data: students, busy: false, error: '' });
  const handleRemoveStudents = async () => {
    const students = deleteConfirmation.data;
    setDeleteConfirmation((prev) => ({ ...prev, busy: true, error: '' }));
    try {
      if (students.length === 1) await classService.removeStudent(class_id, students[0].id);
      else
        await classService.removeStudents(
          class_id,
          students.map((student) => student.id)
        );
      showSnackbar(REMOVAL.removed(students.length, classData.name), 'success');
      selection.clear();
      handleCloseConfirmDelete();
    } catch (err) {
      setDeleteConfirmation((prev) => ({ ...prev, busy: false, error: failureWords(err, REMOVAL.removeFailed) }));
    }
  };
  const closeDelete = () => setDeleting((prev) => ({ ...prev, open: false }));
  // After a delete for good the kept students stay ticked, so Remove from class is one press away (design §3.5b).
  const handleDeleted = (keptIds) => {
    closeDelete();
    selection.keepOnly(keptIds);
  };

  const handleMenuOpen = (event) => setMenuAnchorEl(event.currentTarget);
  const handleMenuClose = () => setMenuAnchorEl(null);
  const handleOpenClassEditModal = () => {
    setClassEditModal({ open: true, data: classData, state: { isLoading: false, error: null } });
    handleMenuClose();
  };
  const handleClassEditModalClose = () => setClassEditModal((prev) => ({ ...prev, open: false }));

  const handleClassEditModalSubmit = async (formData) => {
    setClassEditModal((prev) => ({ ...prev, state: { isLoading: true, error: null } }));
    try {
      await classService.updateClass(class_id, formData);
      showSnackbar('Class details updated successfully!', 'success');
      handleClassEditModalClose();
    } catch (err) {
      setClassEditModal((prev) => ({ ...prev, state: { isLoading: false, error: err.message } }));
    }
  };

  const handleExportRoster = async () => {
    try {
      showSnackbar('Preparing your download...', 'info');
      await classService.exportClassRoster(class_id);
    } catch (err) {
      showSnackbar(err.message, 'error');
    }
    handleMenuClose();
  };

  const handleOpenConfirmClassDelete = () => {
    setDeleteConfirmation({ open: true, type: 'class', data: classData });
    handleMenuClose();
  };
  // The dialog closes at once (so a second click can't send a second removal); the snackbar then says how it went.
  // classService refreshes the classes, quizzes, Students list and analytics after a removal.
  const handleDeleteClass = async () => {
    handleCloseConfirmDelete();
    try {
      await classService.deleteClass(class_id);
      showSnackbar('Class removed. Its students are in your Students list.', 'success');
      navigate('/classes');
    } catch (err) {
      showSnackbar(err.message, 'error');
    }
  };

  // Track progress with AI opens a chat about that student, so its answers and report are about them (D13, D32).
  const handleStudentProgressTracker = (student) => {
    setChatStudent(student);
    setAutoSendMessage(trackerMessage(student));
    setChatOpen(true);
  };

  // --- Render Logic ---
  if (isLoading) return <ClassFrame known={known} />;
  if (error) return <QueryNotice query={classQuery} label="this class" />;
  if (!classData) return <Alert severity="warning">Could not find class data.</Alert>;

  const chat = chatSubject(classData, chatStudent);
  const removingStudents = deleteConfirmation.type === 'students';
  const confirmation = removingStudents
    ? classRemovalWords(deleteConfirmation.data, classData.name, inOrganization)
    : {
        title: `Remove ${deleteConfirmation.data?.name}?`,
        text: removeClassWords(deleteConfirmation.data?.analytics?.studentCount),
      };

  const analyticsCards = [
    { id: 'count', title: 'Students', value: classData.analytics.studentCount, icon: <PeopleAltOutlined /> },
    {
      id: 'avg',
      title: 'Class grade',
      value: classData.analytics.classAverage == null ? 'Unavailable' : `${classData.analytics.classAverage}%`,
      icon: <FunctionsOutlined />,
    },
    {
      id: 'graded',
      title: 'Assessments graded',
      value: classData.analytics.assessmentsGraded,
      icon: <FactCheckOutlined />,
      tone: 'ok',
    },
  ];

  return (
    <Box>
      <QueryNotice query={classQuery} label="this class" />
      <PageHeader
        actions={
          <>
            <Button
              data-mst="add-students"
              onClick={() => setAddOpen(true)}
              startIcon={<PersonAddOutlined />}
              variant="contained"
            >
              Add students
            </Button>
            <Button
              className="mst-ai"
              startIcon={<AutoAwesomeIcon />}
              onClick={() => {
                setChatStudent(null);
                setChatOpen(true);
              }}
              variant="contained"
            >
              Analytics with AI
            </Button>
          </>
        }
        titleAdornment={
          <Tooltip title="Class options">
            <IconButton aria-label="Class options" onClick={handleMenuOpen}>
              <MoreVertIcon />
            </IconButton>
          </Tooltip>
        }
        breadcrumbs={[{ label: 'Classes', to: '/classes' }, { label: classData.name }]}
        subtitle={classData.description || undefined}
        title={classData.name}
      />

      <div className="mst-grid mst-grid-3">
        {analyticsCards.map((card) => (
          <InfoCard icon={card.icon} key={card.id} title={card.title} tone={card.tone} value={card.value} />
        ))}
      </div>

      {notice ? (
        <Alert onClose={() => setNotice(null)} severity="success" sx={{ mt: 3 }}>
          {notice}
        </Alert>
      ) : null}
      <StudentTable
        onAddStudents={() => setAddOpen(true)}
        students={classData.students}
        selection={selection}
        onEdit={handleOpenEditStudentModal}
        onDelete={(student) => openRemoveStudents([student])}
        onDeleteSelected={() => setDeleting((prev) => ({ open: true, students: selection.chosen, key: prev.key + 1 }))}
        onProgressTracker={handleStudentProgressTracker}
        onRemoveSelected={() => openRemoveStudents(selection.chosen)}
      />

      {/* A new subject's key remounts the window, so a fresh chat starts (SOT-4) */}
      <FloatingChatWindow
        key={chat.key}
        {...chat.props}
        open={chatOpen}
        onClose={() => {
          setChatOpen(false);
          setAutoSendMessage(null);
        }}
        autoSendMessage={autoSendMessage}
        onMessageSent={() => setAutoSendMessage(null)}
      />

      <Menu anchorEl={menuAnchorEl} open={Boolean(menuAnchorEl)} onClose={handleMenuClose}>
        <MenuItem onClick={handleOpenClassEditModal}>
          <ListItemIcon>
            <EditOutlined fontSize="small" />
          </ListItemIcon>
          Edit details
        </MenuItem>
        <MenuItem onClick={handleExportRoster}>
          <ListItemIcon>
            <DownloadOutlined fontSize="small" />
          </ListItemIcon>
          Export roster (.csv)
        </MenuItem>
        <MenuItem onClick={handleOpenConfirmClassDelete} sx={{ color: 'error.main' }}>
          <ListItemIcon>
            <DeleteOutlineOutlined fontSize="small" color="error" />
          </ListItemIcon>
          Remove class
        </MenuItem>
      </Menu>

      <AddStudentsDialog
        classId={class_id}
        className={classData.name}
        onAdded={handleStudentsAdded}
        onClose={() => setAddOpen(false)}
        open={addOpen}
      />
      <StudentModal
        open={studentModal.open}
        onClose={handleStudentModalClose}
        onSubmit={handleStudentModalSubmit}
        mode={studentModal.mode}
        initialData={studentModal.data}
        isLoading={studentModal.state.isLoading}
        error={studentModal.state.error}
      />
      {sharedEdit.question}
      <ClassEditModal
        open={classEditModal.open}
        onClose={handleClassEditModalClose}
        onSubmit={handleClassEditModalSubmit}
        initialData={classEditModal.data}
        isLoading={classEditModal.state.isLoading}
        error={classEditModal.state.error}
      />
      <ConfirmationModal
        open={deleteConfirmation.open}
        onClose={handleCloseConfirmDelete}
        onConfirm={removingStudents ? handleRemoveStudents : handleDeleteClass}
        title={confirmation.title}
        description={confirmation.text}
        confirmLabel={removingStudents ? REMOVAL.removeFromClass : 'Remove class'}
        busy={removingStudents && deleteConfirmation.busy}
        busyLabel={REMOVAL.removing}
        error={removingStudents ? deleteConfirmation.error : ''}
        destructive={!removingStudents}
      />
      <RemoveStudentsDialog
        classId={class_id}
        key={deleting.key}
        onClose={closeDelete}
        onDone={handleDeleted}
        open={deleting.open}
        students={deleting.students}
      />
    </Box>
  );
};

export default ClassDetails;
