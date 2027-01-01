// The editor header's Share button (Phase 1.52 S4.1; design §3.1): in an organisation, once the quiz is saved with a title
// and at least one question, it opens the Share dialog on who has the quiz now. Below 600 px it's an icon button labelled "Share".
// Area: quizzes

import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, IconButton, Tooltip, useMediaQuery } from '@mui/material';
import PersonAddAlt1Rounded from '@mui/icons-material/PersonAddAlt1Rounded';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../hooks/useAuth';
import { useSnackbar } from '../../../hooks/useSnackbar';
import ShareDialog from '../../organizations/share/ShareDialog';
import { SHARE } from '../../organizations/share/shareWords';
import { useSpace } from '../../organizations/SpaceProvider';
import { sharingContext } from '../library/sharing';
import { getQuizSharing, setSharing } from '../library/sharingApi';
import { quizKeys } from '../queries';

// The dialog, once it knows who has the quiz: it opens on that, or, if the read fails, says so and opens nothing. The
// quiz is found by the title the server has, which may not be the one being typed.
function EditorShare({ quiz, savedTitle, organization, onSaved, onClose }) {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const told = useRef(false);
  const current = useQuery({
    queryKey: quizKeys.sharing(user?.id, quiz.id),
    queryFn: () => getQuizSharing(quiz.id, savedTitle || quiz.title),
    gcTime: 0, // every opening reads again
    retry: false,
  });
  const failed = current.isError;
  useEffect(() => {
    if (!failed || told.current) return;
    told.current = true;
    showSnackbar(SHARE.openFailed, 'error');
    onClose();
  }, [failed, showSnackbar, onClose]);
  if (!current.isSuccess) return null;
  return (
    <ShareDialog
      kind="quiz"
      title={quiz.title}
      organization={organization}
      current={current.data}
      onSave={(choice) => setSharing(quiz.id, choice)}
      onSaved={onSaved}
      onClose={onClose}
    />
  );
}

// editor: useEditor's: its quiz ({ id, title, questions }), and savedTitle().
export default function ShareButton({ editor }) {
  const { quiz } = editor;
  const shell = useSpace();
  const sharing = useMemo(() => sharingContext(shell), [shell]);
  const phone = useMediaQuery('(max-width:599px)');
  const { showSnackbar } = useSnackbar();
  const [open, setOpen] = useState(false);
  if (!sharing.inOrganization || !quiz.id || !quiz.title.trim() || !quiz.questions.length) return null;
  const opener = () => setOpen(true);
  return (
    <>
      {phone ? (
        <Tooltip title={SHARE.button}>
          <IconButton aria-label={SHARE.button} data-mst="editor-share" disabled={open} onClick={opener}>
            <PersonAddAlt1Rounded />
          </IconButton>
        </Tooltip>
      ) : (
        <Button
          data-mst="editor-share"
          disabled={open}
          onClick={opener}
          startIcon={<PersonAddAlt1Rounded />}
          variant="outlined"
        >
          {SHARE.button}
        </Button>
      )}
      {open ? (
        <EditorShare
          onClose={() => setOpen(false)}
          onSaved={(message) => showSnackbar(message, 'success')}
          organization={sharing.organization}
          quiz={quiz}
          savedTitle={editor.savedTitle()}
        />
      ) : null}
    </>
  );
}
