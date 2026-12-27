import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { constants as fsConstants } from 'node:fs';
import { env } from '../../config/env.js';
import { PATHS } from '../../config/paths.js';
import { ApiError } from '../../utils/ApiError.js';
import { logger } from '../../utils/logger.js';

const MAX_BUFFER_LINES = 200;

function createLineRingBuffer(maxLines = MAX_BUFFER_LINES) {
  const lines = [];
  let remainder = '';
  return {
    push(chunk) {
      const text = remainder + String(chunk);
      const parts = text.split(/\r?\n/);
      remainder = parts.pop() ?? '';
      for (const line of parts) {
        if (lines.length >= maxLines) lines.shift();
        lines.push(line);
      }
    },
    flush() {
      if (remainder) {
        if (lines.length >= maxLines) lines.shift();
        lines.push(remainder);
        remainder = '';
      }
      return lines.join('\n');
    },
  };
}

function killProcessTree(child) {
  if (!child || child.killed) return;
  try {
    child.kill('SIGTERM');
  } catch {
    // ignore
  }
  if (process.platform === 'win32' && child.pid) {
    try {
      const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
        shell: false,
        windowsHide: true,
        stdio: 'ignore',
      });
      killer.unref?.();
    } catch {
      // ignore fallback errors
    }
  }
}

export class PythonProcessManager {
  constructor({
    pythonExecutable = PATHS.pythonExecutable,
    projectRoot = PATHS.projectRoot,
    approvedScripts = PATHS.mlScripts,
    maxConcurrent = env.MAX_CONCURRENT_JOBS,
    defaultTimeoutMs = env.JOB_TIMEOUT_MS,
    spawnFn = spawn,
  } = {}) {
    this.pythonExecutable = pythonExecutable;
    this.projectRoot = projectRoot;
    this.approvedScripts = approvedScripts;
    this.maxConcurrent = Math.max(1, Number(maxConcurrent) || 2);
    this.defaultTimeoutMs = Math.max(1000, Number(defaultTimeoutMs) || 1800000);
    this.spawnFn = spawnFn;

    this.activeCount = 0;
    this.queue = [];
    this.activeHandles = new Map(); // executionId -> { child, cancel }
  }

  resolveApprovedScript(scriptKey) {
    const scriptPath = this.approvedScripts?.[scriptKey];
    if (!scriptPath) {
      throw ApiError.forbidden(
        `Unapproved Python entry point "${scriptKey}" is not permitted`,
        'UNAPPROVED_SCRIPT'
      );
    }
    return scriptPath;
  }

