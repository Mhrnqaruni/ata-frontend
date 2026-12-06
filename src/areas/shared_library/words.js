// The words of the shared library (Phase 1.52 design §5), in one place so the copy is read and changed together: the page,
// the Add file and Share windows, the delete confirmation, and the picker and pages of the import window.
// Area: shared_library

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** What each kind of file is called in a size line ("PDF · 214 pages · 18.4 MB"). */
export const KIND_WORDS = { pdf: 'PDF', word: 'Word', powerpoint: 'PowerPoint', picture: 'Picture' };

// The Library page: its title, tabs, table, menus, empty states and the messages after an action.
export const LIBRARY = {
  title: 'Library',
  add: 'Add file',
  tabs: 'Library: your files and files shared with you',
  mine: 'My files',
  shared: 'Shared with me',
  search: 'Search files',
  nameHead: 'Name',
  whoCanSee: 'Who can see it',
  onlyYou: 'Only you',
  sharedBy: 'Shared by',
  added: 'Added',
  actions: 'Actions',
  tableMine: 'Your files',
  tableShared: 'Files your colleagues share',
  allTeachers: 'All teachers',
  teachers: (n) => `${n} teachers`,
  you: 'You',
  left: (name) => `${name} (left)`,
  pages: (n) => plural(n, 'page', 'pages'),
  download: 'Download',
  downloadFile: (name) => `Download ${name}`,
  more: 'More',
  moreFor: (name) => `More for ${name}`,
  share: 'Share…',
  delete: 'Delete',
  showMore: 'Show more',
  tryAgain: 'Try again',
  clearSearch: 'Clear search',
  nothingMatches: (text) => (text ? `No files match “${text}”` : 'No files match'),
  noneMine: 'No files yet',
  noneMineLine: 'Add books, notes, slides or worksheets to use in quizzes.',
  noneShared: 'No shared files yet',
  noneSharedLine: 'Files your colleagues share appear here.',
  loadFailed: "Couldn't load the files. Check your connection, then try again.",
  gone: 'This file is no longer shared.',
  openFailed: "Couldn't open the file. Try again.",
  addedToast: 'Added to the library',
  deleted: 'File deleted',
  deleteTitle: (name) => `Delete “${name}”?`,
  deleteLine: "It's deleted for everyone it's shared with. Quizzes made from it keep their questions.",
  deleteOthersLine: (owner) => `${owner}'s file is deleted for everyone. Quizzes made from it keep their questions.`,
  deleteConfirm: 'Delete file',
  deleting: 'Deleting…',
  deleteFailed: "Couldn't delete the file. Try again.",
};

// The Add file window: the drop area, its errors, and the buttons.
export const ADD = {
  title: 'Add a file',
  drop: 'Drop a file here, or choose one',
  hint: 'PDF, Word, PowerPoint, JPG or PNG · up to 50 MB',
  another: 'Choose a different file',
  add: 'Add file',
  addShare: 'Add and share', // the button's word while a shared choice is picked; Only you says Add file
  adding: 'Adding…',
  cancel: 'Cancel',
  tooBig: 'This file is over 50 MB. Choose a smaller one.',
  wrongType: 'Use a PDF, Word, PowerPoint, JPG or PNG file.',
  failed: "Couldn't add the file. Try again.",
  full: 'The library is full. Delete files you no longer need, then try again.',
  diskLow: "Files can't be added just now. Try again later.",
};
