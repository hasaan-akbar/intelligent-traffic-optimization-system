import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import {
  clearAccessToken,
  getAccessToken,
  onUnauthorized,
  setAccessToken,
} from '../services/apiClient';
import { authApi } from '../services/authApi';

export const AuthContext = createContext(null);

function derivePreviewName(email) {
  const localPart = String(email || '').split('@')[0] || 'Researcher';
  return localPart
    .split(/[._-]+/)
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(' ');
}

function formatRoleLabel(role) {
  if (!role) return 'Registered User';
  if (role === 'admin') return 'Administrator';
  if (role === 'researcher') return 'Researcher';
  if (role === 'registered_user') return 'Registered User';
  return role;
}

function normalizeUser(rawUser) {
  if (!rawUser) return null;
  return {
    id: rawUser.id,
    name: rawUser.name,
    email: rawUser.email,
    role: rawUser.role,
    roleLabel: formatRoleLabel(rawUser.role),
    is_active: rawUser.is_active !== undefined ? Boolean(rawUser.is_active) : true,
    created_at: rawUser.created_at,
    isMockSession: false,
  };
}

/**
 * Real JWT Authentication Provider backed by Express + MySQL (/api/auth/* & /api/users/*).
 * When `mockDelayMs` is explicitly supplied by isolated legacy UI unit tests, the
 * preview harness methods (`loginPreview`, `registerPreview`, `logoutPreview`) remain
 * available so existing component unit tests stay deterministic without a live server.
 */
export function AuthProvider({ children, mockDelayMs = undefined, liveMode = undefined }) {
  const isVitest =
    typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.MODE === 'test';
  const isLiveMode =
    liveMode !== undefined ? Boolean(liveMode) : mockDelayMs === undefined && !isVitest;

  const [session, setSession] = useState(null);
  const [isLoading, setIsLoading] = useState(() => (isLiveMode ? Boolean(getAccessToken()) : false));
  const [authError, setAuthError] = useState(null);

  // Restore real JWT session on mount via GET /api/auth/me
  useEffect(() => {
    if (!isLiveMode) return undefined;

    let active = true;
    const token = getAccessToken();

    if (token) {
      setIsLoading(true);
      authApi
        .getMe()
        .then((me) => {
          if (!active) return;
          setSession(normalizeUser(me));
          setAuthError(null);
        })
        .catch(() => {
          if (!active) return;
          clearAccessToken();
          setSession(null);
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
    } else {
      setIsLoading(false);
    }

    const unsubscribe = onUnauthorized((err) => {
      if (!active) return;
      setSession(null);
      setAuthError(err?.detail || 'Session expired. Please sign in again.');
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [isLiveMode]);

  const login = useCallback(async ({ email, password, remember = false }) => {
    setAuthError(null);
    const data = await authApi.login({
      email: String(email || '').trim(),
      password,
      remember: Boolean(remember),
    });
    if (data?.access_token) {
      setAccessToken(data.access_token, { remember: Boolean(remember) });
    }
    const normalized = normalizeUser(data?.user);
    setSession(normalized);
    return normalized;
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    setAuthError(null);
    const data = await authApi.register({
      name: String(name || '').trim(),
      email: String(email || '').trim(),
      password,
    });
    if (data?.access_token) {
      setAccessToken(data.access_token, { remember: false });
    }
    const normalized = normalizeUser(data?.user);
    setSession(normalized);
    return normalized;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getAccessToken()) {
        await authApi.logout();
      }
    } catch {
      // Clear local session even if server token already expired
    } finally {
      clearAccessToken();
      setSession(null);
      setAuthError(null);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const profile = await authApi.getProfile();
    const normalized = normalizeUser(profile);
    setSession(normalized);
    return normalized;
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const updated = await authApi.updateProfile(payload);
    const normalized = normalizeUser(updated);
    setSession(normalized);
    return normalized;
  }, []);

  const changePassword = useCallback(async ({ current_password, new_password }) => {
    return authApi.changePassword({ current_password, new_password });
  }, []);

  // Legacy isolated preview methods (only active when mockDelayMs prop is passed by UI tests)
  const loginPreview = useCallback(
    ({ email, password, remember = false }) => {
      if (isLiveMode) {
        return login({ email, password, remember });
      }
      return new Promise((resolve, reject) => {
        setTimeout(() => {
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
      });
    },
    [isLiveMode, login, mockDelayMs]
  );

  const registerPreview = useCallback(
    ({ name, email, password }) => {
      if (isLiveMode) {
        return register({ name, email, password });
      }
      return new Promise((resolve, reject) => {
        setTimeout(() => {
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
      });
    },
    [isLiveMode, register, mockDelayMs]
  );

  const logoutPreview = useCallback(() => {
    if (isLiveMode) {
      return logout();
    }
    setSession(null);
    return undefined;
  }, [isLiveMode, logout]);

  const value = useMemo(
    () => ({
      user: session,
      isAuthenticated: Boolean(session),
      isLoading,
      isLiveMode,
      isMockSession: Boolean(session?.isMockSession),
      authError,
      login,
      register,
      logout,
      refreshProfile,
      updateProfile,
      changePassword,
      loginPreview,
      registerPreview,
      logoutPreview,
    }),
    [
      session,
      isLoading,
      isLiveMode,
      authError,
      login,
      register,
      logout,
      refreshProfile,
      updateProfile,
      changePassword,
      loginPreview,
      registerPreview,
      logoutPreview,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthContext;
