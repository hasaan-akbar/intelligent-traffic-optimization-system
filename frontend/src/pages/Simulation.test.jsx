import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';

function renderSimulationRoute() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/simulation']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('ITSOS Traffic Simulation Page', () => {
  it('renders configuration panel, 4-way viewport, 7 telemetry metrics, lane table, and logs in Idle state', () => {
    renderSimulationRoute();

    expect(screen.getByRole('heading', { name: /Simulation Configuration/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /SUMO 4-Way Intersection Viewport/i })).toBeInTheDocument();
    expect(screen.getByText(/Illustrative schematic preview/i)).toBeInTheDocument();

    // 7 required live metrics
    const metricsRegion = screen.getByRole('region', { name: /Simulation Telemetry Metrics/i });
    expect(within(metricsRegion).getByText('Simulation Time')).toBeInTheDocument();
    expect(within(metricsRegion).getByText('Total Vehicles')).toBeInTheDocument();
    expect(within(metricsRegion).getByText('Active Vehicles')).toBeInTheDocument();
    expect(within(metricsRegion).getByText('Avg. Wait Time')).toBeInTheDocument();
    expect(within(metricsRegion).getByText('Avg. Speed')).toBeInTheDocument();
    expect(within(metricsRegion).getByText('Queue Length')).toBeInTheDocument();
    expect(within(metricsRegion).getByText('Throughput')).toBeInTheDocument();

    // 4 inbound lanes in Lane Monitoring
    expect(screen.getByText('N_in_0')).toBeInTheDocument();
    expect(screen.getByText('S_in_0')).toBeInTheDocument();
    expect(screen.getByText('W_in_0')).toBeInTheDocument();
    expect(screen.getByText('E_in_0')).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: /Execution Logs/i })).toBeInTheDocument();
    expect(screen.getByText(/Idle · Not running/i)).toBeInTheDocument();
  });

  it('transitions cleanly across Start, Pause, Resume, Stop, and Reset controls', () => {
    renderSimulationRoute();

    const startBtn = screen.getByRole('button', { name: /^Start$/i });
    const pauseBtn = screen.getByRole('button', { name: /^Pause$/i });
    const resumeBtn = screen.getByRole('button', { name: /^Resume$/i });
    const stopBtn = screen.getByRole('button', { name: /^Stop$/i });
    const resetBtn = screen.getByRole('button', { name: /^Reset$/i });

    expect(startBtn).toBeEnabled();
    expect(pauseBtn).toBeDisabled();
    expect(resumeBtn).toBeDisabled();
    expect(stopBtn).toBeDisabled();

    // Start -> Running
    fireEvent.click(startBtn);
    expect(screen.getByText(/Running · Illustrative preview/i)).toBeInTheDocument();
    expect(pauseBtn).toBeEnabled();
    expect(stopBtn).toBeEnabled();
    expect(screen.getByText('23.4 s')).toBeInTheDocument();
    expect(screen.getByText('1,760 v/h')).toBeInTheDocument();

    // Pause -> Paused
    fireEvent.click(pauseBtn);
    expect(screen.getByText(/Paused · Preview halted/i)).toBeInTheDocument();
    expect(resumeBtn).toBeEnabled();

    // Resume -> Running
    fireEvent.click(resumeBtn);
    expect(screen.getByText(/Running · Illustrative preview/i)).toBeInTheDocument();

    // Stop -> Completed
    fireEvent.click(stopBtn);
    expect(screen.getByText(/Completed · Preview finished/i)).toBeInTheDocument();
    expect(screen.getByText(/Illustrative simulation preview completed/i)).toBeInTheDocument();

    // Reset -> Idle
    fireEvent.click(resetBtn);
    expect(screen.getByText(/Idle · Not running/i)).toBeInTheDocument();
    expect(screen.getByText('0.0 s')).toBeInTheDocument();
  });

  it('supports Preview state switcher including Failed state with Retry recovery', () => {
    renderSimulationRoute();

    fireEvent.change(screen.getByLabelText(/Preview state:/i), {
      target: { value: 'failed' },
    });
    expect(screen.getByText(/Failed · Worker Error/i)).toBeInTheDocument();
    expect(screen.getByText(/Simulation worker error \(Preview\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Retry simulation/i }));
    expect(screen.getByText(/Running · Illustrative preview/i)).toBeInTheDocument();
  });

  it('updates traffic density, controller selection, speed, and validates invalid duration', () => {
    renderSimulationRoute();

    fireEvent.click(screen.getByRole('button', { name: /^High$/i }));
    expect(screen.getByRole('button', { name: /^High$/i })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.change(screen.getByLabelText(/Controller Selection/i), {
      target: { value: 'rl' },
    });
    expect(screen.getByLabelText(/Controller Selection/i)).toHaveValue('rl');

    fireEvent.change(screen.getByLabelText(/Speed:/i), {
      target: { value: '5.0x' },
    });
    expect(screen.getByLabelText(/Speed:/i)).toHaveValue('5.0x');

    // Invalid duration triggers validation error and blocks start
    fireEvent.change(screen.getByLabelText(/Duration \(s\)/i), {
      target: { value: '10' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Start Simulation/i }));
    expect(screen.getByText(/Duration must be between 60 and 86400 seconds\./i)).toBeInTheDocument();
    expect(screen.getByText(/Idle · Not running/i)).toBeInTheDocument();
  });
});
