/**
 * ITSOS Validation Utilities & Centralized Defaults
 *
 * Strictly grounded in:
 * - docs/SRS.md (FR-04, VPR-01..02, ISR-01..04, Table 9, Open Issues OI-02..OI-08)
 * - docs/api_specification.md (VAL-01..VAL-05)
 * - docs/use_cases.md (UC-01..UC-06 exception flows)
 */

export const CONTROLLER_TYPES = ['fixed_time', 'rl', 'ga'];

export const TRAFFIC_SCENARIOS = ['low', 'medium', 'high', 'rush_hour'];

export const REQUIRED_APPROACHES = ['north', 'south', 'east', 'west'];

/**
 * Centralized defaults for SRS Open Issues OI-04 through OI-08 so bounds can be
 * adjusted in one place once finalized by the project team/supervisor.
 */
export const VALIDATION_DEFAULTS = {
  passwordMinLength: 8,
  videoAllowedExtensions: ['.mp4'],
  videoAllowedMimeTypes: ['video/mp4'],
  videoMaxSizeBytes: 500 * 1024 * 1024, // 500 MB
  minGreenSeconds: 5,
  maxGreenSeconds: 120,
  minYellowSeconds: 2,
  maxYellowSeconds: 6,
  minClearanceSeconds: 1,
  maxClearanceSeconds: 5,
  minSimulationDuration: 60,
  maxSimulationDuration: 86400,
  minEvaluationRuns: 1,
  maxEvaluationRuns: 50,
  rlMinEpisodes: 1,
  rlMaxEpisodes: 10000,
  gaMinPopulation: 4,
  gaMaxPopulation: 500,
  gaMinGenerations: 1,
  gaMaxGenerations: 1000,
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email) {
  const trimmed = String(email || '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Email address is required.' };
  }
  if (!EMAIL_PATTERN.test(trimmed)) {
    return { valid: false, error: 'Enter a valid email address.' };
  }
  return { valid: true, error: '' };
}

export function evaluatePasswordStrength(password) {
  const value = String(password || '');
  if (!value) {
    return { score: 0, label: 'Enter password', tone: 'neutral' };
  }
  let score = 0;
  if (value.length >= VALIDATION_DEFAULTS.passwordMinLength) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;

  const meta = [
    { label: 'Weak', tone: 'error' },
    { label: 'Weak', tone: 'error' },
    { label: 'Fair', tone: 'warning' },
    { label: 'Good', tone: 'primary' },
    { label: 'Strong', tone: 'success' },
  ][score];

  return { score, ...meta };
}

export function validatePassword(password, { requireComplexity = false } = {}) {
  const value = String(password || '');
  if (!value.trim()) {
    return { valid: false, error: 'Password is required.' };
  }
  if (value.length < VALIDATION_DEFAULTS.passwordMinLength) {
    return {
      valid: false,
      error: `Password must be at least ${VALIDATION_DEFAULTS.passwordMinLength} characters.`,
    };
  }
  if (requireComplexity && !(/[\d]/.test(value) || /[^A-Za-z0-9]/.test(value))) {
    return {
      valid: false,
      error: 'Password must include at least one number or symbol.',
    };
  }
  return { valid: true, error: '' };
}

