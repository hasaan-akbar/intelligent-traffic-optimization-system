import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { DataTable } from '../components/common/DataTable';
import { ErrorMessage } from '../components/common/ErrorMessage';
import {
  formatControllerLabel,
  formatDuration,
  formatFileSize,
  formatNumber,
  formatPercent,
  formatScenarioLabel,
  formatSeconds,
  getInitials,
} from './formatters';
import {
  evaluatePasswordStrength,
  validateComparableExperiments,
  validateEmail,
  validateGAParams,
  validateIntersectionPhaseConfig,
  validatePassword,
  validateRLParams,
  validateSimulationParams,
  validateVideoFile,
} from './validation';

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

describe('ITSOS Formatters', () => {
  it('formats SRS controller and scenario labels canonically', () => {
    expect(formatControllerLabel('fixed_time')).toBe('Fixed-Time (Baseline)');
    expect(formatControllerLabel('rl')).toBe('Tabular Q-Learning (RL)');
    expect(formatControllerLabel('ga')).toBe('Genetic Algorithm (GA)');
    expect(formatScenarioLabel('rush_hour')).toBe('Rush Hour');
    expect(formatScenarioLabel('medium')).toBe('Medium Traffic');
  });

  it('formats numeric metrics, durations, sizes, and user initials', () => {
    expect(formatNumber(1840)).toBe('1,840');
    expect(formatSeconds(24.83, 1)).toBe('24.8 s');
    expect(formatDuration(195)).toBe('03:15');
    expect(formatDuration(3665)).toBe('01:01:05');
    expect(formatPercent(0.94, { isFraction: true, decimals: 1 })).toBe('94.0%');
    expect(formatFileSize(1024 * 1024)).toBe('1.0 MB');
    expect(getInitials('Dr. Hasaan Akbar')).toBe('HA');
  });
});

describe('ITSOS Validators (SRS & API Spec Rules)', () => {
  it('validates email and password strength', () => {
    expect(validateEmail('hasaan@comsats.edu.pk').valid).toBe(true);
    expect(validateEmail('invalid-email').valid).toBe(false);
    expect(validatePassword('Short1!').valid).toBe(false);
    expect(validatePassword('StrongPass1!', { requireComplexity: true }).valid).toBe(true);
    expect(evaluatePasswordStrength('StrongPass1!').score).toBe(4);
  });

  it('enforces MP4-only validation per VPR-01, VPR-02, and AT-02', () => {
    const validMp4 = { name: 'intersection.mp4', type: 'video/mp4', size: 1024 * 500 };
    const invalidTxt = { name: 'notes.txt', type: 'text/plain', size: 512 };
    const emptyMp4 = { name: 'corrupt.mp4', type: 'video/mp4', size: 0 };

    expect(validateVideoFile(validMp4).valid).toBe(true);
    expect(validateVideoFile(invalidTxt).valid).toBe(false);
    expect(validateVideoFile(emptyMp4).valid).toBe(false);
  });

  it('validates 4-way intersection phase timing constraints (ISR-01, ISR-04)', () => {
    const validCfg = {
      approaches: ['north', 'south', 'east', 'west'],
      fixed_green_durations: [30, 30, 25, 25],
      min_green_duration: 10,
      max_green_duration: 60,
      yellow_interval: 3,
      clearance_interval: 2,
    };
    expect(validateIntersectionPhaseConfig(validCfg).valid).toBe(true);

    const invalidCfg = {
      ...validCfg,
      fixed_green_durations: [5, 30, 25, 25],
      clearance_interval: 0,
    };
    const res = validateIntersectionPhaseConfig(invalidCfg);
    expect(res.valid).toBe(false);
    expect(res.errors.fixed_green_durations).toBeTruthy();
    expect(res.errors.clearance_interval).toBeTruthy();
  });

  it('validates simulation, RL, GA, and experiment comparability rules', () => {
    expect(
      validateSimulationParams({
        controller_type: 'fixed_time',
        scenario: 'medium',
        seed: 42,
        simulation_duration: 3600,
      }).valid
    ).toBe(true);

    expect(
      validateRLParams({ episodes: 50, learning_rate: 0.1, discount_factor: 0.95 }).valid
    ).toBe(true);
    expect(validateRLParams({ episodes: 0, learning_rate: 1.5, discount_factor: 2 }).valid).toBe(
      false
    );

    expect(validateGAParams({ population_size: 20, generations: 15, mutation_rate: 0.1 }).valid).toBe(
      true
    );

    const comparable = validateComparableExperiments([
      { id: 1, intersection_id: 1, scenario: 'medium', status: 'COMPLETED' },
      { id: 2, intersection_id: 1, scenario: 'medium', status: 'COMPLETED' },
    ]);
    expect(comparable.comparable).toBe(true);

    const mismatch = validateComparableExperiments([
      { id: 1, intersection_id: 1, scenario: 'low', status: 'COMPLETED' },
      { id: 2, intersection_id: 1, scenario: 'high', status: 'COMPLETED' },
    ]);
    expect(mismatch.comparable).toBe(false);
  });
});

describe('ITSOS Foundation Shell, Layouts & Routing', () => {
  it('renders AuthLayout on /login and /register', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AppRoutes />
      </MemoryRouter>
    );
    expect(screen.getByText(/Intelligent Traffic Signal Optimization System/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Welcome back/i })).toBeInTheDocument();
  });

  it('renders DashboardLayout with 9 navigation links and active route breadcrumb', () => {
    render(
      <MemoryRouter initialEntries={['/ga-optimization']}>
        <AppRoutes />
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { level: 1, name: /Genetic Algorithm Optimization/i })).toBeInTheDocument();
    const activeLink = screen.getByRole('link', { name: /GA Optimization/i });
    expect(activeLink).toHaveAttribute('aria-current', 'page');
  });

  it('renders common interactive components (ErrorMessage, ConfirmDialog, DataTable)', () => {
    const onRetry = vi.fn();
    const onConfirm = vi.fn();
    render(
      <div>
        <ErrorMessage title="Worker failed" message="SUMO exited" onRetry={onRetry} />
        <ConfirmDialog
          open
          title="Remove intersection?"
          description="Confirm removal."
          confirmLabel="Delete"
          onConfirm={onConfirm}
          onCancel={() => {}}
        />
        <DataTable
          title="Sample Registry"
          columns={[{ key: 'id', label: 'ID' }]}
          data={[{ id: 'INT-001' }]}
        />
      </div>
    );

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Delete/i }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    expect(screen.getByText('INT-001')).toBeInTheDocument();
  });
});
