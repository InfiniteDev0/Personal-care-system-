-- MySQL dump 10.13  Distrib 9.3.0, for Win64 (x86_64)
--
-- Host: localhost    Database: dewlane
-- ------------------------------------------------------
-- Server version	9.3.0

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `cart_items`
--

DROP TABLE IF EXISTS `cart_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cart_items` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `product_id` char(24) NOT NULL COMMENT 'MongoDB products._id',
  `sku` varchar(40) NOT NULL COMMENT 'MongoDB products.variants.sku (the size, e.g. 50 ml)',
  `quantity` int unsigned NOT NULL DEFAULT '1',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_cart_user_sku` (`user_id`,`sku`),
  KEY `ix_cart_product` (`product_id`),
  CONSTRAINT `fk_cart_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ck_cart_qty` CHECK ((`quantity` between 1 and 20))
) ENGINE=InnoDB AUTO_INCREMENT=142 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Shopping bag contents';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `churn_predictions`
--

DROP TABLE IF EXISTS `churn_predictions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `churn_predictions` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `probability` decimal(5,4) NOT NULL COMMENT '0.0000 to 1.0000',
  `risk_level` enum('HIGH','MEDIUM','LOW') NOT NULL,
  `top_factors` json DEFAULT NULL COMMENT 'Readable reasons, e.g. ["No order in 75 days"]',
  `model_version` varchar(40) NOT NULL,
  `predicted_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `ix_churn_user_time` (`user_id`,`predicted_at`),
  KEY `ix_churn_risk_time` (`risk_level`,`predicted_at`),
  KEY `ix_churn_time` (`predicted_at`),
  CONSTRAINT `fk_churn_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ck_churn_prob` CHECK ((`probability` between 0 and 1))
) ENGINE=InnoDB AUTO_INCREMENT=1360 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Churn model results per customer';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `contact_messages`
--

DROP TABLE IF EXISTS `contact_messages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `contact_messages` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned DEFAULT NULL COMMENT 'Set when the sender was logged in',
  `name` varchar(120) NOT NULL,
  `email` varchar(255) NOT NULL,
  `topic` enum('ORDER','RETURNS','PRODUCT','ACCOUNT','OTHER') NOT NULL DEFAULT 'OTHER',
  `order_number` varchar(32) DEFAULT NULL,
  `message` varchar(2000) NOT NULL,
  `status` enum('NEW','READ') NOT NULL DEFAULT 'NEW',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `read_at` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `ix_contact_status_time` (`status`,`created_at`),
  KEY `fk_contact_user` (`user_id`),
  CONSTRAINT `fk_contact_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Contact form messages for the admin';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `model_metrics`
--

DROP TABLE IF EXISTS `model_metrics`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `model_metrics` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `model_name` varchar(40) NOT NULL COMMENT 'churn | recommender | live',
  `model_version` varchar(40) NOT NULL,
  `metric` varchar(40) NOT NULL COMMENT 'accuracy, precision, recall, roc_auc, precision_at_k, rmse',
  `value` decimal(10,6) NOT NULL,
  `recorded_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `ix_metrics_model_version_metric` (`model_name`,`model_version`,`metric`,`recorded_at`),
  KEY `ix_metrics_model_time` (`model_name`,`recorded_at`)
) ENGINE=InnoDB AUTO_INCREMENT=19 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='AI model evaluation scores';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `newsletter_subscribers`
--

DROP TABLE IF EXISTS `newsletter_subscribers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `newsletter_subscribers` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `email` varchar(255) NOT NULL,
  `user_id` bigint unsigned DEFAULT NULL,
  `subscribed_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_newsletter_email` (`email`),
  KEY `fk_newsletter_user` (`user_id`),
  CONSTRAINT `fk_newsletter_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Newsletter sign-ups';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `order_items`
--

