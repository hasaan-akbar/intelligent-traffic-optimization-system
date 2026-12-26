import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import Comparison from './Comparison';

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

function renderComparison() {
  return render(
    <MemoryRouter initialEntries={['/comparison']}>
      <Comparison />
    </MemoryRouter>
  );
}

describe('ITSOS Controller Comparison Page', () => {
  it('renders configuration, 5 overview metrics, 4 comparison charts, performance table, visual analysis, summary, and export controls', () => {
    renderComparison();

    expect(screen.getByRole('heading', { name: /Controller Comparison/i })).toBeInTheDocument();

    // Export controls (Section 7)
    expect(screen.getByRole('button', { name: /Export CSV/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Download Report/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Print Comparison/i })).toBeInTheDocument();

    // Section 2: 5 Performance Overview metrics (INT-001 Medium Seed 42 default)
    const overview = screen.getByRole('region', { name: /Performance Overview/i });
    expect(within(overview).getByText('21.2 s')).toBeInTheDocument();
    expect(within(overview).getByText('5.8 veh')).toBeInTheDocument();
    expect(within(overview).getByText('1,895 v/h')).toBeInTheDocument();
    expect(within(overview).getByText('44.9 s')).toBeInTheDocument();
    expect(within(overview).getByText('39.4 km/h')).toBeInTheDocument();

    // Section 3: 4 Grouped bar comparison charts
    const charts = screen.getByRole('region', { name: /Grouped Controller Comparison Charts/i });
    expect(within(charts).getByText(/Waiting Time Comparison/i)).toBeInTheDocument();
    expect(within(charts).getByText(/Queue Length Comparison/i)).toBeInTheDocument();
    expect(within(charts).getByText(/Throughput Comparison/i)).toBeInTheDocument();
    expect(within(charts).getByText(/Travel Time Comparison/i)).toBeInTheDocument();

    // Section 4: Performance Matrix table (5 rows + header)
    const matrix = screen.getByRole('region', { name: /Controller Performance Matrix/i });
    expect(within(matrix).getByText(/Average Waiting Time \(s\/veh\)/i)).toBeInTheDocument();
    expect(within(matrix).getByText(/Average Vehicle Speed \(km\/h\)/i)).toBeInTheDocument();

    // Section 5 & 6: Radar Profile, Scenario Comparison, and Structured Summary
    const visual = screen.getByRole('region', { name: /Visual Performance Analysis/i });
    expect(within(visual).getByText(/Multi-Metric Radar Profile/i)).toBeInTheDocument();
    expect(within(visual).getByText(/Traffic Scenario Comparison/i)).toBeInTheDocument();

    const summary = screen.getByRole('region', { name: /Structured Comparison Summary/i });
    expect(
      within(summary).getByText(/No single controller is assumed universally optimal/i)
    ).toBeInTheDocument();
  });

  it('recalculates metrics when switching scenario/intersection and toggling controllers, and enforces VAL-05 minimum 2 controllers', () => {
    renderComparison();

    const config = screen.getByRole('region', { name: /Comparison Configuration/i });

    // Uncheck 2 controllers -> attempt Compare -> shows VAL-05 error
    const rlCheckbox = within(config).getByRole('checkbox', { name: /Reinforcement Learning/i });
    const gaCheckbox = within(config).getByRole('checkbox', { name: /Genetic Algorithm/i });
    fireEvent.click(rlCheckbox);
    fireEvent.click(gaCheckbox);
    fireEvent.click(within(config).getByRole('button', { name: /^Compare$/i }));

    expect(screen.getByText(/Comparability Requirement \(VAL-05\)/i)).toBeInTheDocument();

    // Re-enable GA (comparing Fixed-Time vs GA on Rush Hour)
    fireEvent.click(gaCheckbox);
    fireEvent.change(within(config).getByLabelText(/Traffic Scenario/i), {
      target: { value: 'rush_hour' },
    });
    fireEvent.click(within(config).getByRole('button', { name: /^Compare$/i }));

    // Rush Hour INT-001 GA waiting time is 41.0 s, and RL column shows Excluded
    const overview = screen.getByRole('region', { name: /Performance Overview/i });
    expect(within(overview).getByText('41.0 s')).toBeInTheDocument();

    const matrix = screen.getByRole('region', { name: /Controller Performance Matrix/i });
    expect(within(matrix).getAllByText('Excluded').length).toBe(5);
  });

  it('handles Export CSV, Download Report, and Print Comparison frontend actions with user feedback', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    renderComparison();

    fireEvent.click(screen.getByRole('button', { name: /Export CSV/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/Prepared illustrative CSV export/i);

    fireEvent.click(screen.getByRole('button', { name: /Download Report/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/Prepared illustrative comparison report/i);

    fireEvent.click(screen.getByRole('button', { name: /Print Comparison/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent(/Triggered browser print preview/i);

    printSpy.mockRestore();
  });
});
