// The picture of each kind of work, by the list's word for it: in the rows, and at the head of a result.
// Area: family

import AccountTreeRounded from '@mui/icons-material/AccountTreeRounded';
import AssignmentRounded from '@mui/icons-material/AssignmentRounded';
import AutoStoriesRounded from '@mui/icons-material/AutoStoriesRounded';
import ChatBubbleRounded from '@mui/icons-material/ChatBubbleRounded';
import DescriptionRounded from '@mui/icons-material/DescriptionRounded';
import EditRounded from '@mui/icons-material/EditRounded';
import MenuBookRounded from '@mui/icons-material/MenuBookRounded';
import StyleRounded from '@mui/icons-material/StyleRounded';

export const KIND_ICONS = {
  homework: DescriptionRounded, // no tick: it would say that all is right
  quiz: EditRounded,
  test: AssignmentRounded,
  question: ChatBubbleRounded,
  flashcards: StyleRounded,
  story: AutoStoriesRounded,
  mindmap: AccountTreeRounded,
  explanation: MenuBookRounded,
};
