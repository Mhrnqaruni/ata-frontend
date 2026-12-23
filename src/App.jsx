// The app root: sets up the router, theme and global providers, and maps every URL to its page.
// Its routes cover sign-in, public quiz and report pages, /family, the /owner admin panel and the teacher pages.
// Area: platform

// --- Core React & Router Imports ---
import React, { useEffect, useMemo, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Outlet } from 'react-router-dom';
// Each page view reaches the UI log with its page name; lazyPage() is lazy() with the chunk's download timed.
import { lazyPage, usePageViews } from './services/pageViews';
import { preloadWhenIdle } from './services/preloadPages';

// --- MUI & Theme Imports ---
import { ThemeProvider } from '@mui/material/styles';
import { CssBaseline, Box, Typography } from '@mui/material';
import { getTheme } from './theme/theme';

// --- Context Provider Imports ---
// These providers wrap the entire application to provide global state.
import { ThemeModeProvider, useThemeMode } from './hooks/useThemeMode';
import { AuthProvider } from './hooks/useAuth';
import { SnackbarProvider } from './hooks/useSnackbar';

// --- [CRITICAL MODIFICATION 1/4: IMPORT NEW COMPONENTS] ---
// Import the new pages and the route protection component.
import Login from './pages/Login';
import Register from './pages/Register';
import ProtectedRoute from './components/common/ProtectedRoute';

// --- Component & Page Imports (Existing) ---
import ErrorBoundary from './components/common/ErrorBoundary';
import BackShortly from './components/common/BackShortly';
import Layout from './components/common/Layout';
import Home from './pages/Home';
import NotFound from './pages/NotFound';
import Classes from './pages/Classes';
import Students from './pages/Students';
const ClassDetails = lazyPage(() => import('./pages/ClassDetails'));
import AITools from './pages/AITools';
const QuestionGenerator = lazyPage(() => import('./pages/tools/QuestionGenerator'));
const SlideGenerator = lazyPage(() => import('./pages/tools/SlideGenerator'));
const RubricGenerator = lazyPage(() => import('./pages/tools/RubricGenerator'));
import Assessments from './pages/Assessments';
const NewAssessmentV2 = lazyPage(() => import('./pages/assessments/NewAssessmentV2'));
const QuickAssessment = lazyPage(() => import('./pages/assessments/QuickAssessment'));
const AssessmentResultsPage = lazyPage(() => import('./pages/assessments/AssessmentResultsPage'));
const AssessmentReviewPage = lazyPage(() => import('./pages/assessments/AssessmentReviewPage'));
const PublicReportView = lazyPage(() => import('./pages/public/ReportView'));
const Chatbot = lazyPage(() => import('./pages/Chatbot'));
const StudentProfile = lazyPage(() => import('./pages/StudentProfile'));
import OwnerGuard from './areas/owner/OwnerGuard';
const OwnerShell = lazyPage(() => import('./areas/owner/shell/OwnerShell'));
const OwnerSignIn = lazyPage(() => import('./areas/owner/pages/SignInPage'));
const OwnerOverview = lazyPage(() => import('./areas/owner/pages/OverviewPage'));
const OwnerAiUse = lazyPage(() => import('./areas/owner/pages/AiUsePage'));
const OwnerAiTask = lazyPage(() => import('./areas/owner/pages/AiTaskPage'));
const OwnerAiModels = lazyPage(() => import('./areas/owner/pages/AiModelsPage'));
const OwnerUsers = lazyPage(() => import('./areas/owner/pages/UsersPage'));
const OwnerUser = lazyPage(() => import('./areas/owner/pages/UserPage'));
const OwnerAssessments = lazyPage(() => import('./areas/owner/pages/AssessmentsPage'));
const OwnerAssessment = lazyPage(() => import('./areas/owner/pages/AssessmentPage'));
const OwnerProblems = lazyPage(() => import('./areas/owner/pages/ProblemsPage'));
const OwnerHealth = lazyPage(() => import('./areas/owner/pages/HealthPage'));
const OwnerOrganizations = lazyPage(() => import('./areas/owner/pages/OrganizationsPage'));
const OwnerSearch = lazyPage(() => import('./areas/owner/pages/SearchPage'));
const OwnerAccess = lazyPage(() => import('./areas/owner/pages/AccessPage'));
const OwnerPlans = lazyPage(() => import('./areas/owner/pages/PlansPage'));
const OwnerPlan = lazyPage(() => import('./areas/owner/pages/PlanPage'));
const OwnerPlanSettings = lazyPage(() => import('./areas/owner/pages/PlanSettingsPage'));
const OwnerVouchers = lazyPage(() => import('./areas/owner/pages/VouchersPage'));
const OwnerVoucher = lazyPage(() => import('./areas/owner/pages/VoucherPage'));
const OwnerOrganization = lazyPage(() => import('./areas/owner/pages/OrganizationPage'));
const OwnerBusiness = lazyPage(() => import('./areas/owner/pages/BusinessPage'));
const OwnerSignups = lazyPage(() => import('./areas/owner/pages/SignupsPage'));
const OwnerOverFairUse = lazyPage(() => import('./areas/owner/pages/OverFairUsePage'));
const OwnerBillingProblems = lazyPage(() => import('./areas/owner/pages/BillingProblemsPage'));
const OwnerChanges = lazyPage(() => import('./areas/owner/pages/ChangesPage'));
const FamilyArea = lazyPage(() => import('./areas/family/FamilyArea'));
const FamilyStart = lazyPage(() => import('./areas/family/FamilyStart'));
const FamilyShell = lazyPage(() => import('./areas/family/shell/FamilyShell'));
const SectionListPage = lazyPage(() => import('./areas/family/lists/SectionListPage'));
const ActivitiesPage = lazyPage(() => import('./areas/family/lists/ActivitiesPage'));
const HomePage = lazyPage(() => import('./areas/family/child/HomePage'));
const ProfilePage = lazyPage(() => import('./areas/family/child/ProfilePage'));
const NotebookPage = lazyPage(() => import('./areas/family/notebook/NotebookPage'));
const ResultPage = lazyPage(() => import('./areas/family/results/ResultPage'));
import FamilyLoading from './areas/family/FamilyLoading';
// The teacher shell's space (Phase 1.51): the provider holds it, and SpacePage mounts the page afresh on a switch.
import OrgTheme from './areas/organizations/OrgTheme';
import { SpacePage, SpaceProvider } from './areas/organizations/SpaceProvider';
const OrganizationPage = lazyPage(() => import('./areas/organizations/OrganizationPage'));
// The shared library's files page (Phase 1.52): in an organisation only; in Personal its address goes to Home.
const SharedLibraryPage = lazyPage(() => import('./areas/shared_library/SharedLibraryPage'));
const JoinOrganizationPage = lazyPage(() => import('./areas/organizations/JoinPage'));
// The teacher's Settings (Phase 1.53): account, plan and billing, usage, organisation and appearance, one section a page.
const SettingsPage = lazyPage(() => import('./areas/settings/SettingsPage'));
// The plans page (Phase 1.67): your plan, the three plans with no prices, and the voucher box.
const PlansPage = lazyPage(() => import('./areas/settings/plans/PlansPage'));
const ResetPasswordPage = lazyPage(() => import('./areas/settings/ResetPasswordPage'));
// The limit dialog and the terms dialog (Phase 1.53): a plan refusal anywhere in the teacher's shell opens the first.
import LimitDialogHost from './areas/settings/LimitDialogHost';
import TermsGate from './areas/settings/TermsGate';
// Every quiz address, the pupils' and the teacher's (Phase 1.46, SOT-16), in the quiz area's one route file.
import {
  EditorPage as QuizEditor,
  HomeworkPage as QuizHomework,
  HostPage as QuizHost,
  LibraryPage as QuizLibrary,
  ResultsPage as QuizResults,
  ReviewPage as QuizReview,
  pupilQuizRoutes,
  teacherQuizRoutes,
} from './areas/quizzes/QuizRoutes';

