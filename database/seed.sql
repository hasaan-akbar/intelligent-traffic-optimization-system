-- ============================================================================
-- Intelligent Traffic Signal Optimization System (ITSOS)
-- Idempotent Reference Seed Data (No Hardcoded Passwords or Fabricated Metrics)
--
-- SECURITY NOTE:
-- User accounts (admin & researcher) are NOT hardcoded here. Use
-- `npm run db:seed` (backend/scripts/runSeed.js) with environment-provided
-- SEED_ADMIN_PASSWORD / SEED_USER_PASSWORD so passwords are hashed via bcryptjs.
-- ============================================================================

SET NAMES utf8mb4;

-- 1. Canonical Project SUMO Four-Way Intersection (INT-001)
-- Verified network: simulation/networks/four_way_intersection/intersection.net.xml
-- Verified SUMO config: simulation/configs/medium_traffic.sumocfg
-- (Note: simulation/networks/four_way_intersection/intersection.sumocfg is 0 bytes)
INSERT INTO intersections (
  code,
  name,
  description,
  network_config_path,
  net_file,
  tls_id,
  approaches_count,
  controller_type,
  status,
  density,
  speed_limit,
  is_project_sumo,
  phase_config_json,
  approaches_config_json
)
VALUES (
  'INT-001',
  'Four-Way SUMO Network',
  'Verified four-way signalized intersection modeled in SUMO (TLS ID C, 2 green phases NS_GREEN/EW_GREEN, 3s yellow clearance, MIN_GREEN=10s, MAX_GREEN=60s).',
  'simulation/configs/medium_traffic.sumocfg',
  'intersection.net.xml',
  'C',
  4,
  'fixed_time',
  'Active',
  'Moderate',
  '13.89 m/s (50 km/h)',
  1,
  JSON_OBJECT(
    'sumo_green_phases', 2,
    'min_green_duration', 10,
    'max_green_duration', 60,
    'yellow_interval', 3,
    'clearance_interval', 0,
    'phases', JSON_ARRAY(
      JSON_OBJECT('id', 'P0', 'name', 'NS_GREEN', 'movements', 'North/South Through & Turns', 'greenSeconds', 42, 'yellowSeconds', 3, 'clearanceSeconds', 0),
      JSON_OBJECT('id', 'P2', 'name', 'EW_GREEN', 'movements', 'East/West Through & Turns', 'greenSeconds', 42, 'yellowSeconds', 3, 'clearanceSeconds', 0)
    )
  ),
  JSON_ARRAY(
    JSON_OBJECT('direction', 'North', 'edgeId', 'N_C', 'lanes', 2, 'allocation', 'Incoming 2-lane approach', 'lengthMeters', 250),
    JSON_OBJECT('direction', 'East', 'edgeId', 'E_C', 'lanes', 2, 'allocation', 'Incoming 2-lane approach', 'lengthMeters', 250),
    JSON_OBJECT('direction', 'South', 'edgeId', 'S_C', 'lanes', 2, 'allocation', 'Incoming 2-lane approach', 'lengthMeters', 250),
    JSON_OBJECT('direction', 'West', 'edgeId', 'W_C', 'lanes', 2, 'allocation', 'Incoming 2-lane approach', 'lengthMeters', 250)
  )
)
ON DUPLICATE KEY UPDATE
  updated_at = CURRENT_TIMESTAMP;

-- 2. Read-Only Metadata for Verified Phase 5 GA Timing Plans
-- Verified files in ml-engine/artifacts/ga_best_plans/
INSERT INTO ga_runs (
  code,
  experiment_id,
  scenario,
  population_size,
  generations,
  mutation_rate,
  crossover_rate,
  elitism_count,
  tournament_k,
  best_g_ns,
  best_g_ew,
  best_fitness,
  best_plan_json,
  plan_path,
  is_pretrained_artifact,
  status
)
VALUES
  (
    'GA-PHASE5-BAL',
    NULL,
    'balanced',
    8,
    6,
    0.1500,
    0.8000,
    2,
    3,
    28,
    31,
    -42.673222,
    JSON_OBJECT('scenario', 'balanced', 'g_ns', 28, 'g_ew', 31, 'fitness', -42.67322222222222, 'seeds', JSON_ARRAY(1, 2), 'end_time', 900.0, 'seed', 42),
    'ml-engine/artifacts/ga_best_plans/ga_balanced_val.json',
    1,
    'COMPLETED'
  ),
  (
    'GA-PHASE5-RUSH',
    NULL,
    'rush_hour',
    8,
    6,
    0.1500,
    0.8000,
    2,
    3,
    24,
    10,
    -21.022175,
    JSON_OBJECT('scenario', 'rush_hour', 'g_ns', 24, 'g_ew', 10, 'fitness', -21.02217523384911, 'seeds', JSON_ARRAY(1, 2), 'end_time', 900.0, 'seed', 42),
    'ml-engine/artifacts/ga_best_plans/ga_rush_hour_val.json',
    1,
    'COMPLETED'
  ),
  (
    'GA-PHASE5-HIGH',
    NULL,
    'high',
    12,
    10,
    0.1500,
    0.8000,
    2,
    3,
    10,
    10,
    -5.999444,
    JSON_OBJECT('scenario', 'high', 'g_ns', 10, 'g_ew', 10, 'fitness', -5.999444444444444, 'seeds', JSON_ARRAY(1, 2, 3), 'end_time', 1200.0),
    'ml-engine/artifacts/ga_best_plans/ga_high.json',
    1,
    'COMPLETED'
  )
ON DUPLICATE KEY UPDATE
  status = VALUES(status);

-- 3. Read-Only Metadata for Verified Phase 5 RL Policies
-- Verified files in ml-engine/artifacts/rl_policies/
INSERT INTO rl_models (
  code,
  experiment_id,
  policy_name,
  algorithm,
  scenario,
  model_path,
  episodes,
  best_episode,
  best_reward,
  num_states,
  training_parameters_json,
  is_pretrained_artifact,
  status
)
VALUES
  (
    'POL-PHASE5-BAL',
    NULL,
    'rl_balanced.json',
    'tabular_q_learning',
    'balanced',
    'ml-engine/artifacts/rl_policies/rl_balanced.json',
    6,
    5,
    -7142.2683,
    69,
    JSON_OBJECT('alpha', 0.1, 'gamma', 0.95, 'epsilon', 1.0, 'epsilon_decay', 0.95, 'min_epsilon', 0.05, 'decision_interval_s', 5, 'training_seeds', JSON_ARRAY(1, 2, 3), 'end_time', 600.0, 'seed', 42),
    1,
    'READY'
  ),
  (
    'POL-PHASE5-RUSH',
    NULL,
    'rl_rush_hour.json',
    'tabular_q_learning',
    'rush_hour',
    'ml-engine/artifacts/rl_policies/rl_rush_hour.json',
    6,
    4,
    -4341.2248,
    47,
    JSON_OBJECT('alpha', 0.1, 'gamma', 0.95, 'epsilon', 1.0, 'epsilon_decay', 0.95, 'min_epsilon', 0.05, 'decision_interval_s', 5, 'training_seeds', JSON_ARRAY(1, 2, 3), 'end_time', 600.0, 'seed', 42),
    1,
    'READY'
  )
ON DUPLICATE KEY UPDATE
  status = VALUES(status);
