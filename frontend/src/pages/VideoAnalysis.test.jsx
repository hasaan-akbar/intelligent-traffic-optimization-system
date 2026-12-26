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

function renderVideoAnalysisRoute() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/video-analysis']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('ITSOS Video Analysis Page', () => {
  it('renders upload panel, prominent video preview with detection overlay, 6 metrics, analytics, and history table', () => {
    renderVideoAnalysisRoute();

    expect(screen.getByRole('heading', { name: /Upload Traffic Video/i })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Video Preview & Detection Overlay/i })
    ).toBeInTheDocument();
    expect(screen.getByTestId('cv-overlay-layer')).toBeInTheDocument();
    expect(screen.getByText('Car #14')).toBeInTheDocument();
    expect(screen.getByText('Bus #03')).toBeInTheDocument();

    // 6 metric cards
    const metricsRegion = screen.getByRole('region', { name: /Detection Analysis Metrics/i });
    expect(within(metricsRegion).getByText('Total Vehicles')).toBeInTheDocument();
    expect(within(metricsRegion).getByText('148')).toBeInTheDocument();
    expect(within(metricsRegion).getByText('Estimated Traffic Density')).toBeInTheDocument();
    expect(within(metricsRegion).getByText('Moderate')).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: /Vehicle Count & Density Timeline/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Class Distribution & Movement/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Analysis History/i })).toBeInTheDocument();
  });

  it('enforces MP4-only validation (VPR-01 / AT-02) and accepts valid MP4 uploads', () => {
    renderVideoAnalysisRoute();
    const fileInput = screen.getByLabelText(/Browse MP4 traffic video files/i);

    // Invalid non-MP4 file rejected with clear error
    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(screen.getByText(/Video validation failed/i)).toBeInTheDocument();
    expect(screen.getByText(/Only valid MP4/i)).toBeInTheDocument();

    // Valid MP4 file accepted
    const validMp4 = new File([new Uint8Array(2048)], 'junction_sample.mp4', {
      type: 'video/mp4',
    });
    fireEvent.change(fileInput, { target: { files: [validMp4] } });
    expect(screen.queryByText(/Video validation failed/i)).not.toBeInTheDocument();
    expect(screen.getByTestId('selected-video-name')).toHaveTextContent('junction_sample.mp4');
  });

  it('toggles Detection Overlay vs Raw Video and updates playback timeline controls', () => {
    renderVideoAnalysisRoute();

    expect(screen.getByTestId('cv-overlay-layer')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Raw Video/i }));
    expect(screen.queryByTestId('cv-overlay-layer')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Detection Overlay/i }));
    expect(screen.getByTestId('cv-overlay-layer')).toBeInTheDocument();

    // Play / Pause toggle & timeline scrub
    fireEvent.click(screen.getByRole('button', { name: /Play video/i }));
    expect(screen.getByRole('button', { name: /Pause video/i })).toBeInTheDocument();

    fireEvent.change(screen.getByRole('slider', { name: /Video timeline/i }), {
      target: { value: '95' },
    });
    expect(screen.getByTestId('video-current-time')).toHaveTextContent('01:35');
  });

  it('handles sample clip switching, Start/Cancel Analysis demo state, and Export action', () => {
    renderVideoAnalysisRoute();

    // Switch sample clip via selector
    fireEvent.change(screen.getByLabelText(/Or select an illustrative sample clip/i), {
      target: { value: 'vid-002' },
    });
    const metricsRegion = screen.getByRole('region', { name: /Detection Analysis Metrics/i });
    expect(within(metricsRegion).getByText('312')).toBeInTheDocument();
    expect(within(metricsRegion).getByText('High')).toBeInTheDocument();

    // Start & Cancel demo analysis
    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));
    expect(screen.getByRole('button', { name: /Analyzing…/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Cancel Analysis/i })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: /Cancel Analysis/i }));
    expect(screen.getByText(/Cancelled preview analysis/i)).toBeInTheDocument();

    // Export UI action
    fireEvent.click(screen.getByRole('button', { name: /Export Results/i }));
    expect(screen.getByText(/Prepared illustrative CSV\/JSON preview export/i)).toBeInTheDocument();
  });
});
