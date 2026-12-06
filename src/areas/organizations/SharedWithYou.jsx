// "Shared with you" on a member's organisation page (Phase 1.52 S4.2; design §3.5): the six newest quizzes and files
// colleagues shared, each row a link, and the two See all links. A file opens itself; a quiz opens Shared with me.
// Area: organizations

import { useMemo } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Button, ButtonBase, Skeleton } from '@mui/material';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import FolderSharedOutlined from '@mui/icons-material/FolderSharedOutlined';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import InsertDriveFileOutlined from '@mui/icons-material/InsertDriveFileOutlined';
import PictureAsPdfOutlined from '@mui/icons-material/PictureAsPdfOutlined';
import QuizOutlined from '@mui/icons-material/QuizOutlined';
import SlideshowOutlined from '@mui/icons-material/SlideshowOutlined';
import EmptyState from '../../components/common/EmptyState';
import QueryNotice from '../../components/common/QueryNotice';
import { useSnackbar } from '../../hooks/useSnackbar';
import { useSharedQuizzes } from '../quizzes/library/queries';
import { openFile } from '../shared_library/fileOpen';
import { useFiles } from '../shared_library/queries';
import { SHARED } from './orgWords';
import { FILES_PATH, QUIZZES_PATH, sharedItems } from './sharedWithYou';
import './organization.css';

const ICONS = {
  quiz: QuizOutlined,
  pdf: PictureAsPdfOutlined,
  word: DescriptionOutlined,
  powerpoint: SlideshowOutlined,
  picture: ImageOutlined,
};

// One row: the kind's tile, the title, and who shared it and when. A quiz is a link; a file is a button that opens it.
function Row({ item, onOpen }) {
  const Icon = ICONS[item.kind] ?? InsertDriveFileOutlined;
  const link = item.to ? { component: RouterLink, to: item.to } : { onClick: () => onOpen(item.file) };
  return (
    <li>
      <ButtonBase {...link} className="mst-org-shared-row" data-mst="shared-item">
        <span aria-hidden="true" className="mst-org-tile">
          <Icon />
        </span>
        <span className="mst-org-shared-text">
          <span className="mst-org-shared-title">{item.title}</span>
          <span className="mst-org-shared-line">{item.line}</span>
        </span>
        <ChevronRightRounded aria-hidden="true" className="mst-org-chevron" />
      </ButtonBase>
    </li>
  );
}

/** `organization` is { id, name }; the tab must work in it, or the shared lists can't be read. */
export default function SharedWithYou({ organization }) {
  const { showSnackbar } = useSnackbar();
  const quizzes = useSharedQuizzes();
  const files = useFiles('shared', { enabled: Boolean(organization.id) }); // the library's own read and opener
  const items = useMemo(() => sharedItems(quizzes.data, files.data), [quizzes.data, files.data]);
  const loading = quizzes.isPending || files.isPending;

  async function open(file) {
    try {
      await openFile(file);
    } catch {
      showSnackbar(SHARED.openFailed, 'error');
    }
  }

  let body;
  if (loading && !items.length) {
    body = (
      <div aria-busy="true" className="mst-org-loading">
        <Skeleton height={64} variant="rounded" />
        <Skeleton height={64} variant="rounded" />
        <Skeleton height={64} variant="rounded" />
      </div>
    );
  } else if (items.length) {
    body = (
      <ul aria-label={SHARED.title} className="mst-org-shared">
        {items.map((item) => (
          <Row item={item} key={item.key} onOpen={open} />
        ))}
      </ul>
    );
  } else if (!quizzes.isError && !files.isError) {
    body = (
      <EmptyState icon={<FolderSharedOutlined />} title={SHARED.none}>
        {SHARED.noneLine}
      </EmptyState>
    );
  }

  return (
    <section className="mst-org-section" data-mst="shared-with-you">
      <h2 className="mst-card-title">{SHARED.title}</h2>
      <QueryNotice label="the quizzes shared with you" query={quizzes} />
      <QueryNotice label="the files shared with you" query={files} />
      {body}
      <div className="mst-org-shared-links">
        <Button component={RouterLink} to={QUIZZES_PATH}>
          {SHARED.seeQuizzes}
        </Button>
        <Button component={RouterLink} to={FILES_PATH}>
          {SHARED.seeFiles}
        </Button>
      </div>
    </section>
  );
}