// Every lazy teacher page, whose code loads ahead while the browser is idle after the first page (#452, D7): the menu's
// destinations first, then the product's own flow. Home, Classes, Students, Smart toolkit and Assessments come in the
// first download, and OldResultsAddress only forwards old links.
const TEACHER_PAGES = [
  QuizLibrary,
  Chatbot,
  SharedLibraryPage,
  SettingsPage,
  PlansPage,
  OrganizationPage,
  ClassDetails,
  NewAssessmentV2,
  AssessmentResultsPage,
  AssessmentReviewPage,
  QuizHost,
  StudentProfile,
  QuestionGenerator,
  SlideGenerator,
  RubricGenerator,
  QuizEditor,
  QuizResults,
  QuizHomework,
  QuizReview,
  QuickAssessment,
];

/**
 * A layout component that wraps all protected pages.
 * It includes the main Layout (Header, Sidebar) and an Outlet for the specific page content.
 */
const AppLayout = () => {
  // The teacher pages' code loads ahead while idle; the stop runs when the layout goes, at sign-out (#452).
  useEffect(() => preloadWhenIdle(TEACHER_PAGES), []);
  return (
    <SpaceProvider>
      <OrgTheme>
        <Layout>
          <Suspense
            fallback={
              <Box role="status" sx={{ py: 3 }}>
                Loading page…
              </Box>
            }
          >
            <SpacePage>
              <Outlet />
            </SpacePage>
          </Suspense>
        </Layout>
        <LimitDialogHost />
        <TermsGate />
      </OrgTheme>
    </SpaceProvider>
  );
};

