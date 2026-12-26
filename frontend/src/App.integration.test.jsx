import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from './App';
import { AuthProvider } from './context/AuthContext';
import { resetExperimentsStore } from './hooks/useExperiments';

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

function renderAppAt(initialPath = '/dashboard', mockDelayMs = 0) {
  return render(
    <AuthProvider mockDelayMs={mockDelayMs}>
      <MemoryRouter
        initialEntries={[initialPath]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('ITSOS Full Frontend Routing & Integration Verification', () => {
  beforeEach(() => {
    resetExperimentsStore();
  });

  const AUTH_ROUTES = [
    { path: '/login', heading: /Welcome back/i },
    { path: '/register', heading: /Create account/i },
  ];

  const WORKSPACE_ROUTES = [
    { path: '/dashboard', navLabel: 'Dashboard', navbarTitle: /Traffic Intelligence Dashboard/i },
    { path: '/intersections', navLabel: 'Intersections', navbarTitle: /Intersections Management/i },
    { path: '/simulation', navLabel: 'Simulations', navbarTitle: /Traffic Simulation \(SUMO \/ TraCI\)/i },
    { path: '/video-analysis', navLabel: 'Video Analysis', navbarTitle: /Traffic Video Analysis/i },
    { path: '/ga-optimization', navLabel: 'GA Optimization', navbarTitle: /Genetic Algorithm Optimization/i },
    { path: '/rl-training', navLabel: 'RL Training', navbarTitle: /Reinforcement Learning Training/i },
    { path: '/experiments', navLabel: 'Experiments', navbarTitle: /Experiments Registry/i },
    { path: '/comparison', navLabel: 'Comparison', navbarTitle: /Controller Comparison/i },
    { path: '/reports', navLabel: 'Reports', navbarTitle: /Reports & Analytics/i },
  ];

  it.each(AUTH_ROUTES)('renders auth route $path cleanly inside AuthLayout', ({ path, heading }) => {
    renderAppAt(path);
    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
  });

  it.each(WORKSPACE_ROUTES)(
    'renders workspace route $path with active Sidebar highlight and Navbar title',
    ({ path, navLabel, navbarTitle }) => {
      renderAppAt(path);
      expect(screen.getByRole('heading', { level: 1, name: navbarTitle })).toBeInTheDocument();
      const sidebar = screen.getByRole('complementary', { name: /Sidebar Navigation/i });
      const activeLink = within(sidebar).getByRole('link', { name: navLabel });
      expect(activeLink).toHaveAttribute('aria-current', 'page');
    }
  );

  it('redirects root (/) and unknown routes (*) to /dashboard', () => {
    const { unmount } = renderAppAt('/');
    expect(
      screen.getByRole('heading', { level: 1, name: /Traffic Intelligence Dashboard/i })
    ).toBeInTheDocument();
    unmount();

    renderAppAt('/non-existent-route');
    expect(
      screen.getByRole('heading', { level: 1, name: /Traffic Intelligence Dashboard/i })
    ).toBeInTheDocument();
  });

  it('navigates across pages via Sidebar links, opens/closes Mobile Navigation Drawer, and preserves session experiments', () => {
    renderAppAt('/dashboard');

    const sidebar = screen.getByRole('complementary', { name: /Sidebar Navigation/i });

    // Navigate to Experiments and create a new session experiment
    fireEvent.click(within(sidebar).getByRole('link', { name: 'Experiments' }));
    expect(screen.getByRole('heading', { level: 1, name: /Experiments Registry/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Create Experiment/i }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Experiment Name/i), {
      target: { value: 'Cross-Route Session Check' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Create Experiment/i }));
    expect(screen.getByText('Cross-Route Session Check')).toBeInTheDocument();

    // Navigate away to Comparison, then back to Experiments — created experiment persists
    fireEvent.click(within(sidebar).getByRole('link', { name: 'Comparison' }));
    expect(screen.getByRole('heading', { level: 1, name: /Controller Comparison/i })).toBeInTheDocument();

    fireEvent.click(within(sidebar).getByRole('link', { name: 'Experiments' }));
    expect(screen.getByText('Cross-Route Session Check')).toBeInTheDocument();

    // Test responsive Mobile Navigation Drawer open & close via Escape
    fireEvent.click(screen.getByRole('button', { name: /Open navigation menu/i }));
    expect(screen.getByRole('dialog', { name: /Mobile Navigation/i })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: /Mobile Navigation/i })).not.toBeInTheDocument();
  });

  it('wires Login preview session into Navbar profile and clears session on Sign out', async () => {
    renderAppAt('/login', 0);

    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'hasaan.akbar@comsats.edu.pk' },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: 'StrongPass1!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    const continueLink = await screen.findByRole('link', {
      name: /Continue to Dashboard preview/i,
    });
    fireEvent.click(continueLink);

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: /Traffic Intelligence Dashboard/i })
      ).toBeInTheDocument();
    });

    // Navbar displays derived signed-in user name and initials
    expect(screen.getByText('Hasaan Akbar')).toBeInTheDocument();
    expect(screen.getByText('HA')).toBeInTheDocument();

    // Sign out via Navbar profile menu returns cleanly to /login
    fireEvent.click(screen.getByRole('button', { name: /Hasaan Akbar/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Sign out/i }));
    expect(screen.getByRole('heading', { name: /Welcome back/i })).toBeInTheDocument();
  });
});
