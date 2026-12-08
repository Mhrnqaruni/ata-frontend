// Every student, in a class or not, with a search: the Students page at /students (#409), opened from Classes'
// Student list, so its path reads Classes / Students and the menu lights Classes (#451).
// Area: academics

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import AddClassModal from '../components/classes/AddClassModal';
import StudentsPanel from '../components/classes/StudentsPanel';
import PageHeader from '../components/common/PageHeader';

// No header button: students are added in a class. The list's empty state offers Create class, which opens the new
// class's page with its notice, as on Classes.
const Students = () => {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const handleCreated = (made, notice) => {
    setCreating(false);
    navigate(`/classes/${made.id}`, { state: { notice } });
  };

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Classes', to: '/classes' }, { label: 'Students' }]}
        subtitle="All your students, in a class or not."
        title="Students"
      />
      <StudentsPanel onCreateClass={() => setCreating(true)} />
      <AddClassModal open={creating} onClose={() => setCreating(false)} onCreated={handleCreated} />
    </>
  );
};

export default Students;
