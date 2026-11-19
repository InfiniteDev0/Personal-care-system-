-- =============================================================================
--  Dewlane: MySQL sample data
-- =============================================================================
--  A small hand-made starter set: 1 admin, 2 customers, their devices and a few
--  wishlist and bag rows. No sample orders: orders come from real checkouts and,
--  in Phase 5, from the practice-data generator.
--
--  Run AFTER schema.sql (reset.ps1 runs both).
--
--  Passwords are stored as BCrypt hashes only. The plain demo passwords are in
--  database/README.md for the examiner, not here.
--
--  product_id values are the fixed MongoDB _ids from database/mongodb/seed.js
--  (6760d1000000000000000 + 3-digit code), and each sku is one of that
--  product's size variants (DW-<DEPT>-<code>-<size>).
-- =============================================================================

SET NAMES utf8mb4;

-- -----------------------------------------------------------------------------
-- Users
-- -----------------------------------------------------------------------------
INSERT INTO users (id, name, email, password_hash, role, phone, country, city, gender, date_of_birth,
                   skin_type, hair_type, concerns, preferred_categories, created_at, last_login_at) VALUES
  (1, 'Dewlane Admin', 'admin@dewlane.local',
      '$2a$10$HcUSQDHE.7rS/izQxRAP0evxVG36lAUYIvuBBbkFOO8L05RZeiX9.', 'ADMIN',
      NULL, 'Kenya', 'Nairobi', NULL, NULL,
      NULL, NULL, NULL, NULL, '2025-01-06 09:00:00', '2026-11-18 08:30:00'),
  (2, 'Wanjiru Kamau', 'wanjiru@dewlane.local',
      '$2a$10$wXXWSsIjjqDWcehR6d0wtebyo7yPpCfouZ05kpK25Eu1u8wfJPrGm', 'CUSTOMER',
      '+254700000101', 'Kenya', 'Nairobi', 'FEMALE', '1998-05-21',
      'COMBINATION', 'CURLY', JSON_ARRAY('blemishes', 'hydration'), JSON_ARRAY('skincare', 'haircare'),
      '2025-04-10 18:20:00', '2026-11-17 20:15:00'),
  (3, 'Aisha Omar', 'aisha@dewlane.local',
      '$2a$10$yiPczmlGb2g8TODkIBlxR.Nx17YAbmtNjOsiHtCkvznTJQolM.bQW', 'CUSTOMER',
      '+254700000102', 'Kenya', 'Mombasa', 'FEMALE', '1994-11-03',
      'DRY', 'COILY', JSON_ARRAY('dryness', 'dark-spots'), JSON_ARRAY('body-bath', 'fragrance'),
      '2026-01-22 11:40:00', '2026-09-28 21:05:00');

-- -----------------------------------------------------------------------------
-- Devices (Wanjiru uses a phone and a laptop; Aisha only a phone)
-- -----------------------------------------------------------------------------
INSERT INTO user_devices (user_id, device_id, device_type, os, browser, first_seen, last_seen) VALUES
  (2, 'dev-wanjiru-android', 'MOBILE',  'Android', 'Chrome', '2025-04-10 18:20:00', '2026-11-17 20:15:00'),
  (2, 'dev-wanjiru-laptop',  'DESKTOP', 'Windows', 'Edge',   '2025-08-02 10:15:00', '2026-11-03 10:12:00'),
  (3, 'dev-aisha-iphone',    'MOBILE',  'iOS',     'Safari', '2026-01-22 11:40:00', '2026-09-28 21:05:00');

-- -----------------------------------------------------------------------------
-- Wishlist and bag
-- -----------------------------------------------------------------------------
INSERT INTO wishlist_items (user_id, product_id) VALUES
  (2, '6760d1000000000000000105'),  -- Vitamin C Glow Serum
  (2, '6760d1000000000000000204'),  -- Rosemary Root Scalp Oil
  (3, '6760d1000000000000000401');  -- Sandalwood Dusk Eau de Parfum

INSERT INTO cart_items (user_id, product_id, sku, quantity) VALUES
  (3, '6760d1000000000000000302', 'DW-BDY-302-400ML', 1);  -- Cocoa Butter Body Lotion, 400 ml
