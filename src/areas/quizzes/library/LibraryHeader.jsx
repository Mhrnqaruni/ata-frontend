// The title row of the Quizzes page, the same on both tabs (design.md §3.1; Phase 1.51 §3.7): the title, a search when
// the tab puts one here, and Create quiz.
// Area: quizzes

import { useNavigate } from 'react-router-dom';
import { Button } from '@mui/material';
import AddOutlined from '@mui/icons-material/AddOutlined';
import PageHeader from '../../../components/common/PageHeader';
import { LIBRARY } from './words';

// search: the tab's search field, if it has one in the header.
export default function LibraryHeader({ search }) {
  const navigate = useNavigate();
  return (
    <PageHeader
      title={LIBRARY.title}
      actions={
        <>
          {search}
          <Button size="large" variant="contained" startIcon={<AddOutlined />} onClick={() => navigate('/quizzes/new')}>
            {LIBRARY.create}
          </Button>
        </>
      }
    />
  );
}
