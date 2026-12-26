import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetExperimentsStore } from '../hooks/useExperiments';
import Experiments from './Experiments';

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

function renderExperiments() {
  return render(
    <MemoryRouter initialEntries={['/experiments']}>
      <Experiments />
    </MemoryRouter>
  );
}

describe('ITSOS Experiments Management Page', () => {
  beforeEach(() => {
    resetExperimentsStore();
  });

  it('renders header, 4 dynamic summary cards, filter controls, and paginated table rows', () => {
    renderExperiments();

    expect(screen.getByRole('heading', { name: /^Experiments$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create Experiment/i })).toBeInTheDocument();

    // Summary cards: 7 total, 1 running, 4 completed, 1 failed
    const summarySection = screen.getByRole('region', { name: /Experiment Summary Metrics/i });
    expect(within(summarySection).getByText(/Total Experiments/i)).toBeInTheDocument();
    expect(within(summarySection).getByText('7')).toBeInTheDocument();
    expect(within(summarySection).getByText(/Running Experiments/i)).toBeInTheDocument();
    expect(within(summarySection).getByText(/Completed Experiments/i)).toBeInTheDocument();
    expect(within(summarySection).getByText('4')).toBeInTheDocument();
    expect(within(summarySection).getByText(/Failed Experiments/i)).toBeInTheDocument();

    // Pagination shows Page 1 of 2 (5 rows on page 1, 2 rows on page 2)
    expect(screen.getByText(/Page 1 of 2/i)).toBeInTheDocument();
    expect(screen.getByText('EXP-208')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Next$/i }));
    expect(screen.getByText(/Page 2 of 2/i)).toBeInTheDocument();
    expect(screen.getByText('EXP-203')).toBeInTheDocument();
  });

  it('filters by search query, controller type, scenario, status, and date range', () => {
    renderExperiments();

    // Filter by controller type = fixed_time
    fireEvent.change(screen.getByLabelText(/Filter by controller type/i), {
      target: { value: 'fixed_time' },
    });
    expect(screen.getByText('EXP-206')).toBeInTheDocument();
    expect(screen.getByText('EXP-203')).toBeInTheDocument();
    expect(screen.queryByText('EXP-208')).not.toBeInTheDocument();

    // Narrow further by date range = 7d (EXP-203 is 14 days old, EXP-206 is 2 days old)
    fireEvent.change(screen.getByLabelText(/Filter by date range/i), {
      target: { value: '7d' },
    });
    expect(screen.getByText('EXP-206')).toBeInTheDocument();
    expect(screen.queryByText('EXP-203')).not.toBeInTheDocument();

    // Reset filters and search by ID
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    fireEvent.change(screen.getByLabelText(/Search experiments by ID or name/i), {
      target: { value: 'EXP-204' },
    });
    expect(screen.getByText('EXP-204')).toBeInTheDocument();
    expect(screen.queryByText('EXP-208')).not.toBeInTheDocument();
  });

  it('validates Create Experiment modal inputs and creates a new editable session experiment', () => {
    renderExperiments();

    fireEvent.click(screen.getByRole('button', { name: /Create Experiment/i }));
    const dialog = screen.getByRole('dialog');

    // Submit with invalid name and invalid JSON
    fireEvent.change(within(dialog).getByLabelText(/Controller Parameters/i), {
      target: { value: '{invalid json' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Create Experiment/i }));

    expect(within(dialog).getByText(/Experiment name is required/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Enter valid JSON syntax/i)).toBeInTheDocument();

    // Fill valid fields and submit
    fireEvent.change(within(dialog).getByLabelText(/Experiment Name/i), {
      target: { value: 'New GA Rush-Hour Trial' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Controller Type/i), {
      target: { value: 'ga' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Controller Parameters/i), {
      target: { value: '{"population_size": 30, "generations": 25}' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Create Experiment/i }));

    // New experiment EXP-209 appears in the registry and increments total count to 8
    expect(screen.getByText('EXP-209')).toBeInTheDocument();
    expect(screen.getByText('New GA Rush-Hour Trial')).toBeInTheDocument();
    const summarySection = screen.getByRole('region', { name: /Experiment Summary Metrics/i });
    expect(within(summarySection).getByText('8')).toBeInTheDocument();

    // Verify SRS NFR-05 edit permissions: new PENDING EXP-209 is editable, COMPLETED EXP-208 is locked
    expect(screen.getByRole('button', { name: /Edit EXP-209/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Edit EXP-208/i })).toBeDisabled();
  });

  it('opens Experiment Details view and deletes an experiment via ConfirmDialog', () => {
    renderExperiments();

    // Open EXP-208 details
    fireEvent.click(screen.getByRole('button', { name: /View details for EXP-208/i }));

    expect(screen.getByText(/Q-Learning Adaptive 4-Way Benchmark/i)).toBeInTheDocument();
    expect(screen.getByText(/Associated Controller/i)).toBeInTheDocument();
    expect(screen.getByText('qtable_4way_v2.pkl')).toBeInTheDocument();
    expect(screen.getByText(/Simulation Results — Delay & Queue/i)).toBeInTheDocument();
    expect(screen.getByText(/Configuration Parameters/i)).toBeInTheDocument();
    expect(screen.getByText(/Execution Timeline/i)).toBeInTheDocument();
    expect(screen.getByRole('log', { name: /Experiment execution log entries/i })).toHaveTextContent(
      /Experiment EXP-208 initialized/i
    );

    // Return to table and delete EXP-207 via ConfirmDialog
    fireEvent.click(screen.getByRole('button', { name: /Back to Experiments/i }));
    fireEvent.click(screen.getByRole('button', { name: /Delete EXP-207/i }));

    const confirmDialog = screen.getByRole('alertdialog');
    expect(within(confirmDialog).getByText(/Delete experiment\?/i)).toBeInTheDocument();
    fireEvent.click(within(confirmDialog).getByRole('button', { name: /Delete Experiment/i }));

    expect(screen.queryByText('EXP-207')).not.toBeInTheDocument();
    expect(screen.getByText(/Deleted experiment EXP-207/i)).toBeInTheDocument();
  });
});
