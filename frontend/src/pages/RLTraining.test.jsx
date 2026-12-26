import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import RLTraining from './RLTraining';

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

function renderRLPage() {
  return render(
    <MemoryRouter initialEntries={['/rl-training']}>
      <RLTraining />
    </MemoryRouter>
  );
}

describe('ITSOS Reinforcement Learning Training Page', () => {
  it('renders all 7 sections with SRS Tabular Q-Learning defaults, analytics charts, performance cards, policies table, and logs', () => {
    renderRLPage();

    expect(
      screen.getByRole('heading', { name: /Reinforcement Learning Training/i })
    ).toBeInTheDocument();

    // Section 1: Configuration (SRS Tabular Q-Learning primary agent + 10 fields)
    const configAside = screen.getByRole('complementary', { name: /Training Configuration/i });
    expect(within(configAside).getByLabelText(/Training Name/i)).toHaveValue('rl_qlearn_4way_01');
    expect(within(configAside).getByLabelText(/Agent Type/i)).toHaveValue('tabular_q_learning');
    expect(within(configAside).getByLabelText(/Learning Rate/i)).toHaveValue(0.1);
    expect(within(configAside).getByLabelText(/Discount Factor/i)).toHaveValue(0.95);
    expect(within(configAside).getByLabelText(/Exploration Rate/i)).toHaveValue(0.15);
    expect(within(configAside).getByLabelText(/Number of Episodes/i)).toHaveValue(200);
    expect(within(configAside).getByLabelText(/Maximum Steps per Episode/i)).toHaveValue(3600);
    expect(within(configAside).getByLabelText(/Reward Function Configuration/i)).toBeInTheDocument();

    // Section 2: Controls
    const controls = screen.getByRole('region', { name: /Training Controls/i });
    expect(within(controls).getByRole('button', { name: /Start Training/i })).toBeEnabled();
    expect(within(controls).getByRole('button', { name: /^Pause$/i })).toBeDisabled();
    expect(within(controls).getByRole('button', { name: /^Resume$/i })).toBeDisabled();
    expect(within(controls).getByRole('button', { name: /^Stop$/i })).toBeDisabled();
    expect(within(controls).getByRole('button', { name: /^Reset$/i })).toBeEnabled();

    // Section 3: Status (7 indicators)
    const statusSection = screen.getByRole('region', { name: /Training Status/i });
    expect(within(statusSection).getByText(/Current Episode/i)).toBeInTheDocument();
    expect(within(statusSection).getByText(/Total Episodes/i)).toBeInTheDocument();
    expect(within(statusSection).getByText(/Training Progress/i)).toBeInTheDocument();
    expect(within(statusSection).getByText(/Current Reward/i)).toBeInTheDocument();
    expect(within(statusSection).getByText(/Best Reward/i)).toBeInTheDocument();
    expect(within(statusSection).getByText(/Average Reward/i)).toBeInTheDocument();
    expect(within(statusSection).getByText(/Training Status/i)).toBeInTheDocument();

    // Section 4: Analytics charts
    const analytics = screen.getByRole('region', { name: /Training Analytics/i });
    expect(within(analytics).getByText(/Episode Reward & Convergence/i)).toBeInTheDocument();
    expect(within(analytics).getByText(/Episode Duration/i)).toBeInTheDocument();
    expect(within(analytics).getByText(/Average Waiting Time/i)).toBeInTheDocument();

    // Section 5: Agent performance
    const performance = screen.getByRole('region', { name: /Agent Performance/i });
    expect(within(performance).getByText('21.2 s')).toBeInTheDocument();
    expect(within(performance).getByText('5.8 veh')).toBeInTheDocument();
    expect(within(performance).getByText('1,895 v/h')).toBeInTheDocument();
    expect(within(performance).getByText('88.4%')).toBeInTheDocument();

    // Section 6 & 7: Trained Policies + Execution Logs
    const policiesTable = screen.getByRole('table');
    expect(within(policiesTable).getByText('qtable_4way_v2.pkl')).toBeInTheDocument();
    expect(within(policiesTable).getByText('qtable_peak_v1.pkl')).toBeInTheDocument();
    expect(screen.getByRole('log', { name: /RL training execution log entries/i })).toHaveTextContent(
      /Initialized Tabular Q-Learning demo config/i
    );
  });

  it('validates RL hyperparameters and prevents starting training with out-of-range values', () => {
    renderRLPage();

    const configAside = screen.getByRole('complementary', { name: /Training Configuration/i });
    fireEvent.change(within(configAside).getByLabelText(/Training Name/i), {
      target: { value: '' },
    });
    fireEvent.change(within(configAside).getByLabelText(/Learning Rate/i), {
      target: { value: '1.5' },
    });
    fireEvent.change(within(configAside).getByLabelText(/Discount Factor/i), {
      target: { value: '1.2' },
    });
    fireEvent.change(within(configAside).getByLabelText(/Number of Episodes/i), {
      target: { value: '0' },
    });
    fireEvent.change(within(configAside).getByLabelText(/Maximum Steps per Episode/i), {
      target: { value: '10' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Start Training/i }));

    expect(screen.getByText(/Invalid RL Training Configuration/i)).toBeInTheDocument();
    expect(screen.getByText(/Training name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/Learning rate must be in the range/i)).toBeInTheDocument();
    expect(screen.getByText(/Discount factor \(gamma\) must be in the range/i)).toBeInTheDocument();
    expect(screen.getByText(/Episodes must be an integer between/i)).toBeInTheDocument();
    expect(screen.getByText(/Max steps must be an integer between/i)).toBeInTheDocument();

    // Status remains Idle
    const statusSection = screen.getByRole('region', { name: /Training Status/i });
    expect(within(statusSection).getByText('Idle')).toBeInTheDocument();
  });

  it('transitions cleanly through Idle, Training, Paused, Completed, Failed (with retry), and Reset states while recording logs', () => {
    renderRLPage();

    const controls = screen.getByRole('region', { name: /Training Controls/i });
    const statusSection = screen.getByRole('region', { name: /Training Status/i });
    const logRegion = screen.getByRole('log', { name: /RL training execution log entries/i });

    // Start Training
    fireEvent.click(within(controls).getByRole('button', { name: /Start Training/i }));
    expect(within(statusSection).getByText('Training')).toBeInTheDocument();
    expect(within(controls).getByRole('button', { name: /^Pause$/i })).toBeEnabled();
    expect(logRegion).toHaveTextContent(/Started Tabular Q-Learning demo/i);

    // Pause -> Resume
    fireEvent.click(within(controls).getByRole('button', { name: /^Pause$/i }));
    expect(within(statusSection).getByText('Paused')).toBeInTheDocument();
    expect(within(controls).getByRole('button', { name: /^Resume$/i })).toBeEnabled();

    fireEvent.click(within(controls).getByRole('button', { name: /^Resume$/i }));
    expect(within(statusSection).getByText('Training')).toBeInTheDocument();

    // Stop -> Completed
    fireEvent.click(within(controls).getByRole('button', { name: /^Stop$/i }));
    expect(within(statusSection).getByText('Completed')).toBeInTheDocument();

    // Preview Failed state + Retry recovery
    fireEvent.change(screen.getByLabelText(/Preview state/i), { target: { value: 'failed' } });
    expect(screen.getByText(/RL Training Worker Failed/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Retry Training/i }));
    expect(within(statusSection).getByText('Training')).toBeInTheDocument();

    // Reset -> Idle
    fireEvent.click(within(controls).getByRole('button', { name: /^Reset$/i }));
    expect(within(statusSection).getByText('Idle')).toBeInTheDocument();
  });

  it('evaluates a selected policy from the Trained Policies table and updates Agent Performance + Execution Logs', () => {
    renderRLPage();

    fireEvent.click(screen.getByRole('button', { name: /Evaluate qtable_peak_v1\.pkl/i }));

    const performance = screen.getByRole('region', { name: /Agent Performance/i });
    expect(within(performance).getByText('26.8 s')).toBeInTheDocument();
    expect(within(performance).getByText('7.4 veh')).toBeInTheDocument();
    expect(within(performance).getByText('1,740 v/h')).toBeInTheDocument();
    expect(within(performance).getByText('82.1%')).toBeInTheDocument();

    const logRegion = screen.getByRole('log', { name: /RL training execution log entries/i });
    expect(logRegion).toHaveTextContent(/Loaded illustrative policy qtable_peak_v1\.pkl/i);
  });
});
