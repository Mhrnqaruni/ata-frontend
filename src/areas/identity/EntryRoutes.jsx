// Every address of the way in (Phase 1.71, design A1), inside App.jsx's sign-in state. The sign-in and the question after
// "Sign up" come with the first download; the forms load ahead. tests/pageNames.test.mjs reads this file.
// Area: identity

import { Route } from 'react-router-dom';
import AuthFrame from '../../components/auth/AuthFrame';
import ProtectedRoute from '../../components/common/ProtectedRoute';
import { lazyPage } from '../../services/pageViews';
import Door from './Door';
import SignInPage from './SignInPage';
import SignUpPage from './SignUpPage';

const WelcomePage = lazyPage(() => import('./WelcomePage'));
const ParentFormPage = lazyPage(() => import('./ParentFormPage'));
const ParentCodePage = lazyPage(() => import('./ParentCodePage'));
const ParentSidePage = lazyPage(() => import('./ParentSidePage'));
const NewPasswordPage = lazyPage(() => import('./NewPasswordPage'));
const SchoolCodePage = lazyPage(() => import('./SchoolCodePage'));
const SchoolSidePage = lazyPage(() => import('./SchoolSidePage'));
const Register = lazyPage(() => import('../../pages/Register'));
const ResetPasswordPage = lazyPage(() => import('../settings/ResetPasswordPage'));

const FORMS = [ParentFormPage, Register, ParentCodePage, SchoolCodePage];

export const entryRoutes = (
  <>
    {/* One frame that stays while these pages change; both doors lead back into it. */}
    <Route element={<AuthFrame />}>
      <Route path="/login" element={<SignInPage />} />
      <Route path="/login/parent" element={<Door side="parent" />} />
      <Route path="/login/school" element={<Door side="teacher" />} />
      <Route path="/register" element={<SignUpPage ahead={FORMS} />} />
      <Route path="/register/school" element={<Register />} />
      <Route path="/register/school/code" element={<SchoolCodePage />} />
      {/* The one-time link from an email (Phase 1.53): signed out, the token in the fragment. */}
      <Route path="/reset-password" element={<ResetPasswordPage />} />
    </Route>
    <Route path="/parents" element={<WelcomePage />} />
    <Route path="/reset-password/parent" element={<NewPasswordPage />} />
    <Route path="/register/parent" element={<ParentFormPage />} />
    <Route path="/register/parent/code" element={<ParentCodePage />} />
    {/* The other side's short form, the first time (design A8): for somebody who is signed in. */}
    <Route
      path="/switch/parent"
      element={
        <ProtectedRoute>
          <ParentSidePage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/switch/school"
      element={
        <ProtectedRoute>
          <AuthFrame>
            <SchoolSidePage />
          </AuthFrame>
        </ProtectedRoute>
      }
    />
  </>
);
