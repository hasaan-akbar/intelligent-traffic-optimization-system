import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PrimaryButton } from '../components/common/Button';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { FormField, getInputClasses } from '../components/common/FormField';
import { IllustrativeBadge } from '../components/common/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { validateLoginForm } from '../utils/validation';

export default function Login() {
  const auth = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState({ email: '', password: '' });
  const [formError, setFormError] = useState('');
  const [forgotNotice, setForgotNotice] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [previewSuccess, setPreviewSuccess] = useState(null);

  const handleEmailChange = (event) => {
    const nextValue = event.target.value;
    setEmail(nextValue);
    if (fieldErrors.email) {
      setFieldErrors((prev) => ({ ...prev, email: '' }));
    }
    if (formError) setFormError('');
    if (previewSuccess) setPreviewSuccess(null);
  };

  const handlePasswordChange = (event) => {
    const nextValue = event.target.value;
    setPassword(nextValue);
    if (fieldErrors.password) {
      setFieldErrors((prev) => ({ ...prev, password: '' }));
    }
    if (formError) setFormError('');
    if (previewSuccess) setPreviewSuccess(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setForgotNotice(false);
    setPreviewSuccess(null);

    const validation = validateLoginForm({ email, password });
    setFieldErrors({
      email: validation.errors.email || '',
      password: validation.errors.password || '',
    });

    if (!validation.valid) {
      setFormError('Please correct the highlighted fields before signing in.');
      return;
    }

    setFormError('');
    setIsSubmitting(true);

    try {
      if (auth?.isLiveMode && auth?.login) {
        await auth.login({
          email: email.trim(),
          password,
          remember: rememberMe,
        });
        navigate('/dashboard', { replace: true });
        return;
      }

      let signedInPreview;
      if (auth?.loginPreview) {
        signedInPreview = await auth.loginPreview({
          email: email.trim(),
          password,
          remember: rememberMe,
        });
      } else {
        await new Promise((resolve) => setTimeout(resolve, 600));
        signedInPreview = {
          email: email.trim(),
          remember: rememberMe,
          isMockSession: true,
        };
      }
      setPreviewSuccess(signedInPreview);
    } catch (err) {
      setFormError(err?.detail || err?.message || 'Unable to sign in. Check your credentials and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <header className="flex flex-col gap-1.5">
        <h2 className="font-headline text-headline-md text-on-surface">Welcome back</h2>
        <p className="font-body text-body-md text-on-surface-variant">
          Sign in with your institutional credentials to access simulations and signal controllers.
        </p>
      </header>

      {/* Form-level Error Banner */}
      {formError ? (
        <ErrorMessage
          variant="banner"
          title="Authentication check failed"
          message={formError}
        />
      ) : null}

      {/* Frontend-Only Preview Success Feedback (No Backend Auth Claimed) */}
      {previewSuccess ? (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col gap-2.5 p-3.5 rounded bg-success-container/70 border border-success/40 text-on-success-container"
        >
          <div className="flex items-start gap-3">
            <span
              className="material-symbols-outlined text-[18px] text-success shrink-0 mt-0.5"
              aria-hidden="true"
            >
              check_circle
            </span>
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-label text-label-md text-on-success-container">
                  Preview form check passed
                </span>
                <IllustrativeBadge label="Frontend mock only" />
              </div>
              <span className="font-body text-body-sm text-on-success-container/90">
                UI interaction verified for{' '}
                <span className="font-mono text-mono-sm">{previewSuccess.email}</span>. No live
                backend authentication has occurred yet.
              </span>
            </div>
          </div>
          <div className="pl-7">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 font-label text-label-md text-on-success-container underline hover:text-on-primary-container"
            >
              <span>Continue to Dashboard preview</span>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </div>
      ) : null}

      {/* Forgot Password Notice (Frontend-Only Phase) */}
      {forgotNotice ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-3 p-3.5 rounded bg-surface-container-high border border-outline-variant text-on-surface"
        >
          <span
            className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5"
            aria-hidden="true"
          >
            info
          </span>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-md text-on-surface">
              Password recovery unavailable in UI preview
            </span>
            <span className="font-body text-body-sm text-on-surface-variant">
              Contact your ITSOS administrator or wait until FastAPI authentication is integrated.
            </span>
          </div>
        </div>
      ) : null}

      <form id="login-form" onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        {/* Email Address Input */}
        <FormField
          id="login-email"
          label="Email address"
          icon="mail"
          error={fieldErrors.email}
        >
          <input
            id="login-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            value={email}
            onChange={handleEmailChange}
            disabled={isSubmitting}
            placeholder="e.rostova@itsos-lab.edu"
            aria-invalid={fieldErrors.email ? 'true' : 'false'}
            aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
            className={getInputClasses({
              hasError: Boolean(fieldErrors.email),
              hasLeadingIcon: true,
            })}
          />
        </FormField>

        {/* Password Input with Visibility Toggle */}
        <FormField
          id="login-password"
          label="Password"
          icon="lock"
          error={fieldErrors.password}
        >
          <input
            id="login-password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            minLength={8}
            value={password}
            onChange={handlePasswordChange}
            disabled={isSubmitting}
            placeholder="Enter your password"
            aria-invalid={fieldErrors.password ? 'true' : 'false'}
            aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
            className={getInputClasses({
              hasError: Boolean(fieldErrors.password),
              hasLeadingIcon: true,
              hasTrailingIcon: true,
            })}
          />
          <button
            type="button"
            id="toggle-password-btn"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {showPassword ? 'visibility_off' : 'visibility'}
            </span>
          </button>
        </FormField>

        {/* Remember Me & Forgot Password */}
        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor="remember-me"
            className="inline-flex items-center gap-2 cursor-pointer select-none"
          >
            <input
              id="remember-me"
              name="remember"
              type="checkbox"
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
              disabled={isSubmitting}
              className="w-4 h-4 rounded-sm bg-surface-container-low border-outline-variant text-primary-container focus:ring-primary focus:ring-offset-0"
            />
            <span className="font-body text-body-sm text-on-surface-variant">Remember me</span>
          </label>

          <button
            type="button"
            onClick={() => setForgotNotice((prev) => !prev)}
            className="font-label text-label-md text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded-sm"
          >
            Forgot password?
          </button>
        </div>

        {/* Primary Sign In Button */}
        <PrimaryButton
          id="sign-in-btn"
          type="submit"
          loading={isSubmitting}
          aria-busy={isSubmitting}
          className="w-full"
        >
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </PrimaryButton>
      </form>

      {/* Account Creation Link */}
      <footer className="pt-4 border-t border-outline-variant flex items-center justify-center gap-1.5">
        <span className="font-body text-body-sm text-on-surface-variant">
          Need researcher access?
        </span>
        <Link
          to="/register"
          className="font-label text-label-md text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded-sm"
        >
          Create an account
        </Link>
      </footer>
    </>
  );
}
