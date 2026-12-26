-- ============================================================================
-- Intelligent Traffic Signal Optimization System (ITSOS)
-- MySQL 8.x Normalized Relational Schema (11 Core Tables)
-- Reference: docs/phase7/stage_7_2_backend_architecture_design.md (Sections 6-8)
-- Engine: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_unicode_ci
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- 1. users (SRS Table 14, FR-01, FR-16, NFR-04)
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('registered_user', 'researcher', 'admin') NOT NULL DEFAULT 'registered_user',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role_active (role, is_active),
  CONSTRAINT chk_users_name_len CHECK (CHAR_LENGTH(TRIM(name)) >= 2)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. videos (SRS Table 14, FR-03..06, VPR-01..07)
CREATE TABLE IF NOT EXISTS videos (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(32) NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  file_path VARCHAR(512) NOT NULL,
  mime_type VARCHAR(64) NOT NULL DEFAULT 'video/mp4',
  size_bytes BIGINT UNSIGNED NOT NULL,
  duration_seconds DECIMAL(10, 2) NULL DEFAULT NULL,
  fps DECIMAL(6, 2) NULL DEFAULT NULL,
  resolution VARCHAR(32) NULL DEFAULT NULL,
  status ENUM('READY', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'READY',
  is_sample TINYINT(1) NOT NULL DEFAULT 0,
  error_message TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_videos_code (code),
  KEY idx_videos_user_created (user_id, created_at DESC),
  KEY idx_videos_status_sample (status, is_sample, created_at DESC),
  CONSTRAINT fk_videos_user FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_videos_size_pos CHECK (size_bytes > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. video_analyses (SRS Table 14, FR-05, FR-06, VPR-05, VPR-06)
CREATE TABLE IF NOT EXISTS video_analyses (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  video_id BIGINT UNSIGNED NOT NULL,
  detector_version VARCHAR(120) NOT NULL DEFAULT 'yolo11n.pt',
  confidence_threshold DECIMAL(4, 3) NOT NULL DEFAULT 0.250,
  img_size INT UNSIGNED NOT NULL DEFAULT 640,
  frame_skip INT UNSIGNED NOT NULL DEFAULT 1,
  frames_processed INT UNSIGNED NOT NULL DEFAULT 0,
  avg_vehicles_per_frame DECIMAL(8, 3) NOT NULL DEFAULT 0.000,
  min_vehicles_per_frame INT UNSIGNED NOT NULL DEFAULT 0,
  max_vehicles_per_frame INT UNSIGNED NOT NULL DEFAULT 0,
  total_frame_detections INT UNSIGNED NOT NULL DEFAULT 0,
  unique_tracked_vehicles INT UNSIGNED NULL DEFAULT NULL,
  vehicle_counts_json JSON NOT NULL,
  traffic_level ENUM('LOW', 'MEDIUM', 'HIGH') NOT NULL,
  density_score DECIMAL(8, 3) NOT NULL DEFAULT 0.000,
  annotated_video_path VARCHAR(512) NULL DEFAULT NULL,
  summary_json_path VARCHAR(512) NOT NULL,
  wall_time_s DECIMAL(10, 3) NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_video_analyses_video_created (video_id, created_at DESC),
  CONSTRAINT fk_video_analyses_video FOREIGN KEY (video_id) REFERENCES videos (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT chk_video_analyses_conf CHECK (confidence_threshold > 0 AND confidence_threshold <= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. intersections (SRS Table 14, FR-07, ISR-01..04)
CREATE TABLE IF NOT EXISTS intersections (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(32) NOT NULL,
  name VARCHAR(150) NOT NULL,
  description TEXT NULL,
  network_config_path VARCHAR(512) NOT NULL,
  net_file VARCHAR(255) NOT NULL,
  tls_id VARCHAR(64) NOT NULL DEFAULT 'C',
  approaches_count TINYINT UNSIGNED NOT NULL DEFAULT 4,
  controller_type ENUM('fixed_time', 'ga', 'rl') NULL DEFAULT 'fixed_time',
  status ENUM('Active', 'Congested', 'Inactive') NOT NULL DEFAULT 'Active',
  density ENUM('Low', 'Moderate', 'High') NOT NULL DEFAULT 'Moderate',
  speed_limit VARCHAR(64) NULL DEFAULT '13.89 m/s (50 km/h)',
  is_project_sumo TINYINT(1) NOT NULL DEFAULT 0,
  phase_config_json JSON NOT NULL,
  approaches_config_json JSON NOT NULL,
  created_by BIGINT UNSIGNED NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_intersections_code (code),
  KEY idx_intersections_status_density (status, density),
  KEY idx_intersections_created_by (created_by),
  CONSTRAINT fk_intersections_created_by FOREIGN KEY (created_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_intersections_name_len CHECK (CHAR_LENGTH(TRIM(name)) >= 3),
  CONSTRAINT chk_intersections_approaches CHECK (approaches_count = 4)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. experiments (SRS Table 14, FR-08..15, NFR-05, NFR-06)
CREATE TABLE IF NOT EXISTS experiments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(32) NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  intersection_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(180) NOT NULL,
  description TEXT NULL,
  controller_type ENUM('fixed_time', 'rl', 'ga') NOT NULL,
  scenario ENUM('low', 'medium', 'high', 'balanced', 'rush_hour') NOT NULL,
  sumo_cfg VARCHAR(512) NOT NULL,
  seed INT NOT NULL DEFAULT 42,
  seeds_json JSON NULL,
  simulation_duration INT UNSIGNED NOT NULL DEFAULT 3600,
  controller_params_json JSON NOT NULL,
  controller_artifact VARCHAR(512) NULL DEFAULT NULL,
  status ENUM('PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  error_message TEXT NULL,
  started_at TIMESTAMP NULL DEFAULT NULL,
  completed_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_experiments_code (code),
  KEY idx_experiments_status_created (status, created_at DESC),
  KEY idx_experiments_user_created (user_id, created_at DESC),
  KEY idx_experiments_compare (intersection_id, scenario, status, controller_type),
  KEY idx_experiments_ctrl_scen (controller_type, scenario, status),
  CONSTRAINT fk_experiments_user FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_experiments_intersection FOREIGN KEY (intersection_id) REFERENCES intersections (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_experiments_duration CHECK (simulation_duration BETWEEN 60 AND 86400)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. rl_models (SRS Table 14, FR-09, C-04)
CREATE TABLE IF NOT EXISTS rl_models (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(32) NOT NULL,
  experiment_id BIGINT UNSIGNED NULL DEFAULT NULL,
  policy_name VARCHAR(180) NOT NULL,
  algorithm ENUM('tabular_q_learning') NOT NULL DEFAULT 'tabular_q_learning',
  scenario ENUM('low', 'medium', 'high', 'balanced', 'rush_hour') NOT NULL,
  model_path VARCHAR(512) NOT NULL,
  history_json_path VARCHAR(512) NULL DEFAULT NULL,
  episodes INT UNSIGNED NOT NULL,
  best_episode INT UNSIGNED NULL DEFAULT NULL,
  best_reward DECIMAL(14, 4) NULL DEFAULT NULL,
  num_states INT UNSIGNED NULL DEFAULT NULL,
  training_parameters_json JSON NOT NULL,
  training_history_json JSON NULL,
  is_pretrained_artifact TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('TRAINING', 'READY', 'ARCHIVED', 'FAILED') NOT NULL DEFAULT 'READY',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_rl_models_code (code),
  KEY idx_rl_models_experiment (experiment_id),
  KEY idx_rl_models_scen_status (scenario, status, created_at DESC),
  CONSTRAINT fk_rl_models_experiment FOREIGN KEY (experiment_id) REFERENCES experiments (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_rl_models_episodes CHECK (episodes >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. ga_runs (SRS Table 14, FR-10, ISR-04, C-05)
CREATE TABLE IF NOT EXISTS ga_runs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(32) NOT NULL,
  experiment_id BIGINT UNSIGNED NULL DEFAULT NULL,
  scenario ENUM('low', 'medium', 'high', 'balanced', 'rush_hour') NOT NULL,
  population_size INT UNSIGNED NOT NULL,
  generations INT UNSIGNED NOT NULL,
  mutation_rate DECIMAL(5, 4) NOT NULL,
  crossover_rate DECIMAL(5, 4) NOT NULL DEFAULT 0.8000,
  elitism_count INT UNSIGNED NOT NULL DEFAULT 2,
  tournament_k INT UNSIGNED NOT NULL DEFAULT 3,
  best_g_ns INT UNSIGNED NULL DEFAULT NULL,
  best_g_ew INT UNSIGNED NULL DEFAULT NULL,
  best_fitness DECIMAL(14, 6) NULL DEFAULT NULL,
  best_plan_json JSON NULL,
  plan_path VARCHAR(512) NULL DEFAULT NULL,
  history_json_path VARCHAR(512) NULL DEFAULT NULL,
  fitness_history_json JSON NULL,
  is_pretrained_artifact TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('RUNNING', 'COMPLETED', 'FAILED') NOT NULL DEFAULT 'COMPLETED',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_ga_runs_code (code),
  KEY idx_ga_runs_experiment (experiment_id),
  KEY idx_ga_runs_scen_status (scenario, status, created_at DESC),
  CONSTRAINT fk_ga_runs_experiment FOREIGN KEY (experiment_id) REFERENCES experiments (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_ga_runs_pop CHECK (population_size BETWEEN 4 AND 500),
  CONSTRAINT chk_ga_runs_gen CHECK (generations BETWEEN 1 AND 1000),
  CONSTRAINT chk_ga_runs_mut CHECK (mutation_rate >= 0 AND mutation_rate <= 1),
  CONSTRAINT chk_ga_runs_cross CHECK (crossover_rate >= 0 AND crossover_rate <= 1),
  CONSTRAINT chk_ga_runs_g_ns CHECK (best_g_ns IS NULL OR best_g_ns BETWEEN 10 AND 60),
  CONSTRAINT chk_ga_runs_g_ew CHECK (best_g_ew IS NULL OR best_g_ew BETWEEN 10 AND 60)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. simulation_metrics (SRS Table 14, Table 17, FR-11, FR-12)
CREATE TABLE IF NOT EXISTS simulation_metrics (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  experiment_id BIGINT UNSIGNED NOT NULL,
  seed INT NOT NULL,
  avg_waiting_time DECIMAL(10, 4) NOT NULL,
  avg_queue_length DECIMAL(10, 4) NOT NULL,
  total_delay DECIMAL(14, 4) NOT NULL,
  throughput INT UNSIGNED NOT NULL,
  max_waiting_time DECIMAL(10, 4) NOT NULL,
  completion_rate DECIMAL(6, 5) NOT NULL,
  avg_travel_time DECIMAL(10, 4) NULL DEFAULT NULL,
  avg_speed DECIMAL(8, 4) NULL DEFAULT NULL,
  vehicles_departed INT UNSIGNED NULL DEFAULT NULL,
  vehicles_completed INT UNSIGNED NULL DEFAULT NULL,
  vehicles_pending INT UNSIGNED NULL DEFAULT NULL,
  rejected_switches INT UNSIGNED NOT NULL DEFAULT 0,
  wall_time_s DECIMAL(10, 3) NULL DEFAULT NULL,
  raw_json JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sim_metrics_exp_seed (experiment_id, seed),
  CONSTRAINT fk_sim_metrics_experiment FOREIGN KEY (experiment_id) REFERENCES experiments (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. reports (FR-14, WP-06, AT-09)
CREATE TABLE IF NOT EXISTS reports (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(32) NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  experiment_id BIGINT UNSIGNED NULL DEFAULT NULL,
  video_id BIGINT UNSIGNED NULL DEFAULT NULL,
  name VARCHAR(180) NOT NULL,
  report_type ENUM('simulation', 'video_analysis', 'ga_optimization', 'rl_training', 'controller_comparison') NOT NULL,
  format ENUM('PDF', 'CSV') NOT NULL,
  status ENUM('Generating', 'Completed', 'Failed') NOT NULL DEFAULT 'Generating',
  file_path VARCHAR(512) NULL DEFAULT NULL,
  file_size_bytes BIGINT UNSIGNED NULL DEFAULT NULL,
  summary_payload_json JSON NULL,
  error_message TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_reports_code (code),
  KEY idx_reports_user_created (user_id, created_at DESC),
  KEY idx_reports_type_format_status (report_type, format, status),
  KEY idx_reports_experiment (experiment_id),
  KEY idx_reports_video (video_id),
  CONSTRAINT fk_reports_user FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_reports_experiment FOREIGN KEY (experiment_id) REFERENCES experiments (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_reports_video FOREIGN KEY (video_id) REFERENCES videos (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_reports_name_len CHECK (CHAR_LENGTH(TRIM(name)) >= 3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. background_jobs (NFR-09)
CREATE TABLE IF NOT EXISTS background_jobs (
  id CHAR(36) NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  job_type ENUM('video_analysis', 'simulation', 'rl_training', 'ga_optimization', 'benchmark') NOT NULL,
  experiment_id BIGINT UNSIGNED NULL DEFAULT NULL,
  video_id BIGINT UNSIGNED NULL DEFAULT NULL,
  status ENUM('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'QUEUED',
  progress_pct TINYINT UNSIGNED NOT NULL DEFAULT 0,
  pid INT UNSIGNED NULL DEFAULT NULL,
  output_dir VARCHAR(512) NOT NULL,
  command_summary VARCHAR(512) NOT NULL,
  result_json_path VARCHAR(512) NULL DEFAULT NULL,
  exit_code INT NULL DEFAULT NULL,
  error_message TEXT NULL,
  started_at TIMESTAMP NULL DEFAULT NULL,
  completed_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_jobs_status_created (status, created_at ASC),
  KEY idx_jobs_exp_status (experiment_id, status),
  KEY idx_jobs_video_status (video_id, status),
  KEY idx_jobs_user (user_id),
  CONSTRAINT fk_jobs_user FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_jobs_experiment FOREIGN KEY (experiment_id) REFERENCES experiments (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_jobs_video FOREIGN KEY (video_id) REFERENCES videos (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_jobs_progress CHECK (progress_pct BETWEEN 0 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. experiment_logs (Experiments.jsx, Simulation.jsx, RLTraining.jsx)
CREATE TABLE IF NOT EXISTS experiment_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  experiment_id BIGINT UNSIGNED NOT NULL,
  level ENUM('INFO', 'WARN', 'ERROR', 'DONE', 'TRAIN') NOT NULL DEFAULT 'INFO',
  message TEXT NOT NULL,
  logged_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_exp_logs_exp_logged (experiment_id, logged_at ASC),
  CONSTRAINT fk_exp_logs_experiment FOREIGN KEY (experiment_id) REFERENCES experiments (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