DROP TABLE IF EXISTS `order_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `order_items` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `order_id` bigint unsigned NOT NULL,
  `product_id` char(24) NOT NULL COMMENT 'MongoDB products._id',
  `sku` varchar(40) NOT NULL COMMENT 'MongoDB products.variants.sku',
  `product_name` varchar(200) NOT NULL,
  `category` varchar(40) NOT NULL COMMENT 'skincare | haircare | body-bath | fragrance | mens-grooming',
  `sub_category` varchar(40) DEFAULT NULL COMMENT 'e.g. serums, shampoo',
  `variant_label` varchar(40) DEFAULT NULL COMMENT 'e.g. 50 ml',
  `unit_price` decimal(10,2) NOT NULL,
  `quantity` int unsigned NOT NULL,
  `line_total` decimal(10,2) GENERATED ALWAYS AS ((`unit_price` * `quantity`)) STORED,
  PRIMARY KEY (`id`),
  KEY `ix_items_order` (`order_id`),
  KEY `ix_items_product` (`product_id`),
  KEY `ix_items_category` (`category`),
  CONSTRAINT `fk_items_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ck_items_price` CHECK ((`unit_price` >= 0)),
  CONSTRAINT `ck_items_qty` CHECK ((`quantity` >= 1))
) ENGINE=InnoDB AUTO_INCREMENT=5509 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Lines on each receipt (price snapshot)';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `orders`
--

DROP TABLE IF EXISTS `orders`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `orders` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `order_number` varchar(20) NOT NULL COMMENT 'Shown to the customer, e.g. DW-2026-000001',
  `user_id` bigint unsigned NOT NULL,
  `status` enum('PENDING','PAID','PROCESSING','SHIPPED','DELIVERED','CANCELLED','REFUNDED') NOT NULL DEFAULT 'PENDING',
  `subtotal` decimal(10,2) NOT NULL,
  `discount_amount` decimal(10,2) NOT NULL DEFAULT '0.00',
  `shipping_fee` decimal(10,2) NOT NULL DEFAULT '0.00',
  `total` decimal(10,2) NOT NULL,
  `currency` char(3) NOT NULL DEFAULT 'KES',
  `retention_offer_id` bigint unsigned DEFAULT NULL COMMENT 'Discount code used, if any',
  `shipping_name` varchar(120) DEFAULT NULL,
  `shipping_phone` varchar(30) DEFAULT NULL,
  `shipping_address` varchar(255) DEFAULT NULL,
  `shipping_city` varchar(80) DEFAULT NULL,
  `shipping_country` varchar(60) NOT NULL DEFAULT 'Kenya',
  `device_type` enum('DESKTOP','MOBILE','TABLET') DEFAULT NULL COMMENT 'Device used to check out',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_orders_number` (`order_number`),
  KEY `ix_orders_user_time` (`user_id`,`created_at`),
  KEY `ix_orders_status` (`status`),
  KEY `ix_orders_created` (`created_at`),
  KEY `fk_orders_offer` (`retention_offer_id`),
  CONSTRAINT `fk_orders_offer` FOREIGN KEY (`retention_offer_id`) REFERENCES `retention_offers` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_orders_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `ck_orders_money` CHECK (((`subtotal` >= 0) and (`discount_amount` >= 0) and (`shipping_fee` >= 0) and (`total` >= 0)))
) ENGINE=InnoDB AUTO_INCREMENT=3584 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Checkouts (the receipts)';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `payments`
--

DROP TABLE IF EXISTS `payments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payments` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `order_id` bigint unsigned NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `currency` char(3) NOT NULL DEFAULT 'KES',
  `method` enum('MPESA','CARD','CASH_ON_DELIVERY') NOT NULL,
  `status` enum('PENDING','SUCCEEDED','FAILED','REFUNDED') NOT NULL DEFAULT 'PENDING',
  `reference` varchar(64) NOT NULL COMMENT 'Simulated transaction id',
  `card_last4` char(4) DEFAULT NULL,
  `mpesa_phone` varchar(20) DEFAULT NULL COMMENT 'Masked, e.g. 2547****1234',
  `paid_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_payments_reference` (`reference`),
  KEY `ix_payments_order` (`order_id`),
  KEY `ix_payments_status` (`status`),
  CONSTRAINT `fk_payments_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ck_payments_amount` CHECK ((`amount` >= 0))
) ENGINE=InnoDB AUTO_INCREMENT=3584 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Simulated payment transactions';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `retention_offers`
--

