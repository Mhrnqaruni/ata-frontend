// A file's type tile (design §3.3, §6): a 32 px tinted square holding the kind's icon, so a PDF, a Word file, a
// PowerPoint file and a picture look different at a glance. Used by the Library rows, the Add file chip and the picker.
// Area: shared_library

import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import InsertDriveFileOutlined from '@mui/icons-material/InsertDriveFileOutlined';
import PictureAsPdfOutlined from '@mui/icons-material/PictureAsPdfOutlined';
import SlideshowOutlined from '@mui/icons-material/SlideshowOutlined';
import './library.css';

const ICONS = {
  pdf: PictureAsPdfOutlined,
  word: DescriptionOutlined,
  powerpoint: SlideshowOutlined,
  picture: ImageOutlined,
};

// kind: 'pdf', 'word', 'powerpoint' or 'picture' (anything else gets a plain file icon). The tile is decoration: the
// kind is in words beside it.
export default function FileTile({ kind }) {
  const Icon = ICONS[kind] ?? InsertDriveFileOutlined;
  return (
    <span aria-hidden="true" className="mst-lib-tile">
      <Icon />
    </span>
  );
}
