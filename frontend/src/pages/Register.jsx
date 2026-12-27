import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PrimaryButton } from '../components/common/Button';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { FormField, getInputClasses } from '../components/common/FormField';
import { IllustrativeBadge } from '../components/common/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { evaluatePasswordStrength, validateRegisterForm } from '../utils/validation';

const STRENGTH_BAR_TONES = {
  neutral: 'bg-surface-container-highest',
  error: 'bg-error',
  warning: 'bg-warning',
  primary: 'bg-primary-container',
  success: 'bg-success',
};

const INITIAL_ERRORS = {
  fullName: '',
  email: '',
  password: '',
  confirmPassword: '',
  acceptedTerms: '',
};

export default function Register() {
  const auth = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [termsInfoOpen, setTermsInfoOpen] = useState(false);

  const [fieldErrors, setFieldErrors] = useState(INITIAL_ERRORS);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [previewSuccess, setPreviewSuccess] = useState(null);

  const passwordStrength = useMemo(() => evaluatePasswordStrength(password), [password]);
  const activeBarClass = STRENGTH_BAR_TONES[passwordStrength.tone] || STRENGTH_BAR_TONES.neutral;

  const clearFieldFeedback = (fieldKey) => {
    if (fieldErrors[fieldKey]) {
      setFieldErrors((prev) => ({ ...prev, [fieldKey]: '' }));
    }
    if (formError) setFormError('');
    if (previewSuccess) setPreviewSuccess(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setPreviewSuccess(null);

    const validation = validateRegisterForm({
      fullName,
      email,
      password,
      confirmPassword,
      acceptedTerms,
    });

    setFieldErrors({
      fullName: validation.errors.fullName || '',
      email: validation.errors.email || '',
      password: validation.errors.password || '',
      confirmPassword: validation.errors.confirmPassword || '',
      acceptedTerms: validation.errors.acceptedTerms || '',
    });

    if (!validation.valid) {
      setFormError('Review the required fields and password requirements below.');
      return;
    }

    setFormError('');
    setIsSubmitting(true);

    try {
      if (auth?.isLiveMode && auth?.register) {
        await auth.register({
          name: fullName.trim(),
          email: email.trim(),
          password,
        });
        navigate('/dashboard', { replace: true });
        return;
      }

      let createdPreview;
      if (auth?.registerPreview) {
        createdPreview = await auth.registerPreview({
          name: fullName.trim(),
          email: email.trim(),
          password,
        });
      } else {
        await new Promise((resolve) => setTimeout(resolve, 600));
        createdPreview = {
          name: fullName.trim(),
          email: email.trim(),
          role: 'Registered User',
          isMockSession: true,
        };
      }
      setPreviewSuccess(createdPreview);
    } catch (err) {
      setFormError(err?.detail || err?.message || 'Unable to complete registration.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <header className="flex flex-col gap-1.5">
        <h2 className="font-headline text-headline-md text-on-surface">Create account</h2>
        <p className="font-body text-body-md text-on-surface-variant">
          Register an institutional account to configure SUMO networks and signal optimization
          experiments.
        </p>
      </header>

      {/* Frontend-Only Preview Success Feedback (No Backend Account Created) */}
      {previewSuccess ? (
        <div
          id="register-success-banner"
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
                  Registration preview validated
                </span>
                <IllustrativeBadge label="Frontend mock only" />
              </div>
              <span className="font-body text-body-sm text-on-success-container/90">
                Form submission verified for{' '}
                <span className="font-mono text-mono-sm">{previewSuccess.email}</span>. No server
                account has been created yet.
              </span>
            </div>
          </div>
          <div className="pl-7">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 font-label text-label-md text-on-success-container underline hover:text-on-primary-container"
            >
              <span>Proceed to Sign in</span>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </div>
      ) : null}

      {/* Form-level Error Banner */}
      {formError ? (
        <ErrorMessage
          variant="banner"
          title="Unable to create account"
          message={formError}
        />
      ) : null}

      {/* Terms & Data Policy Inline Notice */}
      {termsInfoOpen ? (
        <div
          role="region"
          aria-label="Terms and Conditions Summary"
          className="flex items-start gap-3 p-3.5 rounded bg-surface-container-high border border-outline-variant text-on-surface"
        >
          <span
            className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5"
            aria-hidden="true"
          >
            policy
          </span>
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-md text-on-surface">
              ITSOS Academic &amp; Simulation Policy
            </span>
            <p className="font-body text-body-sm text-on-surface-variant">
              ITSOS operates exclusively in a simulated SUMO environment for academic research and
              never controls live public-road traffic signals (NFR-10). Uploaded datasets must
              comply with applicable licensing terms.
            </p>
          </div>
        </div>
      ) : null}

      <form id="register-form" onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {/* Full Name */}
        <FormField
          id="reg-name"
          label="Full name"
          required
          icon="person"
          error={fieldErrors.fullName}
        >
          <input
            id="reg-name"
            name="fullName"
            type="text"
            autoComplete="name"
            required
            value={fullName}
            onChange={(event) => {
              setFullName(event.target.value);
              clearFieldFeedback('fullName');
            }}
            disabled={isSubmitting}
            placeholder="Dr. Elena Rostova"
            aria-invalid={fieldErrors.fullName ? 'true' : 'false'}
            aria-describedby={fieldErrors.fullName ? 'reg-name-error' : undefined}
            className={getInputClasses({
              hasError: Boolean(fieldErrors.fullName),
              hasLeadingIcon: true,
            })}
          />
        </FormField>

        {/* Email Address */}
        <FormField
          id="reg-email"
          label="Email address"
          required
          icon="mail"
          error={fieldErrors.email}
        >
          <input
            id="reg-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              clearFieldFeedback('email');
            }}
            disabled={isSubmitting}
            placeholder="e.rostova@itsos-lab.edu"
            aria-invalid={fieldErrors.email ? 'true' : 'false'}
            aria-describedby={fieldErrors.email ? 'reg-email-error' : undefined}
            className={getInputClasses({
              hasError: Boolean(fieldErrors.email),
              hasLeadingIcon: true,
            })}
          />
        </FormField>

        {/* Password + 4-Bar Strength Indicator */}
        <div className="flex flex-col gap-1.5">
          <FormField
            id="reg-password"
            label="Password"
            required
            icon="lock"
            error={fieldErrors.password}
          >
            <input
              id="reg-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                clearFieldFeedback('password');
              }}
              disabled={isSubmitting}
              placeholder="Minimum 8 characters"
              aria-invalid={fieldErrors.password ? 'true' : 'false'}
              aria-describedby={
                fieldErrors.password
                  ? 'reg-password-feedback reg-password-error'
                  : 'reg-password-feedback'
              }
              className={getInputClasses({
                hasError: Boolean(fieldErrors.password),
                hasLeadingIcon: true,
                hasTrailingIcon: true,
              })}
            />
            <button
              type="button"
              id="toggle-reg-password"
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

          <div id="reg-password-feedback" className="flex flex-col gap-1.5 pt-1">
            <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  data-testid={`strength-bar-${idx + 1}`}
                  className={`h-1.5 rounded-full transition-colors duration-state-change ${
                    idx < passwordStrength.score ? activeBarClass : 'bg-surface-container-highest'
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span
                id="strength-label"
                className="font-label text-label-sm text-on-surface-variant"
              >
                Strength: {passwordStrength.label}
              </span>
              <span className="font-body text-body-sm text-outline">
                8+ chars, number &amp; symbol
              </span>
            </div>
          </div>
        </div>

        {/* Confirm Password */}
        <FormField
          id="reg-confirm"
          label="Confirm password"
          required
          icon="lock"
          error={fieldErrors.confirmPassword}
        >
          <input
            id="reg-confirm"
            name="confirmPassword"
            type={showConfirmPassword ? 'text' : 'password'}
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(event) => {
              setConfirmPassword(event.target.value);
              clearFieldFeedback('confirmPassword');
            }}
            disabled={isSubmitting}
            placeholder="Re-enter your password"
            aria-invalid={fieldErrors.confirmPassword ? 'true' : 'false'}
            aria-describedby={fieldErrors.confirmPassword ? 'reg-confirm-error' : undefined}
            className={getInputClasses({
              hasError: Boolean(fieldErrors.confirmPassword),
              hasLeadingIcon: true,
              hasTrailingIcon: true,
            })}
          />
          <button
            type="button"
            id="toggle-reg-confirm"
            onClick={() => setShowConfirmPassword((prev) => !prev)}
            aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
            aria-pressed={showConfirmPassword}
            className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {showConfirmPassword ? 'visibility_off' : 'visibility'}
            </span>
          </button>
        </FormField>

        {/* Terms and Conditions */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor="reg-terms"
            className="inline-flex items-start gap-2.5 cursor-pointer select-none"
          >
            <input
              id="reg-terms"
              name="terms"
              type="checkbox"
              required
              checked={acceptedTerms}
              onChange={(event) => {
                setAcceptedTerms(event.target.checked);
                clearFieldFeedback('acceptedTerms');
              }}
              disabled={isSubmitting}
              aria-invalid={fieldErrors.acceptedTerms ? 'true' : 'false'}
              aria-describedby={fieldErrors.acceptedTerms ? 'reg-terms-error' : undefined}
              className="mt-0.5 w-4 h-4 rounded-sm bg-surface-container-low border-outline-variant text-primary-container focus:ring-primary focus:ring-offset-0"
            />
            <span className="font-body text-body-sm text-on-surface-variant text-pretty">
              I agree to the{' '}
              <button
                type="button"
                onClick={() => setTermsInfoOpen((prev) => !prev)}
                className="text-primary hover:underline font-medium"
              >
                Terms and Conditions
              </button>{' '}
              and institutional data-usage policy{' '}
              <span className="text-error" aria-hidden="true">
                *
              </span>
            </span>
          </label>
          {fieldErrors.acceptedTerms ? (
            <span id="reg-terms-error" role="alert" className="font-body text-body-sm text-error">
              {fieldErrors.acceptedTerms}
            </span>
          ) : null}
        </div>

        {/* Create Account Primary Button */}
        <PrimaryButton
          id="create-account-btn"
          type="submit"
          loading={isSubmitting}
          aria-busy={isSubmitting}
          className="w-full"
        >
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </PrimaryButton>
      </form>

      {/* Sign In Link */}
      <footer className="pt-4 border-t border-outline-variant flex items-center justify-center gap-1.5">
        <span className="font-body text-body-sm text-on-surface-variant">
          Already have an account?
        </span>
        <Link
          to="/login"
          className="font-label text-label-md text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded-sm"
        >
          Sign in
        </Link>
      </footer>
    </>
  );
}
