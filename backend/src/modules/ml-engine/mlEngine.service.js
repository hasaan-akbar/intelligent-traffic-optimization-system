import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { PATHS } from '../../config/paths.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertWritablePath } from '../../utils/fileGuard.js';
import { logger } from '../../utils/logger.js';
import { parsePagination } from '../../utils/pagination.js';
import {
  buildCompareControllersCommand,
  parseCompareControllersResult,
} from './adapters/compare.adapter.js';
import {
  buildEvaluateControllerCommand,
  parseEvaluateControllerResult,
} from './adapters/evaluate.adapter.js';
import { buildGaOptimizationCommand, parseGaOptimizationResult } from './adapters/ga.adapter.js';
import { buildRlTrainingCommand, parseRlTrainingResult } from './adapters/rl.adapter.js';
import {
  buildVideoAnalysisCommand,
  parseVideoAnalysisResult,
} from './adapters/video.adapter.js';
import * as experimentsRepo from '../experiments/experiments.repository.js';
import * as optimizationRepo from '../optimization/optimization.repository.js';
import * as videosRepo from '../videos/videos.repository.js';
import { assertReadableArtifact } from '../../utils/fileGuard.js';
import * as defaultDomainSync from './domainSync.service.js';
import * as jobsRepo from './jobs.repository.js';
import { checkPythonRuntimeHealth } from './pythonHealth.service.js';
import { defaultProcessManager } from './pythonProcessManager.js';

function sanitizeErrorText(stderr, fallback) {
  if (!stderr) return fallback;
  const lines = String(stderr)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return fallback;
  return lines[lines.length - 1].slice(0, 500);
}

