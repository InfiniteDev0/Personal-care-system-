-- Adds the auto win-back settings (one row, switched off). Only ADDS a table: no data is touched.
-- Run once:  powershell -ExecutionPolicy Bypass -File database\mysql\migrate.ps1 migrations\002-auto-winback.sql

-- -----------------------------------------------------------------------------
-- auto_winback: one row (id = 1). When enabled, each churn scoring run sends a
-- code to the customers who have JUST become high risk (high now, not high in
-- the run before), so a new leaver is caught the day it happens. sent_by stays
-- NULL on those codes, which is how the admin lists tell them apart.
-- -----------------------------------------------------------------------------
CREATE TABLE auto_winback (
  id           TINYINT UNSIGNED NOT NULL DEFAULT 1,
  enabled      BOOLEAN          NOT NULL DEFAULT FALSE,
  percent_off  TINYINT UNSIGNED NOT NULL DEFAULT 15,
  valid_days   TINYINT UNSIGNED NOT NULL DEFAULT 14,
  updated_by   BIGINT UNSIGNED  NULL,
  updated_at   DATETIME(3)      NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT fk_winback_admin FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT ck_winback_single CHECK (id = 1),
  CONSTRAINT ck_winback_percent CHECK (percent_off BETWEEN 5 AND 50),
  CONSTRAINT ck_winback_days CHECK (valid_days BETWEEN 1 AND 60)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='Automatic retention codes for newly high-risk customers';
INSERT INTO auto_winback (id) VALUES (1);
