import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, describe, expect, it } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';

beforeAll(() => {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

function renderGARoute() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/ga-optimization']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('ITSOS Genetic Algorithm Optimization Page', () => {
  it('renders all 7 GA sections including progress, parameters, convergence chart, signal timing plan, metrics, and history', () => {
    renderGARoute();

    expect(screen.getByRole('heading', { name: /GA Parameters/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Fitness Convergence/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Best Signal Timing Plan/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Optimization History/i })).toBeInTheDocument();

    expect(screen.getByTestId('ga-generation-display')).toHaveTextContent('0 / 50');
    expect(screen.getByTestId('ga-progress-pct')).toHaveTextContent('0%');
    expect(screen.getByTestId('ga-exec-status')).toHaveTextContent('Idle');

    // Signal Timing Plan values & total cycle = 72 s
    expect(screen.getByText('34 s')).toBeInTheDocument();
    expect(screen.getByText('28 s')).toBeInTheDocument();
    expect(screen.getByText('Cycle: 72 s')).toBeInTheDocument();

    // Evaluated Performance Metrics
    const metricsRegion = screen.getByRole('region', { name: /Evaluated Performance Metrics/i });
    expect(within(metricsRegion).getByText('Avg. Waiting Time')).toBeInTheDocument();
    expect(within(metricsRegion).getByText('Avg. Queue Length')).toBeInTheDocument();
    expect(within(metricsRegion).getByText('Vehicle Throughput')).toBeInTheDocument();
    expect(within(metricsRegion).getByText('Avg. Travel Time')).toBeInTheDocument();
  });

  it('validates SRS parameter boundaries (population, generations, mutation, crossover, duration)', () => {
    renderGARoute();

    fireEvent.change(screen.getByLabelText(/Optimization Name/i), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/Population Size/i), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText(/^Generations$/i), { target: { value: '0' } });
    fireEvent.change(screen.getByLabelText(/Mutation Rate/i), { target: { value: '1.5' } });
    fireEvent.change(screen.getByLabelText(/Crossover Rate/i), { target: { value: '-0.2' } });
    fireEvent.change(screen.getByLabelText(/Simulation Duration/i), { target: { value: '15' } });

    fireEvent.click(screen.getByRole('button', { name: /Start Optimization/i }));

    expect(screen.getByText(/Optimization name is required\./i)).toBeInTheDocument();
    expect(screen.getByText(/Population size must be an integer between 4 and 500\./i)).toBeInTheDocument();
    expect(screen.getByText(/Generations must be an integer between 1 and 1000\./i)).toBeInTheDocument();
    expect(screen.getByText(/Mutation rate must be between 0 and 1\./i)).toBeInTheDocument();
    expect(screen.getByText(/Crossover rate must be between 0 and 1\./i)).toBeInTheDocument();
    expect(screen.getByText(/Simulation duration must be between 60 and 86400 seconds\./i)).toBeInTheDocument();
    expect(screen.getByTestId('ga-exec-status')).toHaveTextContent('Idle');
  });

  it('handles Start, Pause, Resume, Stop, Reset controls and Failed state retry', () => {
    renderGARoute();

    fireEvent.click(screen.getByRole('button', { name: /Start Optimization/i }));
    expect(screen.getByTestId('ga-exec-status')).toHaveTextContent('Running (Sample)');
    expect(screen.getByTestId('ga-progress-pct')).toHaveTextContent('64%');

    fireEvent.click(screen.getByRole('button', { name: /^Pause$/i }));
    expect(screen.getByTestId('ga-exec-status')).toHaveTextContent('Paused');

    fireEvent.click(screen.getByRole('button', { name: /^Resume$/i }));
    expect(screen.getByTestId('ga-exec-status')).toHaveTextContent('Running (Sample)');

    fireEvent.click(screen.getByRole('button', { name: /^Stop$/i }));
    expect(screen.getByTestId('ga-exec-status')).toHaveTextContent('Completed (Sample)');
    expect(screen.getByTestId('ga-progress-pct')).toHaveTextContent('100%');

    fireEvent.click(screen.getByRole('button', { name: /^Reset$/i }));
    expect(screen.getByTestId('ga-exec-status')).toHaveTextContent('Idle');
    expect(screen.getByTestId('ga-progress-pct')).toHaveTextContent('0%');

    // Preview failed state + Retry
    fireEvent.change(screen.getByLabelText(/Preview state:/i), { target: { value: 'failed' } });
    expect(screen.getByText(/GA optimization worker error \(Preview\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Retry optimization/i }));
    expect(screen.getByTestId('ga-exec-status')).toHaveTextContent('Running (Sample)');
  });

  it('loads historical illustrative run details when clicking View Results', () => {
    renderGARoute();

    const viewButtons = screen.getAllByRole('button', { name: /View Results/i });
    fireEvent.click(viewButtons[1]); // ga_4way_rush_02

    expect(screen.getByTestId('ga-generation-display')).toHaveTextContent('40 / 40');
    expect(screen.getByText('40 s')).toBeInTheDocument(); // nsGreen
    expect(screen.getByText('29.2 s')).toBeInTheDocument(); // avgWaitingTime
  });
});