  async verifyExecutable() {
    try {
      await fs.access(this.pythonExecutable, fsConstants.F_OK);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Executes a hardcoded internal probe via `python -c` (not exposed to user input).
   */
  async runProbe(probeCode, { timeoutMs = 15000 } = {}) {
    const exists = await this.verifyExecutable();
    if (!exists) {
      return {
        ok: false,
        exitCode: null,
        signal: null,
        timedOut: false,
        cancelled: false,
        stdout: '',
        stderr: `Python executable not found at configured path`,
        durationMs: 0,
      };
    }

    return this._spawnRaw(['-c', probeCode], {
      executionId: `probe_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timeoutMs,
      bypassQueue: true,
    });
  }

  /**
   * Enqueues and runs an approved ML Engine script with whitelisted CLI arguments.
   */
  runScript({
    executionId,
    scriptKey,
    args = [],
    timeoutMs = this.defaultTimeoutMs,
    onStart = undefined,
  }) {
    const scriptPath = this.resolveApprovedScript(scriptKey);
    if (!Array.isArray(args) || args.some((a) => typeof a !== 'string')) {
      throw ApiError.badRequest('Python CLI arguments must be an array of strings', 'INVALID_CLI_ARGS');
    }

    const fullArgs = [scriptPath, ...args];
    const id = executionId || `exec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    return new Promise((resolve, reject) => {
      const task = {
        id,
        fullArgs,
        timeoutMs,
        onStart,
        resolve,
        reject,
        cancelled: false,
      };
      this.queue.push(task);
      this._drainQueue();
    });
  }

  cancel(executionId) {
    // Check queued tasks first
    const idx = this.queue.findIndex((t) => t.id === executionId);
    if (idx !== -1) {
      const [task] = this.queue.splice(idx, 1);
      task.cancelled = true;
      task.resolve({
        ok: false,
        exitCode: null,
        signal: 'CANCELLED',
        timedOut: false,
        cancelled: true,
        stdout: '',
        stderr: 'Execution cancelled while queued',
        durationMs: 0,
      });
      return true;
    }

    // Check running processes
    const handle = this.activeHandles.get(executionId);
    if (handle) {
      handle.cancel();
      return true;
    }

    return false;
  }

  terminateAll() {
    while (this.queue.length > 0) {
      const task = this.queue.shift();
      task.cancelled = true;
      task.resolve({
        ok: false,
        exitCode: null,
        signal: 'SHUTDOWN',
        timedOut: false,
        cancelled: true,
        stdout: '',
        stderr: 'Execution cancelled due to server shutdown',
        durationMs: 0,
      });
    }
    for (const handle of this.activeHandles.values()) {
      handle.cancel();
    }
  }

  getStats() {
    return {
      activeCount: this.activeCount,
      queuedCount: this.queue.length,
      maxConcurrent: this.maxConcurrent,
    };
  }

  _drainQueue() {
    while (this.activeCount < this.maxConcurrent && this.queue.length > 0) {
      const task = this.queue.shift();
      if (task.cancelled) continue;
      this.activeCount += 1;

      this._spawnRaw(task.fullArgs, {
        executionId: task.id,
        timeoutMs: task.timeoutMs,
        onStart: task.onStart,
      })
        .then(task.resolve, task.reject)
        .finally(() => {
          this.activeCount = Math.max(0, this.activeCount - 1);
          this._drainQueue();
        });
    }
  }

  _spawnRaw(fullArgs, { executionId, timeoutMs, onStart }) {
    return new Promise((resolve) => {
      const startedAt = Date.now();
      const stdoutBuf = createLineRingBuffer();
      const stderrBuf = createLineRingBuffer();

      let settled = false;
      let timedOut = false;
      let cancelled = false;
      let timer = null;

      let child;
      try {
        child = this.spawnFn(this.pythonExecutable, fullArgs, {
          cwd: this.projectRoot,
          shell: false,
          windowsHide: true,
          env: {
            ...process.env,
            ITSOS_PROJECT_ROOT: this.projectRoot,
            PYTHONIOENCODING: 'utf-8',
          },
        });
      } catch (err) {
        resolve({
          ok: false,
          exitCode: null,
          signal: null,
          timedOut: false,
          cancelled: false,
          stdout: '',
          stderr: err.message || 'Failed to spawn Python process',
          durationMs: Date.now() - startedAt,
        });
        return;
      }

      const finish = (result) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        this.activeHandles.delete(executionId);
        resolve(result);
      };

      this.activeHandles.set(executionId, {
        child,
        cancel: () => {
          cancelled = true;
          killProcessTree(child);
        },
      });

      if (typeof onStart === 'function') {
        Promise.resolve(onStart(child.pid ?? null)).catch((err) => {
          logger.warn('onStart callback error', { executionId, error: err.message });
        });
      }

      if (timeoutMs > 0) {
        timer = setTimeout(() => {
          timedOut = true;
          killProcessTree(child);
        }, timeoutMs);
      }

      child.stdout?.on('data', (chunk) => stdoutBuf.push(chunk));
      child.stderr?.on('data', (chunk) => stderrBuf.push(chunk));

      child.on('error', (err) => {
        finish({
          ok: false,
          exitCode: null,
          signal: null,
          timedOut,
          cancelled,
          stdout: stdoutBuf.flush(),
          stderr: err.message || 'Python process spawn error',
          durationMs: Date.now() - startedAt,
        });
      });

      child.on('close', (code, signal) => {
        finish({
          ok: code === 0 && !timedOut && !cancelled,
          exitCode: code,
          signal,
          timedOut,
          cancelled,
          stdout: stdoutBuf.flush(),
          stderr: stderrBuf.flush(),
          durationMs: Date.now() - startedAt,
        });
      });
    });
  }
}

export const defaultProcessManager = new PythonProcessManager();
export default defaultProcessManager;