DROP TABLE IF EXISTS `retention_offers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `retention_offers` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL COMMENT 'Customer who receives the offer',
  `churn_prediction_id` bigint unsigned DEFAULT NULL COMMENT 'The prediction that triggered it',
  `sent_by` bigint unsigned DEFAULT NULL COMMENT 'Admin who sent it',
  `code` varchar(32) NOT NULL COMMENT 'e.g. CARE-7KQ2M9XA',
  `percent_off` tinyint unsigned NOT NULL,
  `status` enum('SENT','REDEEMED','EXPIRED','CANCELLED') NOT NULL DEFAULT 'SENT',
  `message` varchar(255) DEFAULT NULL,
  `sent_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `expires_at` datetime(3) DEFAULT NULL,
  `redeemed_at` datetime(3) DEFAULT NULL,
  `seen_at` datetime(3) DEFAULT NULL COMMENT 'When the customer dismissed the in-shop notice',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_offers_code` (`code`),
  KEY `ix_offers_user_status` (`user_id`,`status`),
  KEY `fk_offers_prediction` (`churn_prediction_id`),
  KEY `fk_offers_admin` (`sent_by`),
  CONSTRAINT `fk_offers_admin` FOREIGN KEY (`sent_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_offers_prediction` FOREIGN KEY (`churn_prediction_id`) REFERENCES `churn_predictions` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_offers_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ck_offers_percent` CHECK ((`percent_off` between 1 and 90))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Retention discounts for at-risk customers';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `user_devices`
--

DROP TABLE IF EXISTS `user_devices`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_devices` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `device_id` varchar(64) NOT NULL COMMENT 'Random id the browser keeps',
  `device_type` enum('DESKTOP','MOBILE','TABLET') NOT NULL,
  `os` varchar(40) DEFAULT NULL,
  `browser` varchar(40) DEFAULT NULL,
  `first_seen` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `last_seen` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_devices_user_device` (`user_id`,`device_id`),
  CONSTRAINT `fk_devices_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=802 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Devices each customer has used';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(120) NOT NULL,
  `email` varchar(255) NOT NULL,
  `password_hash` char(60) NOT NULL COMMENT 'BCrypt hash, never the plain password',
  `role` enum('CUSTOMER','ADMIN') NOT NULL DEFAULT 'CUSTOMER',
  `phone` varchar(30) DEFAULT NULL,
  `country` varchar(60) DEFAULT NULL,
  `city` varchar(80) DEFAULT NULL,
  `avatar_url` varchar(255) DEFAULT NULL,
  `gender` enum('FEMALE','MALE','OTHER','PREFER_NOT_TO_SAY') DEFAULT NULL,
  `date_of_birth` date DEFAULT NULL,
  `skin_type` enum('DRY','OILY','COMBINATION','SENSITIVE','NORMAL') DEFAULT NULL,
  `hair_type` enum('STRAIGHT','WAVY','CURLY','COILY') DEFAULT NULL,
  `concerns` json DEFAULT NULL COMMENT 'e.g. ["acne","hydration","frizz"]',
  `preferred_categories` json DEFAULT NULL COMMENT 'Category slugs, e.g. ["skincare","haircare"]',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  `last_login_at` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `ix_users_role` (`role`),
  KEY `ix_users_last_login` (`last_login_at`),
  CONSTRAINT `ck_users_concerns_json` CHECK (((`concerns` is null) or (json_type(`concerns`) = _utf8mb4'ARRAY'))),
  CONSTRAINT `ck_users_pref_json` CHECK (((`preferred_categories` is null) or (json_type(`preferred_categories`) = _utf8mb4'ARRAY')))
) ENGINE=InnoDB AUTO_INCREMENT=1502 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Customer and admin accounts';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `wishlist_items`
--

DROP TABLE IF EXISTS `wishlist_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `wishlist_items` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `product_id` char(24) NOT NULL COMMENT 'MongoDB products._id',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_wishlist_user_product` (`user_id`,`product_id`),
  KEY `ix_wishlist_product` (`product_id`),
  CONSTRAINT `fk_wishlist_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=1520 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Saved-for-later products';
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed
