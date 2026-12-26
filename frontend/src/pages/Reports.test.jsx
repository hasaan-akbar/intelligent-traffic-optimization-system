import '@testing-library/jest-dom/vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import Reports from './Reports';

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

function renderReports() {
  return render(
    <MemoryRouter initialEntries={['/reports']}>
      <Reports />
    </MemoryRouter>
  );
}

describe('ITSOS Reports & Analytics Page', () => {
  it('renders page header, 3 summary cards, 8-field configuration form, report history table, and formatted preview', () => {
    renderReports();

    expect(screen.getByRole('heading', { name: /Reports & Analytics/i })).toBeInTheDocument();

    // Summary cards: 5 total, 4 recent, 3 completed downloads (2 PDF · 1 CSV ready)
    const overview = screen.getByRole('region', { name: /Report Overview/i });
    expect(within(overview).getByText(/Total Reports/i)).toBeInTheDocument();
    expect(within(overview).getByText('5')).toBeInTheDocument();
    expect(within(overview).getByText(/Recently Generated/i)).toBeInTheDocument();
    expect(within(overview).getByText('4')).toBeInTheDocument();
    expect(within(overview).getByText(/Available Downloads/i)).toBeInTheDocument();
    expect(within(overview).getByText('2 PDF · 1 CSV ready')).toBeInTheDocument();

    // Configuration form (all 8 fields)
    const configSection = screen.getByRole('region', { name: /Report Configuration/i });
    expect(within(configSection).getByLabelText(/Report Name/i)).toBeInTheDocument();
    expect(within(configSection).getByLabelText(/Report Type/i)).toBeInTheDocument();
    expect(within(configSection).getByLabelText(/Intersection/i)).toBeInTheDocument();
    expect(within(configSection).getByLabelText(/Traffic Scenario/i)).toBeInTheDocument();
    expect(within(configSection).getByLabelText(/Controller Type/i)).toBeInTheDocument();
    expect(within(configSection).getByLabelText(/Experiment/i)).toBeInTheDocument();
    expect(within(configSection).getByLabelText(/Date Range/i)).toBeInTheDocument();
    expect(within(configSection).getByRole('button', { name: /^PDF$/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(within(configSection).getByRole('button', { name: /^CSV$/i })).toHaveAttribute(
      'aria-pressed',
      'false'
    );

    // Report Preview branding & sections
    const preview = screen.getByRole('region', { name: /Report Preview/i });
    expect(
      within(preview).getByText(/ITSOS · Intelligent Traffic Signal Optimization System/i)
    ).toBeInTheDocument();
    expect(within(preview).getByText(/Executive Summary/i)).toBeInTheDocument();
    expect(within(preview).getByText(/Configuration Details/i)).toBeInTheDocument();
    expect(within(preview).getByText(/Controller Comparison Summary/i)).toBeInTheDocument();
    expect(within(preview).getByText(/Conclusion/i)).toBeInTheDocument();
  });

  it('validates report name and generates a new CSV report into history and preview', () => {
    vi.useFakeTimers();
    try {
      renderReports();

      const configSection = screen.getByRole('region', { name: /Report Configuration/i });
      const nameInput = within(configSection).getByLabelText(/Report Name/i);

      // Reject empty report name
      fireEvent.change(nameInput, { target: { value: '' } });
      fireEvent.click(within(configSection).getByRole('button', { name: /^Generate$/i }));
      expect(within(configSection).getByText(/Report name is required/i)).toBeInTheDocument();

      // Enter valid report name, switch to CSV, generate
      fireEvent.change(nameInput, { target: { value: 'Seed 42 Final Export' } });
      fireEvent.click(within(configSection).getByRole('button', { name: /^CSV$/i }));
      fireEvent.click(within(configSection).getByRole('button', { name: /^Generate$/i }));

      expect(screen.getByRole('status')).toHaveTextContent(/Compiling sample CSV report/i);

      act(() => {
        vi.advanceTimersByTime(200);
      });

      const history = screen.getByRole('region', { name: /Report History/i });
      expect(within(history).getByText('Seed 42 Final Export')).toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent(/Sample report compiled/i);
    } finally {
      vi.useRealTimers();
    }
  });

  it('filters report history, switches preview, triggers CSV/PDF sample exports, retries failed reports, and deletes via ConfirmDialog', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    renderReports();

    const history = screen.getByRole('region', { name: /Report History/i });

    // Filter by CSV format
    fireEvent.change(within(history).getByLabelText(/Filter by output format/i), {
      target: { value: 'CSV' },
    });
    expect(within(history).getByText('RPT-2026-205')).toBeInTheDocument();
    expect(within(history).queryByText('RPT-2026-208')).not.toBeInTheDocument();

    // Preview CSV report and trigger genuine client-side CSV export
    fireEvent.click(within(history).getByRole('button', { name: /Preview RPT-2026-205/i }));
    const preview = screen.getByRole('region', { name: /Report Preview/i });
    expect(within(preview).getByText('RPT-2026-205')).toBeInTheDocument();

    fireEvent.click(within(preview).getByRole('button', { name: /Download CSV/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/Downloaded sample CSV \(RPT-2026-205\)/i);

    // Reset filters, test PDF print-preview export, retry failed report, and delete a report
    fireEvent.click(within(history).getByRole('button', { name: /Reset filters/i }));
    fireEvent.click(within(history).getByRole('button', { name: /Download RPT-2026-208/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent(/Opened Print-to-PDF preview/i);

    fireEvent.click(within(history).getByRole('button', { name: /Retry RPT-2026-892/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/Retried report RPT-2026-892/i);

    fireEvent.click(within(history).getByRole('button', { name: /Delete RPT-2026-118/i }));
    const confirmDialog = screen.getByRole('alertdialog');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: /Delete Report/i }));
    expect(within(history).queryByText('RPT-2026-118')).not.toBeInTheDocument();

    printSpy.mockRestore();
  });
});
