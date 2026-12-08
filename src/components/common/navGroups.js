// The teacher menu's items, Home and then Teaching, and the rule that lights the current one, for Sidebar.jsx.
// Plain data and one function, so a node test can read them without the shell's imports (Phase 1.60).
// Area: platform

import HomeOutlined from '@mui/icons-material/HomeOutlined';
import SchoolOutlined from '@mui/icons-material/SchoolOutlined';
import GradingOutlined from '@mui/icons-material/GradingOutlined';
import QuizOutlined from '@mui/icons-material/QuizOutlined';
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import ForumOutlined from '@mui/icons-material/ForumOutlined';
import LibraryBooksOutlined from '@mui/icons-material/LibraryBooksOutlined';

export const NAV_GROUPS = [
  { label: null, items: [{ text: 'Home', icon: HomeOutlined, path: '/' }] },
  {
    label: 'Teaching',
    items: [
      // Classes is lit on the Students list and each student's page too, which open from Classes (#451)
      { text: 'Classes', icon: SchoolOutlined, path: '/classes', also: ['/students'] },
      { text: 'Assessments', icon: GradingOutlined, path: '/assessments' },
      { text: 'Quizzes', icon: QuizOutlined, path: '/quizzes' },
      { text: 'Smart toolkit', icon: AutoAwesomeOutlined, path: '/tools' }, // the tools' area (#450)
      { text: 'Assistant', icon: ForumOutlined, path: '/chat' },
      // the shared library exists only in an organisation (Phase 1.52); last, so the two menus differ by one row (D5)
      { text: 'Library', icon: LibraryBooksOutlined, path: '/library', organizationOnly: true },
    ],
  },
];

// A menu item is active on its own path, its sub-pages and any extra paths listed in 'also'.
export const isActivePath = (pathname, item) =>
  item.path === '/'
    ? pathname === '/'
    : [item.path, ...(item.also || [])].some((p) => pathname === p || pathname.startsWith(`${p}/`));
