// Every address of the way in (Phase 1.71, design A1), inside App.jsx's sign-in state. The sign-in and the question after
// "Sign up" come with the first download; the forms load ahead. tests/pageNames.test.mjs reads this file.
// Area: identity

import { Route } from 'react-router-dom';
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

const FORMS = [ParentFormPage, ParentCodePage, Register];

export const entryRoutes = (
  <>
    <Route path="/login" element={<SignInPage />} />
    <Route path="/login/parent" element={<Door side="parent" />} />
    <Route path="/login/school" element={<Door side="teacher" />} />
    <Route path="/register" element={<SignUpPage ahead={FORMS} />} />
    <Route path="/parents" element={<WelcomePage />} />
    <Route path="/reset-password/parent" element={<NewPasswordPage />} />
    <Route path="/register/parent" element={<ParentFormPage />} />
    <Route path="/register/parent/code" element={<ParentCodePage />} />
    <Route path="/register/school" element={<Register />} />
    <Route path="/register/school/code" element={<SchoolCodePage />} />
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
          <SchoolSidePage />
        </ProtectedRoute>
      }
    />
  </>
);
