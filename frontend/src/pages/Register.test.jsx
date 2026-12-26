import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';

function renderRegisterRoute(mockDelayMs = 40) {
  return render(
    <AuthProvider mockDelayMs={mockDelayMs}>
      <MemoryRouter initialEntries={['/register']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('ITSOS Registration Page', () => {
  it('renders all registration inputs, strength indicator, terms checkbox, and login link inside AuthLayout', () => {
    renderRegisterRoute();
    expect(screen.getByText(/Intelligent Traffic Signal Optimization System/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Create account/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Password/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Confirm password/i)).toBeInTheDocument();
    expect(screen.getByText(/Strength: Enter password/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/I agree to the/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create account/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Sign in$/i })).toHaveAttribute('href', '/login');
  });

  it('validates all required fields and terms acceptance on empty submit', () => {
    renderRegisterRoute();
    fireEvent.click(screen.getByRole('button', { name: /Create account/i }));

    expect(screen.getByText(/Unable to create account/i)).toBeInTheDocument();
    expect(screen.getByText(/Full name is required\./i)).toBeInTheDocument();
    expect(screen.getByText(/Email address is required\./i)).toBeInTheDocument();
    expect(screen.getByText(/Password is required\./i)).toBeInTheDocument();
    expect(screen.getByText(/Please confirm your password\./i)).toBeInTheDocument();
    expect(
      screen.getByText(/You must accept the Terms and Conditions to continue\./i)
    ).toBeInTheDocument();
  });

  it('updates password strength indicator dynamically and validates email + password matching', () => {
    renderRegisterRoute();
    const passInput = screen.getByLabelText(/^Password/i);

    fireEvent.change(passInput, { target: { value: 'abc' } });
    expect(screen.getByText(/Strength: Weak/i)).toBeInTheDocument();

    fireEvent.change(passInput, { target: { value: 'Abcdefgh' } });
    expect(screen.getByText(/Strength: Fair/i)).toBeInTheDocument();

    fireEvent.change(passInput, { target: { value: 'Abcdefg1' } });
    expect(screen.getByText(/Strength: Good/i)).toBeInTheDocument();

    fireEvent.change(passInput, { target: { value: 'Abcdefg1!' } });
    expect(screen.getByText(/Strength: Strong/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Full name/i), {
      target: { value: 'Hasaan Akbar' },
    });
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'bad-email' },
    });
    fireEvent.change(screen.getByLabelText(/^Confirm password/i), {
      target: { value: 'Different1!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create account/i }));

    expect(screen.getByText(/Enter a valid email address\./i)).toBeInTheDocument();
    expect(screen.getByText(/Passwords do not match\./i)).toBeInTheDocument();
    expect(
      screen.getByText(/You must accept the Terms and Conditions to continue\./i)
    ).toBeInTheDocument();
  });

  it('toggles visibility independently for password and confirm password fields', () => {
    renderRegisterRoute();
    const passInput = screen.getByLabelText(/^Password/i);
    const confirmInput = screen.getByLabelText(/^Confirm password/i);

    expect(passInput).toHaveAttribute('type', 'password');
    expect(confirmInput).toHaveAttribute('type', 'password');

    fireEvent.click(screen.getByRole('button', { name: /^Show password$/i }));
    expect(passInput).toHaveAttribute('type', 'text');
    expect(confirmInput).toHaveAttribute('type', 'password');

    fireEvent.click(screen.getByRole('button', { name: /^Show confirm password$/i }));
    expect(confirmInput).toHaveAttribute('type', 'text');
  });

  it('shows loading state and frontend-only preview success feedback on valid submission', async () => {
    renderRegisterRoute(50);
    fireEvent.change(screen.getByLabelText(/Full name/i), {
      target: { value: 'Mansoor Ali Khan' },
    });
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'mansoor@comsats.edu.pk' },
    });
    fireEvent.change(screen.getByLabelText(/^Password/i), {
      target: { value: 'StrongPass1!' },
    });
    fireEvent.change(screen.getByLabelText(/^Confirm password/i), {
      target: { value: 'StrongPass1!' },
    });
    fireEvent.click(screen.getByLabelText(/I agree to the/i));
    fireEvent.click(screen.getByRole('button', { name: /Create account/i }));

    const loadingBtn = screen.getByRole('button', { name: /Creating account…/i });
    expect(loadingBtn).toBeDisabled();
    expect(loadingBtn).toHaveAttribute('aria-busy', 'true');

    await waitFor(() => {
      expect(screen.getByText(/Registration preview validated/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/No server account has been created yet\./i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create account/i })).toBeEnabled();
  });

  it('handles preview duplicate-email rejection and navigates cleanly to /login', async () => {
    renderRegisterRoute(20);
    fireEvent.change(screen.getByLabelText(/Full name/i), {
      target: { value: 'Existing User' },
    });
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'existing@itsos-lab.edu' },
    });
    fireEvent.change(screen.getByLabelText(/^Password/i), {
      target: { value: 'StrongPass1!' },
    });
    fireEvent.change(screen.getByLabelText(/^Confirm password/i), {
      target: { value: 'StrongPass1!' },
    });
    fireEvent.click(screen.getByLabelText(/I agree to the/i));
    fireEvent.click(screen.getByRole('button', { name: /Create account/i }));

    await waitFor(() => {
      expect(screen.getByText(/this sample email is already registered/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('link', { name: /^Sign in$/i }));
    expect(screen.getByRole('heading', { name: /Welcome back/i })).toBeInTheDocument();
  });
});
