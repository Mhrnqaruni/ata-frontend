// Wraps the auth endpoints: register, login (/api/auth/token), the current user (/api/auth/me), and the sign-up code
// and Forgot password calls with the server's `options` (Phase 1.65).
// Area: identity

// Import the single, pre-configured axios instance.
// All requests made through this client will automatically have the correct base URL
// and will eventually have interceptors for attaching the auth token.
import apiClient from './api';
import { authError, readCodeSent, readOptions } from './authErrors';

/**
 * A dedicated service object that encapsulates all API calls related to user
 * authentication (registration, login, and session validation). This provides
 * a clean separation of concerns, keeping raw API call logic out of our React
 * hooks and components.
 */
const authService = {
  /**
   * Sends a registration request to the backend.
   *
   * @param {object} payload
   * @param {string} payload.fullName - The user's full name.
   * @param {string} payload.email - The user's email address.
   * @param {string} payload.password - The user's plain-text password.
   * @param {string} payload.accountType - The selected public account type.
   * @param {string} [payload.emailCode] - The 6-digit code from the sign-up email (Phase 1.65); left out when empty.
   * @returns {Promise<object>} A promise that resolves to the new user's public
   *                            data (id, email, fullName) on success.
   * @throws {Error} Throws an error with a user-friendly message on failure.
   */
  register: async ({ fullName, email, password, accountType = 'teacher', acceptedTermsVersion, emailCode }) => {
    try {
      // The payload object uses standard JavaScript camelCase.
      // A future interceptor in `apiClient` can handle conversion to snake_case if needed.
      const payload = {
        fullName,
        email,
        password,
        accountType,
        ...(acceptedTermsVersion ? { acceptedTermsVersion } : {}),
        ...(emailCode ? { emailCode } : {}),
      };
      // Make a POST request to the /api/auth/register endpoint.
      const response = await apiClient.post('/api/auth/register', payload);
      // Return the data from the successful response.
      return response.data;
    } catch (error) {
      if (error.code === 'ERR_CANCELED') throw error;
      // Log the technical error for developer debugging.
      console.error('Error during registration:', error);
      // Re-throw the server's words with its status, code and extra fields (Phase 1.65, SOT-4.5): the page sorts a
      // refusal by its code, so 'Sign in instead' follows ACCOUNT_EXISTS only, never any other 400.
      throw authError(error, 'Registration failed. Please try again.');
    }
  },

  /**
   * Whether the sign-in pages may email (Phase 1.65, SOT-4.5, D21): { accountEmails }. Never throws: any failure,
   * a 404 from an older server included, is { accountEmails: false }, so the pages stay exactly as they were.
   */
  options: async () => {
    try {
      const response = await apiClient.get('/api/auth/options');
      return readOptions(response.data);
    } catch {
      return readOptions(null);
    }
  },

  /**
   * Asks for a sign-up code for `email` (Phase 1.65, SOT-4.2): { expiresInMinutes, resendAfterSeconds }, the same answer
   * for every address. A refusal carries its status, code and retryAfterSeconds (TOO_MANY_CODES). `side` is only for the
   * email to an address that has an account already: its button leads to that side's sign-in (Phase 1.71).
   */
  sendSignupCode: async (email, side) => {
    try {
      const response = await apiClient.post('/api/auth/signup-code', { email, ...(side ? { side } : {}) });
      return readCodeSent(response.data);
    } catch (error) {
      if (error.code === 'ERR_CANCELED') throw error;
      throw authError(error, "Couldn't send the code. Try again.");
    }
  },

  /**
   * Asks for a reset link for `email` (Phase 1.65, SOT-5.2): the same 202 for every address. A refusal keeps its status.
   * `side`, 'parent' or 'teacher', says whose page the link opens (Phase 1.71).
   */
  forgotPassword: async (email, side) => {
    try {
      await apiClient.post('/api/auth/forgot-password', { email, ...(side ? { side } : {}) });
    } catch (error) {
      if (error.code === 'ERR_CANCELED') throw error;
      throw authError(error, "Couldn't send the link. Try again.");
    }
  },

  /**
   * Sends a login request to the backend using the OAuth2 Password Flow.
   *
   * @param {string} email - The user's email.
   * @param {string} password - The user's password.
   * @returns {Promise<object>} A promise that resolves to the token object
   *                            (e.g., { access_token, token_type }) on success.
   * @throws {Error} Throws an error with a user-friendly message on failure.
   */
  login: async (email, password) => {
    try {
      // The OAuth2 Password Flow requires `application/x-www-form-urlencoded` data.
      // URLSearchParams is the standard browser API to create this format.
      const formData = new URLSearchParams();
      formData.append('username', email); // The backend's form expects the email in the 'username' field.
      formData.append('password', password); // The password goes in the 'password' field.

      // Make a POST request, explicitly setting the Content-Type for maximum robustness.
      const response = await apiClient.post('/api/auth/token', formData, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      });

      // On success, return the data, which will be the token object.
      return response.data;
    } catch (error) {
      if (error.code === 'ERR_CANCELED') throw error;
      console.error('Error during login:', error);
      throw authError(error, 'Login failed. Please check your credentials.');
    }
  },

  /**
   * Fetches the profile of the currently authenticated user using their stored token.
   *
   * This function relies on the `apiClient`'s request interceptor to
   * automatically attach the necessary `Authorization: Bearer <token>` header.
   *
   * @returns {Promise<object>} A promise that resolves to the current user's
   *                            profile data on success.
   * @throws {Error} Throws an error if the token is invalid or the session has expired.
   */
  getMe: async () => {
    try {
      // Make a simple GET request to the protected /api/auth/me endpoint.
      const response = await apiClient.get('/api/auth/me');

      // Return the user profile data.
      return response.data;
    } catch (error) {
      if (error.code === 'ERR_CANCELED') throw error;
      // This error will be triggered if the token is invalid, expired, or missing.
      // The `useAuth` hook will handle this to log the user out.
      console.error('Error fetching current user profile (/me):', error);
      const errorMessage = error.response?.data?.detail || 'Your session has expired. Please log in again.';
      // The call's own error is its cause: restore() signs out only on a 401 or 403 (Phase 1.69, R2-Q41).
      throw new Error(errorMessage, { cause: error });
    }
  },

  /** Changes the display name; the menu and other tabs read the account again. A refusal carries the server's detail. */
  updateName: async (fullName) => {
    await apiClient.patch('/api/auth/me', { fullName });
    window.dispatchEvent(new Event('mst-account-changed'));
    localStorage.setItem('mst-account-update', String(Date.now()));
  },

  /** Changes the password, which signs every session out; the caller signs this one out too. */
  changePassword: async (currentPassword, newPassword) => {
    await apiClient.post('/api/auth/change-password', { currentPassword, newPassword });
  },

  /** Accepts the current terms (Phase 1.53): the server records the version and the time. */
  acceptTerms: async (version) => {
    await apiClient.post('/api/auth/terms', { version });
  },

  /** "Later" on the terms dialog (Phase 1.53): the server notes they were shown, and stops saying they are needed for 24 hours. */
  termsLater: async (version) => {
    await apiClient.post('/api/auth/terms/later', { version });
  },

  /**
   * Sets a new password from a one-time reset link (Phase 1.53; Phase 1.65, SOT-5.3): it works once, within 1 hour for an
   * emailed link or 24 hours for one the owner made, and signs every session out.
   */
  resetPassword: async (token, newPassword) => {
    await apiClient.post('/api/auth/reset-password', { token, new_password: newPassword });
  },
};

export default authService;