export function validateLoginForm({ email = '', password = '' } = {}) {
  const errors = {};
  const emailResult = validateEmail(email);
  if (!emailResult.valid) {
    errors.email = emailResult.error;
  }

  const passwordResult = validatePassword(password);
  if (!passwordResult.valid) {
    errors.password = passwordResult.error;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateRegisterForm({
  fullName = '',
  email = '',
  password = '',
  confirmPassword = '',
  acceptedTerms = false,
} = {}) {
  const errors = {};
  const trimmedName = String(fullName || '').trim();
  if (!trimmedName) {
    errors.fullName = 'Full name is required.';
  } else if (trimmedName.length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  }

  const emailResult = validateEmail(email);
  if (!emailResult.valid) {
    errors.email = emailResult.error;
  }

  const passwordResult = validatePassword(password, { requireComplexity: true });
  if (!passwordResult.valid) {
    errors.password =
      passwordResult.error === 'Password is required.'
        ? 'Password is required.'
        : 'Password must be at least 8 characters with a number or symbol.';
  }

  if (!String(confirmPassword || '').trim()) {
    errors.confirmPassword = 'Please confirm your password.';
  } else if (confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  if (!acceptedTerms) {
    errors.acceptedTerms = 'You must accept the Terms and Conditions to continue.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * VAL-01 / VPR-01 / VPR-02 / AT-02:
 * Enforces MP4 as the primary video format, non-empty stream, and size ceiling.
 */
export function validateVideoFile(file, maxSizeBytes = VALIDATION_DEFAULTS.videoMaxSizeBytes) {
  if (!file) {
    return { valid: false, error: 'Please select an MP4 traffic video file to upload.' };
  }

  const fileName = String(file.name || '').toLowerCase();
  const hasMp4Extension = VALIDATION_DEFAULTS.videoAllowedExtensions.some((ext) =>
    fileName.endsWith(ext)
  );
  const mimeType = String(file.type || '').toLowerCase();
  const hasValidMime =
    !mimeType || VALIDATION_DEFAULTS.videoAllowedMimeTypes.includes(mimeType);

  if (!hasMp4Extension || !hasValidMime) {
    return {
      valid: false,
      error: 'Unsupported video format. Only valid MP4 (.mp4) traffic videos are accepted.',
    };
  }

  if (typeof file.size === 'number' && file.size <= 0) {
    return {
      valid: false,
      error: 'The selected MP4 file is empty or corrupt (0 bytes).',
    };
  }

  if (typeof file.size === 'number' && file.size > maxSizeBytes) {
    const maxMb = Math.round(maxSizeBytes / (1024 * 1024));
    return {
      valid: false,
      error: `Video file exceeds the maximum allowed size of ${maxMb} MB.`,
    };
  }

  return { valid: true, error: '' };
}

/**
 * VAL-02 / ISR-01 / ISR-04:
 * Validates four-way intersection approaches and non-conflicting green/clearance timing bounds.
 */
export function validateIntersectionPhaseConfig(phaseConfig) {
  const errors = {};
  if (!phaseConfig || typeof phaseConfig !== 'object') {
    return { valid: false, errors: { phaseConfig: 'Phase configuration is required.' } };
  }

  const {
    approaches = [],
    fixed_green_durations = [],
    min_green_duration,
    max_green_duration,
    yellow_interval,
    clearance_interval,
  } = phaseConfig;

  const normalizedApproaches = approaches.map((a) => String(a).toLowerCase());
  const hasAllFour = REQUIRED_APPROACHES.every((dir) => normalizedApproaches.includes(dir));
  if (!hasAllFour) {
    errors.approaches = 'Four-way intersection must include north, south, east, and west approaches.';
  }

  const minG = Number(min_green_duration);
  const maxG = Number(max_green_duration);
  const yellow = Number(yellow_interval);
  const clearance = Number(clearance_interval);

  if (
    Number.isNaN(minG) ||
    minG < VALIDATION_DEFAULTS.minGreenSeconds ||
    minG > VALIDATION_DEFAULTS.maxGreenSeconds
  ) {
    errors.min_green_duration = `Minimum green must be between ${VALIDATION_DEFAULTS.minGreenSeconds} and ${VALIDATION_DEFAULTS.maxGreenSeconds} seconds.`;
  }

  if (
    Number.isNaN(maxG) ||
    maxG < VALIDATION_DEFAULTS.minGreenSeconds ||
    maxG > VALIDATION_DEFAULTS.maxGreenSeconds
  ) {
    errors.max_green_duration = `Maximum green must be between ${VALIDATION_DEFAULTS.minGreenSeconds} and ${VALIDATION_DEFAULTS.maxGreenSeconds} seconds.`;
  }

  if (!errors.min_green_duration && !errors.max_green_duration && minG > maxG) {
    errors.max_green_duration = 'Maximum green duration must be greater than or equal to minimum green.';
  }

  if (
    !Array.isArray(fixed_green_durations) ||
    fixed_green_durations.length !== 4 ||
    fixed_green_durations.some((g) => Number.isNaN(Number(g)) || Number(g) < minG || Number(g) > maxG)
  ) {
    errors.fixed_green_durations =
      'Provide 4 phase green durations, each within the configured min/max green bounds.';
  }

  if (
    Number.isNaN(yellow) ||
    yellow < VALIDATION_DEFAULTS.minYellowSeconds ||
    yellow > VALIDATION_DEFAULTS.maxYellowSeconds
  ) {
    errors.yellow_interval = `Yellow interval must be between ${VALIDATION_DEFAULTS.minYellowSeconds} and ${VALIDATION_DEFAULTS.maxYellowSeconds} seconds.`;
  }

  if (
    Number.isNaN(clearance) ||
    clearance < VALIDATION_DEFAULTS.minClearanceSeconds ||
    clearance > VALIDATION_DEFAULTS.maxClearanceSeconds
  ) {
    errors.clearance_interval = `Clearance (all-red) interval must be between ${VALIDATION_DEFAULTS.minClearanceSeconds} and ${VALIDATION_DEFAULTS.maxClearanceSeconds} seconds.`;
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * VAL-03 / ISR-03 (Table 9):
 * Validates simulation experiment parameters.
 */
export function validateSimulationParams(params = {}) {
  const errors = {};
  if (!CONTROLLER_TYPES.includes(params.controller_type)) {
    errors.controller_type = 'Select a valid controller (fixed_time, rl, or ga).';
  }
  if (!TRAFFIC_SCENARIOS.includes(params.scenario)) {
    errors.scenario = 'Select a valid traffic scenario (low, medium, high, or rush_hour).';
  }
  if (params.seed === '' || params.seed === null || params.seed === undefined || !Number.isInteger(Number(params.seed))) {
    errors.seed = 'Random seed must be an integer for reproducibility.';
  }
  if (params.simulation_duration !== undefined && params.simulation_duration !== '') {
    const dur = Number(params.simulation_duration);
    if (
      Number.isNaN(dur) ||
      dur < VALIDATION_DEFAULTS.minSimulationDuration ||
      dur > VALIDATION_DEFAULTS.maxSimulationDuration
    ) {
      errors.simulation_duration = `Duration must be between ${VALIDATION_DEFAULTS.minSimulationDuration} and ${VALIDATION_DEFAULTS.maxSimulationDuration} seconds.`;
    }
  }
  if (params.num_evaluation_runs !== undefined && params.num_evaluation_runs !== '') {
    const runs = Number(params.num_evaluation_runs);
    if (
      !Number.isInteger(runs) ||
      runs < VALIDATION_DEFAULTS.minEvaluationRuns ||
      runs > VALIDATION_DEFAULTS.maxEvaluationRuns
    ) {
      errors.num_evaluation_runs = `Evaluation runs must be an integer between ${VALIDATION_DEFAULTS.minEvaluationRuns} and ${VALIDATION_DEFAULTS.maxEvaluationRuns}.`;
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * UC-03 EF-03.1:
 * Validates Tabular Q-Learning / RL training hyperparameters.
 */
export function validateRLParams(params = {}) {
  const errors = {};
  const episodes = Number(params.episodes);
  const lr = Number(params.learning_rate);
  const gamma = Number(params.discount_factor);
  const epsStart = params.epsilon_start !== undefined ? Number(params.epsilon_start) : 1.0;
  const epsMin = params.epsilon_min !== undefined ? Number(params.epsilon_min) : 0.05;
  const alpha = params.alpha_queue_weight !== undefined ? Number(params.alpha_queue_weight) : 0.5;
  const beta = params.beta_wait_weight !== undefined ? Number(params.beta_wait_weight) : 0.5;

  if (
    !Number.isInteger(episodes) ||
    episodes < VALIDATION_DEFAULTS.rlMinEpisodes ||
    episodes > VALIDATION_DEFAULTS.rlMaxEpisodes
  ) {
    errors.episodes = `Episodes must be an integer between ${VALIDATION_DEFAULTS.rlMinEpisodes} and ${VALIDATION_DEFAULTS.rlMaxEpisodes}.`;
  }
  if (Number.isNaN(lr) || lr <= 0 || lr > 1) {
    errors.learning_rate = 'Learning rate must be in the range (0, 1].';
  }
  if (Number.isNaN(gamma) || gamma < 0 || gamma > 1) {
    errors.discount_factor = 'Discount factor (gamma) must be in the range [0, 1].';
  }
  if (Number.isNaN(epsStart) || epsStart < 0 || epsStart > 1) {
    errors.epsilon_start = 'Initial epsilon must be in [0, 1].';
  }
  if (Number.isNaN(epsMin) || epsMin < 0 || epsMin > epsStart) {
    errors.epsilon_min = 'Minimum epsilon must be between 0 and initial epsilon.';
  }
  if (Number.isNaN(alpha) || alpha < 0) {
    errors.alpha_queue_weight = 'Queue reward weight (alpha) must be non-negative.';
  }
  if (Number.isNaN(beta) || beta < 0) {
    errors.beta_wait_weight = 'Waiting-time reward weight (beta) must be non-negative.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * VAL-04 / UC-04 EF-04.1:
 * Validates Genetic Algorithm optimization parameters.
 */
export function validateGAParams(params = {}) {
  const errors = {};
  const popSize = Number(params.population_size);
  const gens = Number(params.generations);
  const mutRate = Number(params.mutation_rate);
  const crossRate = params.crossover_rate !== undefined ? Number(params.crossover_rate) : 0.8;
  const alpha = params.alpha_wait_weight !== undefined ? Number(params.alpha_wait_weight) : 0.6;
  const beta = params.beta_queue_weight !== undefined ? Number(params.beta_queue_weight) : 0.4;

  if (
    !Number.isInteger(popSize) ||
    popSize < VALIDATION_DEFAULTS.gaMinPopulation ||
    popSize > VALIDATION_DEFAULTS.gaMaxPopulation
  ) {
    errors.population_size = `Population size must be an integer between ${VALIDATION_DEFAULTS.gaMinPopulation} and ${VALIDATION_DEFAULTS.gaMaxPopulation}.`;
  }
  if (
    !Number.isInteger(gens) ||
    gens < VALIDATION_DEFAULTS.gaMinGenerations ||
    gens > VALIDATION_DEFAULTS.gaMaxGenerations
  ) {
    errors.generations = `Generations must be an integer between ${VALIDATION_DEFAULTS.gaMinGenerations} and ${VALIDATION_DEFAULTS.gaMaxGenerations}.`;
  }
  if (Number.isNaN(mutRate) || mutRate < 0 || mutRate > 1) {
    errors.mutation_rate = 'Mutation rate must be between 0 and 1.';
  }
  if (Number.isNaN(crossRate) || crossRate < 0 || crossRate > 1) {
    errors.crossover_rate = 'Crossover rate must be between 0 and 1.';
  }
  if (Number.isNaN(alpha) || alpha < 0) {
    errors.alpha_wait_weight = 'Waiting-time fitness weight (alpha) must be non-negative.';
  }
  if (Number.isNaN(beta) || beta < 0) {
    errors.beta_queue_weight = 'Queue fitness weight (beta) must be non-negative.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * VAL-05 / UC-05 Step 2 & EF-05.1:
 * Verifies experiments are COMPLETED and share identical intersection and scenario.
 */
export function validateComparableExperiments(experiments = []) {
  if (!Array.isArray(experiments) || experiments.length < 2) {
    return {
      comparable: false,
      reason: 'Select at least two completed experiments to compare controller performance.',
    };
  }

  const incomplete = experiments.find(
    (exp) => String(exp?.status || '').toUpperCase() !== 'COMPLETED'
  );
  if (incomplete) {
    return {
      comparable: false,
      reason: 'Only COMPLETED experiments with recorded metrics can be compared.',
    };
  }

  const base = experiments[0];
  const mismatch = experiments.find(
    (exp) => exp.intersection_id !== base.intersection_id || exp.scenario !== base.scenario
  );
  if (mismatch) {
    return {
      comparable: false,
      reason:
        'Selected experiments use different intersections or traffic scenarios and cannot be directly ranked.',
    };
  }

  return { comparable: true, reason: '' };
}
