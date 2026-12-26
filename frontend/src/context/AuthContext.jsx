import { createContext, useCallback, useMemo, useState } from 'react';

/**
 * TEMPORARY FRONTEND-ONLY AUTH CONTEXT (UI PREVIEW MOCK)
 *
 * Strictly isolated for frontend UI development prior to FastAPI integration.
 * Does NOT authenticate against any backend, database, or external identity provider.
 * Will be replaced by services/authApi.js calls (POST /api/auth/login & /register)
 * during backend integration.
 */
export const AuthContext = createContext(null);

const MOCK_AUTH_DELAY_MS = 600;

function derivePreviewName(email) {
  const localPart = String(email || '').split('@')[0] || 'Researcher';
  return localPart
    .split(/[._-]+/)
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(' ');
}

export function AuthProvider({ children, mockDelayMs = MOCK_AUTH_DELAY_MS }) {
  const [session, setSession] = useState(null);

  const loginPreview = useCallback(
    ({ email, password, remember = false }) =>
      new Promise((resolve, reject) => {
        setTimeout(() => {
          // Clearly isolated demo trigger for inspecting error-state UI without a backend
          if (String(password).toLowerCase() === 'invalidpass') {
            reject(
              new Error(
                'Preview sign-in rejected for demonstration. Check your credentials and try again.'
              )
            );
            return;
          }

          const previewUser = {
            name: derivePreviewName(email),
            email: String(email).trim(),
            role: 'Registered User',
            remember,
            isMockSession: true,
          };

          setSession(previewUser);
          resolve(previewUser);
        }, mockDelayMs);
      }),
    [mockDelayMs]
  );

  const registerPreview = useCallback(
    ({ name, email }) =>
      new Promise((resolve, reject) => {
        setTimeout(() => {
          // Clearly isolated demo trigger for inspecting duplicate-account UI error state
          if (String(email || '').trim().toLowerCase() === 'existing@itsos-lab.edu') {
            reject(
              new Error(
                'Preview registration rejected: this sample email is already registered.'
              )
            );
            return;
          }

          resolve({
            name: String(name || '').trim(),
            email: String(email || '').trim(),
            role: 'Registered User',
            isMockSession: true,
          });
        }, mockDelayMs);
      }),
    [mockDelayMs]
  );

  const logoutPreview = useCallback(() => {
    setSession(null);
  }, []);

  const value = useMemo(
    () => ({
      user: session,
      isAuthenticated: Boolean(session),
      isMockSession: Boolean(session?.isMockSession),
      loginPreview,
      registerPreview,
      logoutPreview,
    }),
    [session, loginPreview, registerPreview, logoutPreview]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthContext;