// The teacher's sign-in state, for every page but the admin panel's (Phase 1.44, design §3.0).
const TeacherSession = () => (
  <AuthProvider>
    <Outlet />
  </AuthProvider>
);

/**
 * A component that applies the MUI theme and defines the application's routing structure.
 */
const ThemedApp = () => {
  const { mode } = useThemeMode();
  // useMemo ensures the theme is only recalculated when the mode changes.
  const theme = useMemo(() => getTheme(mode), [mode]);
  // Once, here inside the router: each new pathname is a page view (services/pageViews.js).
  usePageViews();

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {/* the still brand ground (logo-colour blooms) behind every page */}
      <div aria-hidden="true" className="mst-ground" />
      {/* "Back shortly" over any page while MySmartTeach can't be reached (Phase 1.69): the page stays underneath. */}
      <BackShortly />
      {/* The Routes component is where all URL-to-component mapping is defined. */}
      <Suspense
        fallback={
          <Box role="status" sx={{ p: 3 }}>
            Loading page…
          </Box>
        }
      >
        <Routes>
          {/* The admin panel (Phase 1.44): outside the teacher AuthProvider, so an owner page never sends a
            teacher's token, runs the teacher session check or counts that teacher as active (design §3.0). Each
            address is written out, because the page-name test reads them; sections.js lists the navigation. */}
          <Route path="/owner/sign-in" element={<OwnerSignIn />} />
          <Route element={<OwnerGuard />}>
            <Route element={<OwnerShell />}>
              <Route path="/owner" element={<OwnerOverview />} />
              <Route path="/owner/ai" element={<OwnerAiUse />} />
              <Route path="/owner/ai/tasks/:task_kind/:task_id" element={<OwnerAiTask />} />
              <Route path="/owner/ai-models" element={<OwnerAiModels />} />
              <Route path="/owner/users" element={<OwnerUsers />} />
              <Route path="/owner/users/:user_id" element={<OwnerUser />} />
              <Route path="/owner/assessments" element={<OwnerAssessments />} />
              <Route path="/owner/assessments/:assessment_id" element={<OwnerAssessment />} />
              <Route path="/owner/problems" element={<OwnerProblems />} />
              <Route path="/owner/health" element={<OwnerHealth />} />
              <Route path="/owner/organizations" element={<OwnerOrganizations />} />
              <Route path="/owner/search" element={<OwnerSearch />} />
              <Route path="/owner/access" element={<OwnerAccess />} />
              <Route path="/owner/plans" element={<OwnerPlans />} />
              <Route path="/owner/plans/:code" element={<OwnerPlan />} />
              <Route path="/owner/plan-settings" element={<OwnerPlanSettings />} />
              <Route path="/owner/vouchers" element={<OwnerVouchers />} />
              <Route path="/owner/vouchers/:voucher_id" element={<OwnerVoucher />} />
              <Route path="/owner/organizations/:space_id" element={<OwnerOrganization />} />
              <Route path="/owner/business" element={<OwnerBusiness />} />
              <Route path="/owner/signups" element={<OwnerSignups />} />
              <Route path="/owner/over-fair-use" element={<OwnerOverFairUse />} />
              <Route path="/owner/billing-problems" element={<OwnerBillingProblems />} />
              <Route path="/owner/changes" element={<OwnerChanges />} />
            </Route>
          </Route>

          {/* Every other page has the teacher's sign-in state. */}
          <Route element={<TeacherSession />}>
            {/* --- [CRITICAL MODIFICATION 2/4: DEFINE PUBLIC-ONLY ROUTES] --- */}
            {/* These routes are for unauthenticated users. */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            {/* The one-time link that gets a teacher back in (Phase 1.53): signed out, the token in the fragment. */}
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            {/* The invite page (Phase 1.51): signed in or not, and outside the teacher layout, so it opens before any sign-in. */}
            <Route path="/join-organisation" element={<JoinOrganizationPage />} />

            {/* --- [CRITICAL MODIFICATION 3/4: DEFINE TRULY PUBLIC ROUTES] --- */}
            {/* This route is accessible to anyone, logged in or not. */}
            <Route path="/report/:report_token" element={<PublicReportView />} />

            {/* The pupils' quiz pages, with no sign-in: /join, and the live and homework join pages. */}
            {pupilQuizRoutes}

            {/* Parent mode (Phase 1.37): one pathless route holds the sign-in guard, the parent space, its loading
            screen and "Start Parent mode". Each address inside is written out, because the page-name test reads
            them; sections.js lists the sections for the navigation. */}
            <Route
              element={
                <ProtectedRoute>
                  <Suspense fallback={<FamilyLoading />}>
                    <FamilyArea />
                  </Suspense>
                </ProtectedRoute>
              }
            >
              <Route path="/family" element={<FamilyStart />} />
              {/* No list page of children (C-1): this address opens what /family opens. */}
              <Route path="/family/children" element={<FamilyStart />} />
              {/* The shell's route: the side panel or phone bars, the switcher and the children's dialogs. */}
              <Route element={<FamilyShell />}>
                <Route path="/family/children/:child_id" element={<HomePage />} />
                {/* The child's profile (Phase 1.38 design §3): the details, how the child is doing, and the chats. */}
                <Route path="/family/children/:child_id/profile" element={<ProfilePage />} />
                <Route path="/family/children/:child_id/notebook" element={<NotebookPage />} />
                {/* Homework and the four Activities sections share one list page; the Activities page leads to them. */}
                <Route path="/family/children/:child_id/homework" element={<SectionListPage section="homework" />} />
                <Route path="/family/children/:child_id/activities" element={<ActivitiesPage />} />
                <Route path="/family/children/:child_id/quizzes" element={<SectionListPage section="quizzes" />} />
                <Route
                  path="/family/children/:child_id/flashcards"
                  element={<SectionListPage section="flashcards" />}
                />
                <Route path="/family/children/:child_id/mind-maps" element={<SectionListPage section="mind-maps" />} />
                <Route path="/family/children/:child_id/stories" element={<SectionListPage section="stories" />} />
                {/* Each result at its own address (C-2): one page for every kind, given its section's segment. */}
                <Route
                  path="/family/children/:child_id/quizzes/:activity_id"
                  element={<ResultPage segment="quizzes" />}
                />
                <Route
                  path="/family/children/:child_id/flashcards/:activity_id"
                  element={<ResultPage segment="flashcards" />}
                />
                <Route
                  path="/family/children/:child_id/mind-maps/:activity_id"
                  element={<ResultPage segment="mind-maps" />}
                />
                <Route
                  path="/family/children/:child_id/stories/:activity_id"
                  element={<ResultPage segment="stories" />}
                />
                <Route
                  path="/family/children/:child_id/homework/:activity_id"
                  element={<ResultPage segment="homework" />}
                />
                <Route
                  path="/family/children/:child_id/notebook/explanations/:activity_id"
                  element={<ResultPage segment="notebook/explanations" />}
                />
              </Route>
            </Route>

            {/* --- [CRITICAL MODIFICATION 4/4: DEFINE PROTECTED ROUTES] --- */}
            {/* This parent Route uses the ProtectedRoute component as its element.
            ANY route nested inside this one will first be checked by ProtectedRoute.
            If the user is not authenticated, they will be redirected to /login
            and none of the child routes will ever be rendered. */}
            <Route
              element={
                <ProtectedRoute requiredRole="teacher">
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              {/* All application pages that require a user to be logged in go here. */}
              <Route path="/" element={<Home />} />
              <Route path="/classes" element={<Classes />} />
              <Route path="/classes/:class_id" element={<ClassDetails />} />
              <Route path="/students" element={<Students />} />
              <Route path="/students/:student_id" element={<StudentProfile />} />
              <Route path="/organisation" element={<OrganizationPage />} />
              <Route path="/settings/:section?" element={<SettingsPage />} />
              <Route path="/plans" element={<PlansPage />} />
              <Route path="/library" element={<SharedLibraryPage />} />
              <Route path="/tools" element={<AITools />} />
              <Route path="/tools/question-generator" element={<QuestionGenerator />} />
              <Route path="/tools/slide-generator" element={<SlideGenerator />} />
              <Route path="/tools/rubric-generator" element={<RubricGenerator />} />
              <Route path="/assessments" element={<Assessments />} />
              <Route path="/assessments/new" element={<NewAssessmentV2 />} />
              <Route path="/assessments/quick" element={<QuickAssessment />} />
              <Route path="/assessments/:job_id/results" element={<AssessmentResultsPage />} />
              <Route path="/assessments/:job_id/review/:entity_id" element={<AssessmentReviewPage />} />
              {/* The teacher's quiz pages: the library, editor, live and homework runs, and results. */}
              {teacherQuizRoutes}
              <Route path="/chat/:sessionId?" element={<Chatbot />} />

              {/* A catch-all route for any other path, rendered within the protected layout. */}
              <Route path="*" element={<NotFound />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </ThemeProvider>
  );
};

/**
 * The absolute top-level component of the application.
 * It sets up the Router and the global context providers. The teacher's AuthProvider sits inside the routes
 * (TeacherSession), so the admin panel's pages never have it.
 */
function App() {
  return (
    <ErrorBoundary>
      <Router>
        <SnackbarProvider>
          <ThemeModeProvider>
            <ThemedApp />
          </ThemeModeProvider>
        </SnackbarProvider>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
