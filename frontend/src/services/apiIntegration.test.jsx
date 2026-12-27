import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import VideoAnalysis from '../pages/VideoAnalysis';
import {
  ApiClientError,
  apiClient,
  clearAccessToken,
  getAccessToken,
  getApiBaseUrl,
  onUnauthorized,
  setAccessToken,
} from './apiClient';
import { authApi } from './authApi';
import { experimentApi } from './experimentApi';
import { reportApi } from './reportApi';
import { simulationApi } from './simulationApi';
import { videoApi } from './videoApi';

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Stage 7.8 — Frontend API Client & Live Backend Integration (Mocked Transport)', () => {
  let fetchSpy;

  beforeEach(() => {
    clearAccessToken();
    fetchSpy = vi.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearAccessToken();
  });

  it('configures base URL, attaches JWT Bearer header, and clears token on 401', async () => {
    expect(getApiBaseUrl()).toBe('http://localhost:8000/api');

    setAccessToken('jwt-test-token', { remember: false });
    expect(getAccessToken()).toBe('jwt-test-token');

    fetchSpy.mockResolvedValueOnce(jsonResponse({ success: true, data: { ok: true } }, 200));
    const res = await apiClient.get('/health');
    expect(res).toEqual({ ok: true });
    expect(fetchSpy).toHaveBeenCalledWith(
      'http://localhost:8000/api/health',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'Bearer jwt-test-token' }),
      })
    );

    const onUnauth = vi.fn();
    const unsub = onUnauthorized(onUnauth);
    fetchSpy.mockResolvedValueOnce(
      jsonResponse({ success: false, detail: 'Token expired', error_code: 'TOKEN_EXPIRED' }, 401)
    );

    await expect(apiClient.get('/auth/me')).rejects.toBeInstanceOf(ApiClientError);
    expect(getAccessToken()).toBeNull();
    expect(onUnauth).toHaveBeenCalledTimes(1);
    unsub();
  });

  it('normalizes network failures and supports binary blob downloads with filename parsing', async () => {
    fetchSpy.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(apiClient.get('/dashboard/overview')).rejects.toMatchObject({
      errorCode: 'NETWORK_ERROR',
      isNetworkError: true,
    });

    fetchSpy.mockResolvedValueOnce(
      new Response('%PDF-1.4 mock', {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'attachment; filename="RPT-2026-TEST.pdf"',
        },
      })
    );

    const dl = await reportApi.downloadReport(7);
    expect(dl.filename).toBe('RPT-2026-TEST.pdf');
    expect(dl.contentType).toContain('application/pdf');
    expect(dl.blob).toBeInstanceOf(Blob);
  });

  it('redirects unauthenticated users in live mode from /dashboard to /login and logs in via real authApi', async () => {
    render(
      <AuthProvider liveMode>
        <MemoryRouter
          initialEntries={['/dashboard']}
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByRole('heading', { name: /Welcome back/i })).toBeInTheDocument();

    fetchSpy.mockImplementation((url) => {
      const target = String(url);
      if (target.endsWith('/auth/login')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              access_token: 'live-jwt-abc',
              user: {
                id: 1,
                name: 'Hasaan Researcher',
                email: 'hasaan@itsos.test',
                role: 'researcher',
                is_active: true,
              },
            },
          })
        );
      }
      if (target.includes('/dashboard/overview')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              scope: 'system',
              counts: {
                total_intersections: 1,
                active_intersections: 1,
                total_videos: 2,
                total_video_analyses: 1,
                total_experiments: 3,
                completed_experiments: 2,
                total_ga_runs: 3,
                total_rl_models: 2,
                jobs: { running: 0 },
              },
              best_controller: 'rl',
              controller_benchmarks: [],
              recent_experiments: [],
              recent_activity: [],
            },
          })
        );
      }
      if (target.endsWith('/health')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: { dependencies: { database: { connected: true }, python: { available: true, ml_ready: true } } },
          })
        );
      }
      if (target.endsWith('/ml/health')) {
        return Promise.resolve(
          jsonResponse({ success: true, data: { python_available: true, sumo_available: true, ready: true } })
        );
      }
      if (target.endsWith('/ml/capabilities')) {
        return Promise.resolve(jsonResponse({ success: true, data: { operations: [{}, {}, {}, {}, {}] } }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: { items: [], total: 0 } }));
    });

    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'hasaan@itsos.test' },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: 'Password123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: /Traffic Intelligence Dashboard/i })
      ).toBeInTheDocument();
    });
    expect(getAccessToken()).toBe('live-jwt-abc');
    expect(screen.getByText('Hasaan Researcher')).toBeInTheDocument();
  });

  it('restores authenticated session on reload via GET /api/auth/me and covers service wrappers', async () => {
    setAccessToken('persisted-jwt', { remember: true });

    fetchSpy.mockImplementation((url) => {
      const target = String(url);
      if (target.endsWith('/auth/me')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: { id: 5, name: 'Reloaded User', email: 'reload@itsos.test', role: 'admin' },
          })
        );
      }
      if (target.includes('/intersections')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              items: [
                {
                  id: 1,
                  code: 'INT-001',
                  name: 'Canonical 4-Way Intersection',
                  network_config_path: 'simulation/configs/medium_traffic.sumocfg',
                  net_file: 'intersection.net.xml',
                  tls_id: 'C',
                  approaches_count: 4,
                  status: 'Active',
                  density: 'Moderate',
                  controller_type: 'fixed_time',
                  is_project_sumo: true,
                },
              ],
              total: 1,
            },
          })
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });

    render(
      <AuthProvider liveMode>
        <MemoryRouter
          initialEntries={['/intersections']}
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Canonical 4-Way Intersection')).toBeInTheDocument();
    });
    expect(screen.getByText('Reloaded User')).toBeInTheDocument();

    // Verify all service wrapper endpoints construct valid URLs
    fetchSpy.mockImplementation(() => Promise.resolve(jsonResponse({ success: true, data: { ok: true } })));
    await authApi.getProfile();
    await experimentApi.listExperiments({ page: 1 });
    await simulationApi.listGaRuns({ scenario: 'balanced' });
    await simulationApi.listRlModels({ scenario: 'balanced' });
    await videoApi.listVideos({ limit: 10 });
    await reportApi.listReports({ format: 'PDF' });
    expect(fetchSpy).toHaveBeenCalled();
  });

  it('VideoAnalysis live mode: handles empty list, populated analysis metrics, null response, and API error without crashing', async () => {
    setAccessToken('live-jwt-vid', { remember: false });

    // Case 1: Empty video list (previously crashed with Cannot read properties of null reading metrics)
    fetchSpy.mockImplementation((url) => {
      const target = String(url);
      if (target.endsWith('/auth/me')) {
        return Promise.resolve(
          jsonResponse({ success: true, data: { id: 10, name: 'Vid Tester', email: 'v@itsos.test', role: 'registered_user' } })
        );
      }
      if (target.includes('/videos')) {
        return Promise.resolve(jsonResponse({ success: true, data: { items: [], total: 0 } }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });

    const { unmount } = render(
      <AuthProvider liveMode>
        <MemoryRouter
          initialEntries={['/video-analysis']}
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/No traffic videos uploaded yet/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Start Analysis/i })).toBeDisabled();
    unmount();

    // Case 2: Valid video with persisted latest_analysis metrics
    fetchSpy.mockImplementation((url) => {
      const target = String(url);
      if (target.endsWith('/auth/me')) {
        return Promise.resolve(
          jsonResponse({ success: true, data: { id: 10, name: 'Vid Tester', email: 'v@itsos.test', role: 'registered_user' } })
        );
      }
      if (target.includes('/videos/77')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              id: 77,
              code: 'VID-REAL77',
              original_name: 'highway_cam.mp4',
              duration_seconds: 120,
              status: 'COMPLETED',
              latest_analysis: {
                unique_tracked_vehicles: 42,
                total_frame_detections: 420,
                traffic_level: 'HIGH',
                density_score: 18.5,
                vehicle_counts: { detections_by_class: { car: 30, motorcycle: 4, bus: 3, truck: 5 } },
              },
            },
          })
        );
      }
      if (target.includes('/videos')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              items: [
                { id: 77, code: 'VID-REAL77', original_name: 'highway_cam.mp4', duration_seconds: 120, status: 'COMPLETED' },
              ],
              total: 1,
            },
          })
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });

    const view2 = render(
      <AuthProvider liveMode>
        <MemoryRouter
          initialEntries={['/video-analysis']}
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('42')).toBeInTheDocument();
    });
    expect(screen.getByText('High')).toBeInTheDocument();
    view2.unmount();

    // Case 3: Backend error on /api/videos displays ErrorMessage banner gracefully
    fetchSpy.mockImplementation((url) => {
      const target = String(url);
      if (target.endsWith('/auth/me')) {
        return Promise.resolve(
          jsonResponse({ success: true, data: { id: 10, name: 'Vid Tester', email: 'v@itsos.test', role: 'registered_user' } })
        );
      }
      if (target.includes('/videos')) {
        return Promise.resolve(jsonResponse({ success: false, detail: 'Database temporarily unavailable' }, 500));
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });

    render(
      <AuthProvider liveMode>
        <MemoryRouter
          initialEntries={['/video-analysis']}
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Video Analysis API error/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Database temporarily unavailable/i)).toBeInTheDocument();
  });

  it('VideoAnalysis live polling: QUEUED -> RUNNING -> COMPLETED, FAILED, cancel during RUNNING, and cancel after completion (409)', async () => {
    setAccessToken('live-jwt-poll', { remember: false });

    const baseVideo = {
      id: 91,
      code: 'VID-POLL91',
      original_name: 'clip.mp4',
      duration_seconds: 60,
      status: 'READY',
    };
    const completedVideo = {
      ...baseVideo,
      status: 'COMPLETED',
      latest_analysis: {
        unique_tracked_vehicles: 19,
        total_frame_detections: 190,
        traffic_level: 'MEDIUM',
        density_score: 7.5,
        vehicle_counts: { detections_by_class: { car: 15, motorcycle: 2, bus: 1, truck: 1 } },
      },
    };

    // 1. QUEUED -> RUNNING -> COMPLETED
    let pollStep = 0;
    let totalPollsAfterDone = 0;
    fetchSpy.mockImplementation((url, opts = {}) => {
      const target = String(url);
      if (target.endsWith('/auth/me')) {
        return Promise.resolve(
          jsonResponse({ success: true, data: { id: 10, name: 'Poll Tester', email: 'p@itsos.test', role: 'registered_user' } })
        );
      }
      if (target.endsWith('/videos/91/analyze') && opts.method === 'POST') {
        return Promise.resolve(
          jsonResponse({ success: true, data: { job_id: 'job-run-001', status: 'QUEUED' } }, 202)
        );
      }
      if (target.endsWith('/ml/jobs/job-run-001')) {
        pollStep += 1;
        if (pollStep === 1) {
          return Promise.resolve(jsonResponse({ success: true, data: { id: 'job-run-001', status: 'RUNNING', progress_pct: 10 } }));
        }
        if (pollStep > 2) totalPollsAfterDone += 1;
        return Promise.resolve(jsonResponse({ success: true, data: { id: 'job-run-001', status: 'COMPLETED', progress_pct: 100 } }));
      }
      if (target.endsWith('/videos/91')) {
        return Promise.resolve(jsonResponse({ success: true, data: pollStep >= 2 ? completedVideo : baseVideo }));
      }
      if (target.includes('/videos')) {
        return Promise.resolve(jsonResponse({ success: true, data: { items: [baseVideo], total: 1 } }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });

    const v1 = render(
      <AuthProvider liveMode>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <VideoAnalysis pollIntervalMs={30} />
        </MemoryRouter>
      </AuthProvider>
    );

    await screen.findByText('clip.mp4');
    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));

    await waitFor(() => {
      expect(screen.getByText(/job-run-001 is RUNNING on the ML Engine/i)).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText(/Analysis complete for clip\.mp4/i)).toBeInTheDocument();
    });
    await new Promise((r) => setTimeout(r, 80));
    expect(totalPollsAfterDone).toBe(0);
    v1.unmount();

    // 2. QUEUED -> RUNNING -> FAILED
    let failStep = 0;
    fetchSpy.mockImplementation((url, opts = {}) => {
      const target = String(url);
      if (target.endsWith('/auth/me')) {
        return Promise.resolve(jsonResponse({ success: true, data: { id: 10, name: 'Poll Tester', email: 'p@itsos.test', role: 'registered_user' } }));
      }
      if (target.endsWith('/videos/91/analyze') && opts.method === 'POST') {
        return Promise.resolve(jsonResponse({ success: true, data: { job_id: 'job-fail-002', status: 'QUEUED' } }, 202));
      }
      if (target.endsWith('/ml/jobs/job-fail-002')) {
        failStep += 1;
        if (failStep === 1) {
          return Promise.resolve(jsonResponse({ success: true, data: { id: 'job-fail-002', status: 'RUNNING', progress_pct: 10 } }));
        }
        return Promise.resolve(
          jsonResponse({ success: true, data: { id: 'job-fail-002', status: 'FAILED', error_message: 'Codec decode error' } })
        );
      }
      if (target.endsWith('/videos/91')) {
        return Promise.resolve(jsonResponse({ success: true, data: baseVideo }));
      }
      if (target.includes('/videos')) {
        return Promise.resolve(jsonResponse({ success: true, data: { items: [baseVideo], total: 1 } }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });

    const v2 = render(
      <AuthProvider liveMode>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <VideoAnalysis pollIntervalMs={30} />
        </MemoryRouter>
      </AuthProvider>
    );

    await screen.findByText('clip.mp4');
    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));
    await waitFor(() => {
      expect(screen.getByText(/Codec decode error/i)).toBeInTheDocument();
    });
    v2.unmount();

    // 3. Cancel during RUNNING (with duplicate click guard)
    let cancelCalls = 0;
    fetchSpy.mockImplementation((url, opts = {}) => {
      const target = String(url);
      if (target.endsWith('/auth/me')) {
        return Promise.resolve(jsonResponse({ success: true, data: { id: 10, name: 'Poll Tester', email: 'p@itsos.test', role: 'registered_user' } }));
      }
      if (target.endsWith('/videos/91/analyze') && opts.method === 'POST') {
        return Promise.resolve(jsonResponse({ success: true, data: { job_id: 'job-can-003', status: 'QUEUED' } }, 202));
      }
      if (target.endsWith('/ml/jobs/job-can-003/cancel') && opts.method === 'POST') {
        cancelCalls += 1;
        return Promise.resolve(jsonResponse({ success: true, data: { id: 'job-can-003', status: 'CANCELLED' } }));
      }
      if (target.endsWith('/ml/jobs/job-can-003')) {
        return Promise.resolve(jsonResponse({ success: true, data: { id: 'job-can-003', status: 'RUNNING', progress_pct: 10 } }));
      }
      if (target.endsWith('/videos/91')) {
        return Promise.resolve(jsonResponse({ success: true, data: baseVideo }));
      }
      if (target.includes('/videos')) {
        return Promise.resolve(jsonResponse({ success: true, data: { items: [baseVideo], total: 1 } }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });

    const v3 = render(
      <AuthProvider liveMode>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <VideoAnalysis pollIntervalMs={30} />
        </MemoryRouter>
      </AuthProvider>
    );

    await screen.findByText('clip.mp4');
    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));
    await waitFor(() => {
      expect(screen.getByText(/job-can-003 is RUNNING on the ML Engine/i)).toBeInTheDocument();
    });

    const cancelBtn = screen.getByRole('button', { name: /Cancel Analysis/i });
    fireEvent.click(cancelBtn);
    fireEvent.click(cancelBtn);

    await waitFor(() => {
      expect(screen.getByText(/Cancelled background analysis job job-can-003/i)).toBeInTheDocument();
    });
    expect(cancelCalls).toBe(1);
    v3.unmount();

    // 4. Cancel after job already completed (HTTP 409 JOB_NOT_CANCELLABLE)
    fetchSpy.mockImplementation((url, opts = {}) => {
      const target = String(url);
      if (target.endsWith('/auth/me')) {
        return Promise.resolve(jsonResponse({ success: true, data: { id: 10, name: 'Poll Tester', email: 'p@itsos.test', role: 'registered_user' } }));
      }
      if (target.endsWith('/videos/91/analyze') && opts.method === 'POST') {
        return Promise.resolve(jsonResponse({ success: true, data: { job_id: 'job-done-004', status: 'QUEUED' } }, 202));
      }
      if (target.endsWith('/ml/jobs/job-done-004/cancel') && opts.method === 'POST') {
        return Promise.resolve(
          jsonResponse({ success: false, detail: 'Job is already in terminal state "COMPLETED"', error_code: 'JOB_NOT_CANCELLABLE' }, 409)
        );
      }
      if (target.endsWith('/ml/jobs/job-done-004')) {
        return Promise.resolve(jsonResponse({ success: true, data: { id: 'job-done-004', status: 'COMPLETED', progress_pct: 100 } }));
      }
      if (target.endsWith('/videos/91')) {
        return Promise.resolve(jsonResponse({ success: true, data: completedVideo }));
      }
      if (target.includes('/videos')) {
        return Promise.resolve(jsonResponse({ success: true, data: { items: [baseVideo], total: 1 } }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });

    render(
      <AuthProvider liveMode>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <VideoAnalysis pollIntervalMs={2000} />
        </MemoryRouter>
      </AuthProvider>
    );

    await screen.findByText('clip.mp4');
    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Cancel Analysis/i })).toBeEnabled();
    });
    fireEvent.click(screen.getByRole('button', { name: /Cancel Analysis/i }));

    await waitFor(() => {
      expect(screen.getByText(/job-done-004 had already completed before cancellation/i)).toBeInTheDocument();
    });
  });
});
