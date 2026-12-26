import { SIMULATION_SPEEDS } from '../../utils/simulationFixtures';
import { DangerButton, PrimaryButton, SecondaryButton } from '../common/Button';

export function SimulationControls({
  status = 'idle',
  speed = '1.0x',
  onStart,
  onPause,
  onResume,
  onStop,
  onReset,
  onSpeedChange,
}) {
  const isRunning = status === 'running';
  const isPaused = status === 'paused';
  const isIdle = status === 'idle';

  return (
    <footer className="px-5 py-3.5 border-t border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Simulation controls">
        <PrimaryButton
          size="sm"
          icon="play_arrow"
          onClick={onStart}
          disabled={isRunning || isPaused}
        >
          Start
        </PrimaryButton>

        <SecondaryButton
          size="sm"
          icon="pause"
          onClick={onPause}
          disabled={!isRunning}
        >
          Pause
        </SecondaryButton>

        <SecondaryButton
          size="sm"
          icon="play_circle"
          onClick={onResume}
          disabled={!isPaused}
        >
          Resume
        </SecondaryButton>

        <DangerButton
          size="sm"
          icon="stop"
          onClick={onStop}
          disabled={!isRunning && !isPaused}
        >
          Stop
        </DangerButton>

        <button
          type="button"
          onClick={onReset}
          disabled={isIdle}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high disabled:opacity-40 disabled:cursor-not-allowed font-label text-label-md transition-colors duration-state-change"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            restart_alt
          </span>
          <span>Reset</span>
        </button>
      </div>

      <div className="flex items-center gap-2">
        <label htmlFor="sim-speed" className="font-label text-label-sm text-on-surface-variant">
          Speed:
        </label>
        <select
          id="sim-speed"
          value={speed}
          onChange={(event) => onSpeedChange && onSpeedChange(event.target.value)}
          className="px-2.5 py-1 rounded bg-surface-container border border-outline-variant font-mono text-mono-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
        >
          {SIMULATION_SPEEDS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    </footer>
  );
}

export default SimulationControls;