export function createMlEngineService({
  processManager = defaultProcessManager,
  healthChecker = checkPythonRuntimeHealth,
  jobRepository = jobsRepo,
  domainSync = null,
  paths = PATHS,
} = {}) {
  const effectiveDomainSync = domainSync ?? (jobRepository === jobsRepo ? defaultDomainSync : null);

  async function verifyTargetOwnership(user, { experimentId = null, videoId = null }) {
    if (!effectiveDomainSync) return;
    if (experimentId !== null) {
      const exp = await experimentsRepo.findByIdOrCode(experimentId);
      if (!exp) {
        throw ApiError.notFound('Referenced experiment does not exist.', 'EXPERIMENT_NOT_FOUND');
      }
      if (user.role !== 'admin' && Number(exp.user_id) !== Number(user.id)) {
        throw ApiError.forbidden(
          'You do not have permission to run ML jobs on this experiment.',
          'FORBIDDEN'
        );
      }
    }
    if (videoId !== null) {
      const vid = await videosRepo.findByIdOrCodeRaw(videoId);
      if (!vid) {
        throw ApiError.notFound('Referenced video does not exist.', 'VIDEO_NOT_FOUND');
      }
      const isOwner = Number(vid.user_id) === Number(user.id);
      if (user.role !== 'admin' && !isOwner && !Boolean(vid.is_sample)) {
        throw ApiError.forbidden(
          'You do not have permission to analyze this video.',
          'FORBIDDEN'
        );
      }
    }
  }

  async function dispatchAsyncJob({
    user,
    userId,
    jobType,
    experimentId = null,
    videoId = null,
    buildCommand,
    parseOutput,
    timeoutMs = undefined,
  }) {
    if (user && (experimentId !== null || videoId !== null)) {
      await verifyTargetOwnership(user, { experimentId, videoId });
    }

    if (experimentId !== null || videoId !== null) {
      const busy = await jobRepository.hasActiveJobForTarget({ experimentId, videoId });
      if (busy) {
        throw ApiError.conflict(
          'An active ML job is already queued or running for this target resource.',
          'JOB_ALREADY_RUNNING'
        );
      }
    }

    const jobId = crypto.randomUUID();
    const jobDir = assertWritablePath(path.join(paths.jobsDir, jobId));
    await fs.mkdir(jobDir, { recursive: true });

    const cmd = buildCommand(jobDir);

    await jobRepository.createJob({
      id: jobId,
      userId,
      jobType,
      experimentId,
      videoId,
      outputDir: jobDir,
      commandSummary: cmd.commandSummary,
    });

    // Fire-and-forget managed background execution (NFR-09)
    processManager
      .runScript({
        executionId: jobId,
        scriptKey: cmd.scriptKey,
        args: cmd.args,
        timeoutMs,
        onStart: async (pid) => {
          if (effectiveDomainSync) {
            await effectiveDomainSync.syncJobRunning({
              jobId,
              pid,
              experimentId,
              videoId,
              commandSummary: cmd.commandSummary,
            });
          } else {
            await jobRepository.markJobRunning(jobId, pid);
          }
        },
      })
      .then(async (execResult) => {
        if (execResult.cancelled) {
          if (effectiveDomainSync) {
            await effectiveDomainSync.syncJobTerminalError({
              jobId,
              targetStatus: 'CANCELLED',
              exitCode: execResult.exitCode,
              errorMessage: 'Job cancelled',
              experimentId,
              videoId,
            });
          } else {
            await jobRepository.markJobCancelled(jobId, 'Job cancelled');
          }
          return;
        }
        if (execResult.timedOut) {
          const msg = 'ML Engine execution timed out before completion.';
          if (effectiveDomainSync) {
            await effectiveDomainSync.syncJobTerminalError({
              jobId,
              targetStatus: 'FAILED',
              exitCode: execResult.exitCode,
              errorMessage: msg,
              experimentId,
              videoId,
            });
          } else {
            await jobRepository.markJobFailed(jobId, {
              exitCode: execResult.exitCode,
              errorMessage: msg,
            });
          }
          return;
        }
        if (!execResult.ok) {
          const msg = sanitizeErrorText(
            execResult.stderr,
            `ML Engine process exited with code ${execResult.exitCode}`
          );
          if (effectiveDomainSync) {
            await effectiveDomainSync.syncJobTerminalError({
              jobId,
              targetStatus: 'FAILED',
              exitCode: execResult.exitCode,
              errorMessage: msg,
              experimentId,
              videoId,
            });
          } else {
            await jobRepository.markJobFailed(jobId, {
              exitCode: execResult.exitCode,
              errorMessage: msg,
            });
          }
          return;
        }

        // Verify actual output JSON artifact before marking COMPLETED and persisting domain records
        try {
          const parsedOutput = await parseOutput(cmd);
          if (effectiveDomainSync) {
            await effectiveDomainSync.syncJobCompleted({
              jobId,
              jobType,
              experimentId,
              videoId,
              cmd,
              parsedOutput,
              projectRoot: paths.projectRoot,
            });
          } else {
            await jobRepository.markJobCompleted(jobId, {
              resultJsonPath: cmd.resultJsonPath,
              exitCode: 0,
            });
          }
        } catch (parseErr) {
          const msg = parseErr.detail || parseErr.message || 'Invalid ML output artifact';
          if (effectiveDomainSync) {
            await effectiveDomainSync.syncJobTerminalError({
              jobId,
              targetStatus: 'FAILED',
              exitCode: 0,
              errorMessage: msg,
              experimentId,
              videoId,
            });
          } else {
            await jobRepository.markJobFailed(jobId, {
              exitCode: 0,
              errorMessage: msg,
            });
          }
        }
      })
      .catch(async (err) => {
        logger.error('Unexpected ML job runner error', { jobId, error: err.message });
        if (effectiveDomainSync) {
          await effectiveDomainSync.syncJobTerminalError({
            jobId,
            targetStatus: 'FAILED',
            exitCode: null,
            errorMessage: 'Unexpected ML execution failure',
            experimentId,
            videoId,
          });
        } else {
          await jobRepository.markJobFailed(jobId, {
            exitCode: null,
            errorMessage: 'Unexpected ML execution failure',
          });
        }
      });

    return {
      job_id: jobId,
      job_type: jobType,
      status: 'QUEUED',
      poll_url: `/api/ml/jobs/${jobId}`,
    };
  }

  return {
    async getHealth({ force = false } = {}) {
      const runtime = await healthChecker({ force });
      return {
        ...runtime,
        queue: processManager.getStats(),
      };
    },

    getCapabilities() {
      return {
        operations: [
          {
            key: 'traffic_analysis',
            endpoint: 'POST /api/ml/traffic/analyze',
            script: 'ml-engine/scripts/analyze_video.py',
            detector: 'yolo11n.pt',
            classes: ['car', 'motorcycle', 'bus', 'truck'],
            execution_mode: 'async',
          },
          {
            key: 'ga_optimization',
            endpoint: 'POST /api/ml/optimization/ga',
            script: 'ml-engine/scripts/optimize_ga.py',
            scenarios: ['low', 'medium', 'high', 'balanced', 'rush_hour'],
            chromosome: ['g_ns', 'g_ew'],
            green_bounds_s: [10, 60],
            selection_strategy: 'tournament',
            fitness_function: 'F = -(1.0 * avg_wait + 2.5 * avg_queue)',
            execution_mode: 'async',
          },
          {
            key: 'rl_optimization',
            endpoint: 'POST /api/ml/optimization/rl',
            script: 'ml-engine/scripts/train_rl.py',
            algorithms: ['tabular_q_learning'],
            scenarios: ['low', 'medium', 'high', 'balanced', 'rush_hour'],
            policy_format: 'json',
            execution_mode: 'async',
          },
          {
            key: 'controller_evaluation',
            endpoint: 'POST /api/ml/evaluation/controller',
            script: 'ml-engine/scripts/evaluate_controller.py',
            controllers: ['fixed_time', 'ga', 'rl'],
            scenarios: ['balanced', 'rush_hour'],
            execution_mode: 'async',
          },
          {
            key: 'controller_comparison',
            endpoint: 'POST /api/ml/evaluation/compare',
            script: 'ml-engine/scripts/compare_controllers.py',
            controllers: ['fixed_time', 'ga', 'rl'],
            scenarios: ['balanced', 'rush_hour'],
            execution_mode: 'async',
          },
        ],
      };
    },

    async submitTrafficAnalysis(user, params) {
      return dispatchAsyncJob({
        user,
        userId: user.id,
        jobType: 'video_analysis',
        videoId: params.video_id ?? null,
        buildCommand: (jobDir) => buildVideoAnalysisCommand(params, jobDir),
        parseOutput: (cmd) => parseVideoAnalysisResult(cmd.resultJsonPath),
      });
    },

    async submitGaOptimization(user, params) {
      return dispatchAsyncJob({
        user,
        userId: user.id,
        jobType: 'ga_optimization',
        experimentId: params.experiment_id ?? null,
        buildCommand: (jobDir) => buildGaOptimizationCommand(params, jobDir),
        parseOutput: (cmd) => parseGaOptimizationResult(cmd.planJsonPath, cmd.resultJsonPath),
      });
    },

    async submitRlOptimization(user, params) {
      return dispatchAsyncJob({
        user,
        userId: user.id,
        jobType: 'rl_training',
        experimentId: params.experiment_id ?? null,
        buildCommand: (jobDir) => buildRlTrainingCommand(params, jobDir),
        parseOutput: (cmd) => parseRlTrainingResult(cmd.policyJsonPath, cmd.resultJsonPath),
      });
    },

    async submitControllerEvaluation(user, params) {
      const effectiveParams = { ...params };

      if (effectiveDomainSync && effectiveParams.controller === 'ga') {
        const validateGaPlanFile = async (candidatePath) => {
          const safePlanPath = assertReadableArtifact(candidatePath);
          let rawPlan;
          try {
            rawPlan = await fs.readFile(safePlanPath, 'utf8');
          } catch {
            throw ApiError.badRequest(
              'Configured GA timing plan file was not found on disk.',
              'MISSING_POLICY_ARTIFACT'
            );
          }
          let parsedPlan;
          try {
            parsedPlan = JSON.parse(rawPlan);
          } catch {
            throw ApiError.badRequest(
              'Configured GA timing plan file contains invalid JSON.',
              'INVALID_POLICY_ARTIFACT'
            );
          }
          const gNs = Number(parsedPlan?.g_ns);
          const gEw = Number(parsedPlan?.g_ew);
          if (
            !Number.isFinite(gNs) ||
            !Number.isFinite(gEw) ||
            gNs < 10 ||
            gNs > 60 ||
            gEw < 10 ||
            gEw > 60
          ) {
            throw ApiError.badRequest(
              'GA timing plan JSON is invalid: numeric g_ns and g_ew between 10 and 60 seconds are required.',
              'INVALID_POLICY_ARTIFACT'
            );
          }
          return safePlanPath;
        };

        if (effectiveParams.ga_plan_path) {
          await validateGaPlanFile(effectiveParams.ga_plan_path);
        } else {
          const userIdFilter =
            user.role === 'admin' || user.role === 'researcher' ? null : user.id;
          const { items } = await optimizationRepo.listGaRuns({
            userId: userIdFilter,
            scenario: effectiveParams.scenario,
            status: 'COMPLETED',
            limit: 20,
            offset: 0,
          });
          let resolvedPath = null;
          for (const run of items) {
            if (!run.plan_path) continue;
            try {
              await validateGaPlanFile(run.plan_path);
              resolvedPath = run.plan_path;
              break;
            } catch {
              // Try next candidate if an older job artifact was cleaned up
            }
          }
          if (!resolvedPath) {
            throw ApiError.badRequest(
              `No valid completed GA timing plan is available on disk for scenario "${effectiveParams.scenario}". Run GA Optimization first or specify ga_plan_path.`,
              'MISSING_POLICY_ARTIFACT'
            );
          }
          effectiveParams.ga_plan_path = resolvedPath;
        }
      } else if (effectiveDomainSync && effectiveParams.controller === 'rl') {
        if (!effectiveParams.rl_policy_path) {
          const userIdFilter =
            user.role === 'admin' || user.role === 'researcher' ? null : user.id;
          const { items } = await optimizationRepo.listRlModels({
            userId: userIdFilter,
            scenario: effectiveParams.scenario,
            status: 'READY',
            limit: 10,
            offset: 0,
          });
          const match = items.find((r) => Boolean(r.model_path));
          if (match) {
            effectiveParams.rl_policy_path = match.model_path;
          }
        }
        if (effectiveParams.rl_policy_path) {
          const safePolicyPath = assertReadableArtifact(effectiveParams.rl_policy_path);
          try {
            const rawPolicy = await fs.readFile(safePolicyPath, 'utf8');
            const parsedPolicy = JSON.parse(rawPolicy);
            if (parsedPolicy?.algorithm !== 'tabular_q_learning' || !parsedPolicy?.q_table) {
              throw new Error('Invalid RL policy structure');
            }
          } catch {
            throw ApiError.badRequest(
              'Configured RL policy artifact is missing or invalid.',
              'INVALID_POLICY_ARTIFACT'
            );
          }
        }
      }

      return dispatchAsyncJob({
        user,
        userId: user.id,
        jobType: 'simulation',
        experimentId: effectiveParams.experiment_id ?? null,
        buildCommand: (jobDir) => buildEvaluateControllerCommand(effectiveParams, jobDir),
        parseOutput: (cmd) => parseEvaluateControllerResult(cmd.resultJsonPath),
      });
    },

    async submitControllerComparison(user, params) {
      return dispatchAsyncJob({
        user,
        userId: user.id,
        jobType: 'benchmark',
        buildCommand: (jobDir) => buildCompareControllersCommand(params, jobDir),
        parseOutput: (cmd) => parseCompareControllersResult(cmd.resultJsonPath),
      });
    },

    async getJobById(requestingUser, jobId) {
      const job = await jobRepository.findJobById(jobId);
      if (!job) {
        throw ApiError.notFound('ML background job not found.', 'JOB_NOT_FOUND');
      }

      if (requestingUser.role !== 'admin' && job.user_id !== requestingUser.id) {
        throw ApiError.forbidden('You do not have permission to view this job.', 'FORBIDDEN');
      }

      let resultPayload = null;
      if (job.status === 'COMPLETED' && job.result_json_path) {
        try {
          const raw = await fs.readFile(job.result_json_path, 'utf8');
          resultPayload = JSON.parse(raw);
        } catch {
          resultPayload = null;
        }
      }

      return {
        id: job.id,
        job_type: job.job_type,
        experiment_id: job.experiment_id,
        video_id: job.video_id,
        status: job.status,
        progress_pct: job.progress_pct,
        command_summary: job.command_summary,
        exit_code: job.exit_code,
        error_message: job.error_message,
        started_at: job.started_at,
        completed_at: job.completed_at,
        created_at: job.created_at,
        result: resultPayload,
      };
    },

    async listJobs(requestingUser, query) {
      const { page, limit, offset } = parsePagination(query, {
        defaultLimit: 20,
        maxLimit: 100,
      });

      const userIdFilter = requestingUser.role === 'admin' ? null : requestingUser.id;
      const { items, total } = await jobRepository.listJobs({
        userId: userIdFilter,
        status: query.status || null,
        jobType: query.job_type || null,
        limit,
        offset,
      });

      const safeItems = items.map((j) => ({
        id: j.id,
        job_type: j.job_type,
        experiment_id: j.experiment_id,
        video_id: j.video_id,
        status: j.status,
        progress_pct: j.progress_pct,
        command_summary: j.command_summary,
        exit_code: j.exit_code,
        error_message: j.error_message,
        started_at: j.started_at,
        completed_at: j.completed_at,
        created_at: j.created_at,
      }));

      return { items: safeItems, page, limit, total };
    },

    async cancelJob(requestingUser, jobId) {
      const job = await jobRepository.findJobById(jobId);
      if (!job) {
        throw ApiError.notFound('ML background job not found.', 'JOB_NOT_FOUND');
      }

      if (requestingUser.role !== 'admin' && job.user_id !== requestingUser.id) {
        throw ApiError.forbidden('You do not have permission to cancel this job.', 'FORBIDDEN');
      }

      if (job.status !== 'QUEUED' && job.status !== 'RUNNING') {
        throw ApiError.conflict(
          `Job is already in terminal state "${job.status}" and cannot be cancelled.`,
          'JOB_NOT_CANCELLABLE'
        );
      }

      processManager.cancel(jobId);
      if (effectiveDomainSync) {
        await effectiveDomainSync.syncJobTerminalError({
          jobId,
          targetStatus: 'CANCELLED',
          exitCode: null,
          errorMessage: 'Cancelled by user',
          experimentId: job.experiment_id,
          videoId: job.video_id,
        });
      } else {
        await jobRepository.markJobCancelled(jobId, 'Cancelled by user');
      }
      return { id: jobId, status: 'CANCELLED' };
    },
  };
}

export const defaultMlEngineService = createMlEngineService();
export default defaultMlEngineService;
