-- Chồi Xanh schema — MariaDB 10.11+
SET NAMES utf8mb4;
SET CHARACTER SET utf8mb4;

CREATE DATABASE IF NOT EXISTS choixanh
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'choixanh'@'%' IDENTIFIED BY 'change-me-strong-password';
CREATE USER IF NOT EXISTS 'choixanh'@'localhost' IDENTIFIED BY 'change-me-strong-password';
CREATE USER IF NOT EXISTS 'choixanh'@'127.0.0.1' IDENTIFIED BY 'change-me-strong-password';
GRANT ALL PRIVILEGES ON choixanh.* TO 'choixanh'@'%';
GRANT ALL PRIVILEGES ON choixanh.* TO 'choixanh'@'localhost';
GRANT ALL PRIVILEGES ON choixanh.* TO 'choixanh'@'127.0.0.1';
FLUSH PRIVILEGES;

USE choixanh;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  google_id VARCHAR(64) NULL UNIQUE,
  email VARCHAR(255) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  avatar_url VARCHAR(500) NULL,
  avatar_emoji VARCHAR(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '🐢',
  role ENUM('student', 'worker') NOT NULL DEFAULT 'student',
  points INT NOT NULL DEFAULT 0,
  onboarded TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tasks (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  title VARCHAR(255) NOT NULL,
  emoji VARCHAR(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '📌',
  task_date DATE NOT NULL,
  start_time TIME NULL,
  end_time TIME NULL,
  done TINYINT(1) NOT NULL DEFAULT 0,
  done_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tasks_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_tasks_user_date (user_id, task_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS events (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  title VARCHAR(255) NOT NULL,
  event_date DATE NOT NULL,
  start_time TIME NULL,
  end_time TIME NULL,
  all_day TINYINT(1) NOT NULL DEFAULT 0,
  color VARCHAR(80) NOT NULL DEFAULT 'oklch(0.72 0.1 175)',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_events_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_events_user_date (user_id, event_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  text VARCHAR(500) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notes_user (user_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pomodoro_sessions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  kind ENUM('focus', 'short_break', 'long_break') NOT NULL,
  duration_seconds INT NOT NULL,
  completed TINYINT(1) NOT NULL DEFAULT 0,
  started_at DATETIME NOT NULL,
  ended_at DATETIME NULL,
  CONSTRAINT fk_pomo_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_pomo_user_started (user_id, started_at)
) ENGINE=InnoDB;
