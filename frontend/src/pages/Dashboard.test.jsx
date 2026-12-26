import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, describe, expect, it } from 'vitest';
import { AppRoutes } from '../App';
import { RecentExperiments } from '../components/dashboard/RecentExperiments';
import { TrafficChart } from '../components/dashboard/TrafficChart';
import { AuthProvider } from '../context/AuthContext';

beforeAll(() => {
  // jsdom lacks ResizeObserver required by Recharts ResponsiveContainer
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

function renderDashboardRoute() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('ITSOS Main Dashboard', () => {
  it('renders all 4 KPI cards, analytics sections, monitoring schematic, controller benchmarks, and activity feed', () => {
    renderDashboardRoute();

    expect(screen.getByText('Total Intersections')).toBeInTheDocument();
    expect(screen.getByText('Active Simulations')).toBeInTheDocument();
    expect(screen.getByText('Avg. Waiting Time')).toBeInTheDocument();
    expect(screen.getByText('Flow Efficiency')).toBeInTheDocument();
    expect(screen.getByText('24.8 s')).toBeInTheDocument();
    expect(screen.getByText('84.6%')).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: /Traffic Overview/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Intersection Monitoring/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Controller Performance/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Recent Experiments/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Recent Activity/i })).toBeInTheDocument();

    // Illustrative labeling integrity check
    expect(screen.getByText(/Illustrative sample data/i)).toBeInTheDocument();
  });

  it('updates KPI metrics and filtered experiments when date range changes', () => {
    renderDashboardRoute();
    const dateSelect = screen.getByLabelText(/Date and time filter/i);

    fireEvent.change(dateSelect, { target: { value: '1h' } });
    expect(screen.getByText('22.4 s')).toBeInTheDocument();
    expect(screen.getByText('86.2%')).toBeInTheDocument();
    expect(screen.queryByText(/EXP-206/i)).not.toBeInTheDocument();

    fireEvent.change(dateSelect, { target: { value: '7d' } });
    expect(screen.getByText('26.1 s')).toBeInTheDocument();
    expect(screen.getByText(/EXP-205/i)).toBeInTheDocument();
  });

  it('switches chart time-range tabs (1H, 6H, 24H) and handles Refresh action', async () => {
    renderDashboardRoute();

    const btn1h = screen.getByRole('button', { name: '1H' });
    const btn6h = screen.getByRole('button', { name: '6H' });
    const btn24h = screen.getByRole('button', { name: '24H' });

    expect(btn6h).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(btn24h);
    expect(btn24h).toHaveAttribute('aria-pressed', 'true');
    expect(btn6h).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(btn1h);
    expect(btn1h).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: /Refresh/i }));
    expect(screen.getByRole('button', { name: /Refreshing…/i })).toBeDisabled();

    await waitFor(() => {
      expect(screen.getByText(/Refreshed \(1\)/i)).toBeInTheDocument();
    });
  });

  it('navigates cleanly to /experiments from Recent Experiments details link', () => {
    renderDashboardRoute();
    const detailsLinks = screen.getAllByRole('link', { name: /View details/i });
    expect(detailsLinks.length).toBeGreaterThan(0);

    fireEvent.click(detailsLinks[0]);
    expect(screen.getByRole('heading', { level: 1, name: /Experiments Registry/i })).toBeInTheDocument();
  });

  it('renders empty states cleanly for TrafficChart and RecentExperiments when data is empty', () => {
    render(
      <MemoryRouter>
        <TrafficChart data={[]} />
        <RecentExperiments experiments={[]} />
      </MemoryRouter>
    );

    expect(screen.getByText(/No traffic trend samples available/i)).toBeInTheDocument();
    expect(screen.getByText(/No recent experiments/i)).toBeInTheDocument();
  });
});
