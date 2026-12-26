// Every address of the parent side (Phase 1.71, design B15), inside App.jsx's sign-in guard, in the parents' own shell.
// tests/pageNames.test.mjs reads this file.
// Area: family

import { Route } from 'react-router-dom';
import { lazyPage } from '../../services/pageViews';

const ParentShell = lazyPage(() => import('./shell/ParentShell'));
const SettingsPage = lazyPage(() => import('./settings/SettingsPage'));
const AddChildPage = lazyPage(() => import('./home/AddChildPage'));
const ChildPage = lazyPage(() => import('./settings/ChildPage'));
const HardPage = lazyPage(() => import('./settings/HardPage'));
const SubjectsPage = lazyPage(() => import('./settings/SubjectsPage'));
const StudiesPage = lazyPage(() => import('./child/StudiesPage'));
const HomePage = lazyPage(() => import('./home/HomePage'));
const ChildrenPage = lazyPage(() => import('./home/ChildrenPage'));
const AskPage = lazyPage(() => import('./ask/AskPage'));
const PhotoPage = lazyPage(() => import('./photo/PhotoPage'));
const BigPhotoPage = lazyPage(() => import('./photo/BigPhotoPage'));
const FamilyStart = lazyPage(() => import('./FamilyStart'));
const WorkPage = lazyPage(() => import('./work/WorkPage'));
const PhotosPage = lazyPage(() => import('./work/PhotosPage'));
const OldAddress = lazyPage(() => import('./OldAddress'));
const ActivityPage = lazyPage(() => import('./result/ActivityPage'));
const PractisePage = lazyPage(() => import('./practise/PractisePage'));
const NoSuchPage = lazyPage(() => import('./shell/NoSuchPage'));
const BooksPage = lazyPage(() => import('./library/BooksPage'));

// What opens the parent side, fetched at once; and what a parent opens next, fetched while Home is read.
export const FAMILY_START = [ParentShell, HomePage];
export const FAMILY_NEXT = [
  PhotoPage,
  ActivityPage,
  AskPage,
  PractisePage,
  WorkPage,
  SettingsPage,
  PhotosPage,
  BigPhotoPage,
];

export const familyRoutes = (
  <>
    <Route element={<ParentShell />}>
      <Route path="/family" element={<FamilyStart />} />
      <Route path="/family/children" element={<ChildrenPage />} />
      <Route path="/family/settings" element={<SettingsPage />} />
      <Route path="/family/settings/children/:child_id" element={<ChildPage />} />
      <Route path="/family/settings/children/:child_id/hard" element={<HardPage />} />
      <Route path="/family/settings/children/:child_id/subjects" element={<SubjectsPage />} />
      <Route path="/family/add-child" element={<AddChildPage />} />
      <Route path="/family/add-child/:child_id" element={<StudiesPage />} />
      <Route path="/family/children/:child_id" element={<HomePage />} />
      <Route path="/family/children/:child_id/work" element={<WorkPage />} />
      <Route path="/family/children/:child_id/photos" element={<PhotosPage />} />
      {/* A new question, or a talk: one page, so that the first answer comes without the page starting again. */}
      <Route path="/family/children/:child_id/ask/:chat_id?" element={<AskPage />} />
      {/* What to practise: a quiz, or with :kind cards, a story or a mind map (design B7). */}
      <Route path="/family/children/:child_id/practise/:kind?" element={<PractisePage />} />
      {/* "Books", or "Topics": the chapters a parent ticks for "Practise" (follow-up, design C12). */}
      <Route path="/family/children/:child_id/books" element={<BooksPage />} />
      {/* A new photo and a saved one, and a photo shown big (design B3, B6). */}
      <Route path="/family/children/:child_id/photo" element={<PhotoPage />} />
      <Route path="/family/children/:child_id/photo/:material_id" element={<PhotoPage />} />
      <Route path="/family/children/:child_id/photos/:material_id" element={<BigPhotoPage />} />
      {/* Whatever was made for the child keeps its address: one page that waits, and then shows it by its kind. */}
      <Route path="/family/children/:child_id/homework/:activity_id" element={<ActivityPage />} />
      <Route path="/family/children/:child_id/quizzes/:activity_id" element={<ActivityPage />} />
      <Route path="/family/children/:child_id/tests/:activity_id" element={<ActivityPage />} />
      <Route path="/family/children/:child_id/flashcards/:activity_id" element={<ActivityPage />} />
      <Route path="/family/children/:child_id/stories/:activity_id" element={<ActivityPage />} />
      <Route path="/family/children/:child_id/mind-maps/:activity_id" element={<ActivityPage />} />
      <Route path="/family/children/:child_id/notebook/explanations/:activity_id" element={<ActivityPage />} />
      {/* An address that never was, also one outside /family (see ProtectedRoute). */}
      <Route path="/family/*" element={<NoSuchPage />} />
    </Route>
    {/* The lists, the profile and the Notebook from before Phase 1.71: each leads to today's page. */}
    <Route path="/family/children/:child_id/profile" element={<OldAddress />} />
    <Route path="/family/children/:child_id/notebook" element={<OldAddress />} />
    <Route path="/family/children/:child_id/homework" element={<OldAddress />} />
    <Route path="/family/children/:child_id/activities" element={<OldAddress />} />
    <Route path="/family/children/:child_id/quizzes" element={<OldAddress />} />
    <Route path="/family/children/:child_id/flashcards" element={<OldAddress />} />
    <Route path="/family/children/:child_id/mind-maps" element={<OldAddress />} />
    <Route path="/family/children/:child_id/stories" element={<OldAddress />} />
  </>
);
