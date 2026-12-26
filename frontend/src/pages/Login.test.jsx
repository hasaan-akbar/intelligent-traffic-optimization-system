import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';

function renderLoginRoute(mockDelayMs = 40) {
  return render(
    <AuthProvider mockDelayMs={mockDelayMs}>
      <MemoryRouter initialEntries={['/login']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('ITSOS Login Page', () => {
  it('renders branding, form controls, and register link inside AuthLayout', () => {
    renderLoginRoute();
    expect(screen.getByText(/Intelligent Traffic Signal Optimization System/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Welcome back/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Password$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Remember me/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Forgot password\?/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign in/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Create an account/i })).toHaveAttribute(
      'href',
      '/register'
    );
  });

  it('displays inline validation errors when submitting an empty form', () => {
    renderLoginRoute();
    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));

    expect(screen.getByText(/Authentication check failed/i)).toBeInTheDocument();
    expect(screen.getByText(/Email address is required\./i)).toBeInTheDocument();
    expect(screen.getByText(/Password is required\./i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Email address/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/^Password$/i)).toHaveAttribute('aria-invalid', 'true');
  });

  it('rejects invalid email format and short passwords with inline feedback', () => {
    renderLoginRoute();
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'not-an-email' },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: '12345' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));

    expect(screen.getByText(/Enter a valid email address\./i)).toBeInTheDocument();
    expect(screen.getByText(/Password must be at least 8 characters\./i)).toBeInTheDocument();
  });

  it('toggles password visibility with accessible aria-pressed state', () => {
    renderLoginRoute();
    const passwordInput = screen.getByLabelText(/^Password$/i);
    const toggleBtn = screen.getByRole('button', { name: /Show password/i });

    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(toggleBtn);
    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: /Hide password/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    fireEvent.click(screen.getByRole('button', { name: /Hide password/i }));
    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  it('shows button loading state and temporary frontend mock success feedback without claiming live auth', async () => {
    renderLoginRoute(50);
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'hasaan@comsats.edu.pk' },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: 'StrongPass123!' },
    });
    fireEvent.click(screen.getByLabelText(/Remember me/i));
    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));

    const loadingBtn = screen.getByRole('button', { name: /Signing in…/i });
    expect(loadingBtn).toBeDisabled();
    expect(loadingBtn).toHaveAttribute('aria-busy', 'true');

    await waitFor(() => {
      expect(screen.getByText(/Preview form check passed/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/No live backend authentication has occurred yet\./i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign in/i })).toBeEnabled();
  });

  it('shows error banner on mock failure and navigates cleanly to /register', async () => {
    renderLoginRoute(20);
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'hasaan@comsats.edu.pk' },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: 'invalidpass' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));

    await waitFor(() => {
      expect(screen.getByText(/Preview sign-in rejected for demonstration/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('link', { name: /Create an account/i }));
    expect(screen.getByRole('heading', { name: /Create account/i })).toBeInTheDocument();
  });
});
