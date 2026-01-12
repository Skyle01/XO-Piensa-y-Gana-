
CREATE DATABASE IF NOT EXISTS xo_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE xo_db;

CREATE TABLE IF NOT EXISTS questions (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  category VARCHAR(120) NOT NULL,
  category_norm VARCHAR(120) NOT NULL,
  text TEXT NOT NULL,
  qtype ENUM('single','multiple') NOT NULL,
  answer TEXT NULL,
  opt_a TEXT NULL,
  opt_b TEXT NULL,
  opt_c TEXT NULL,
  opt_d TEXT NULL,
  correct ENUM('a','b','c','d') NULL,
  opts_in_image TINYINT(1) NOT NULL DEFAULT 0,
  img_blob MEDIUMBLOB NULL,
  img_mime VARCHAR(128) NULL,
  created_by VARCHAR(100) NOT NULL,
  owner_role ENUM('student','teacher','admin') NOT NULL,
  status ENUM('submitted','approved','rejected') NOT NULL DEFAULT 'submitted',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_category_norm (category_norm),
  INDEX idx_status (status),
  INDEX idx_created_by (created_by)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
