import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';

function renderIntersectionsRoute() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/intersections']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('ITSOS Intersections Management Page', () => {
  it('renders summary cards, Project SUMO INT-001 row, and pagination controls', () => {
    renderIntersectionsRoute();

    expect(screen.getByText('Total Intersections')).toBeInTheDocument();
    expect(screen.getByText('Active Intersections')).toBeInTheDocument();
    expect(screen.getByText('Congested Intersections')).toBeInTheDocument();
    expect(screen.getByText('Inactive Intersections')).toBeInTheDocument();

    expect(screen.getByText('INT-001')).toBeInTheDocument();
    expect(screen.getByText('Four-Way SUMO Network')).toBeInTheDocument();
    expect(screen.getByText('Project SUMO')).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
  });

  it('supports search, operational status filter, traffic density filter, and empty filter reset', () => {
    renderIntersectionsRoute();

    fireEvent.change(screen.getByLabelText(/Filter by operational status/i), {
      target: { value: 'Congested' },
    });
    expect(screen.getByText('SMP-104')).toBeInTheDocument();
    expect(screen.queryByText('INT-001')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Filter by traffic density/i), {
      target: { value: 'Low' },
    });
    expect(screen.getByText(/No matching intersections/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText('INT-001')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Search by intersection name or ID/i), {
      target: { value: 'INT-001' },
    });
    expect(screen.getByText('INT-001')).toBeInTheDocument();
    expect(screen.queryByText('SMP-104')).not.toBeInTheDocument();
  });

  it('supports sorting by ID and navigating pages with Next / Prev', () => {
    renderIntersectionsRoute();

    // Navigate to Page 2
    fireEvent.click(screen.getByRole('button', { name: /^Next$/i }));
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
    expect(screen.getByText('SMP-112')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Prev$/i }));
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();

    // Sort by ID descending puts SMP-112 on Page 1 first
    fireEvent.click(screen.getByRole('button', { name: /^ID$/i }));
    const rows = screen.getAllByRole('row');
    expect(within(rows[1]).getByText('SMP-112')).toBeInTheDocument();
  });

  it('validates and submits Add and Edit intersection modals', () => {
    renderIntersectionsRoute();

    fireEvent.click(screen.getByRole('button', { name: /Add intersection/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    // Empty submit triggers inline errors
    fireEvent.click(screen.getByRole('button', { name: /Save intersection/i }));
    expect(screen.getByText(/Intersection name is required\./i)).toBeInTheDocument();
    expect(
      screen.getByText(/SUMO network configuration file or path is required\./i)
    ).toBeInTheDocument();

    // Valid creation
    const addDialog = screen.getByRole('dialog');
    fireEvent.change(within(addDialog).getByLabelText(/Intersection Name/i), {
      target: { value: 'Central Campus Crossing' },
    });
    fireEvent.change(within(addDialog).getByLabelText(/SUMO Network Configuration/i), {
      target: { value: 'campus_4way.sumocfg' },
    });
    fireEvent.click(within(addDialog).getByRole('button', { name: /Save intersection/i }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // Total count increases from 4 to 5
    expect(screen.getByText('1 Project SUMO + 4 Sample')).toBeInTheDocument();

    // Edit existing INT-001
    fireEvent.click(screen.getByRole('button', { name: /Edit INT-001/i }));
    const editDialog = screen.getByRole('dialog');
    const nameInput = within(editDialog).getByLabelText(/Intersection Name/i);
    expect(nameInput).toHaveValue('Four-Way SUMO Network');
    fireEvent.change(nameInput, { target: { value: 'Four-Way SUMO Network v2' } });
    fireEvent.click(within(editDialog).getByRole('button', { name: /Save intersection/i }));

    expect(screen.getByText('Four-Way SUMO Network v2')).toBeInTheDocument();
  });

  it('opens Delete confirmation dialog and removes record upon confirmation', () => {
    renderIntersectionsRoute();

    fireEvent.click(screen.getByRole('button', { name: /Delete SMP-104/i }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByText(/Remove intersection\?/i)).toBeInTheDocument();

    // Cancel keeps record
    fireEvent.click(screen.getByRole('button', { name: /^Cancel$/i }));
    expect(screen.getByText('SMP-104')).toBeInTheDocument();

    // Confirm removes record
    fireEvent.click(screen.getByRole('button', { name: /Delete SMP-104/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Delete$/i }));
    expect(screen.queryByText('SMP-104')).not.toBeInTheDocument();
  });

  it('opens Intersection Details view with 4-way schematic, phase switcher, SUMO config, and lane table', () => {
    renderIntersectionsRoute();

    fireEvent.click(screen.getByRole('button', { name: /View details for INT-001/i }));
    expect(screen.getByRole('heading', { name: /Four-Way Intersection Schematic/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Signal Phase Representation/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Connected SUMO Network/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Approach & Lane Configuration/i })).toBeInTheDocument();
    expect(
      screen.getByText('simulation/networks/four_way_intersection/intersection.sumocfg')
    ).toBeInTheDocument();

    // Verify N/S vs E/W signal phase toggle updates SVG signal heads
    expect(screen.getByTestId('signal-head-north')).toHaveAttribute('fill', '#34D399');
    expect(screen.getByTestId('signal-head-east')).toHaveAttribute('fill', '#F87171');

    fireEvent.click(screen.getByRole('button', { name: 'E/W Green' }));
    expect(screen.getByTestId('signal-head-north')).toHaveAttribute('fill', '#F87171');
    expect(screen.getByTestId('signal-head-east')).toHaveAttribute('fill', '#34D399');

    // Return to table view
    fireEvent.click(screen.getByRole('button', { name: /Back to Intersections/i }));
    expect(screen.getByRole('button', { name: /Add intersection/i })).toBeInTheDocument();
  });
});
