-- =============================================================================
-- Royal Stay Hotel Management System — Relational Database Schema (MySQL 8+)
-- Normalized to 3NF with foreign keys, constraints, and booking overlap index.
-- =============================================================================

CREATE DATABASE IF NOT EXISTS royal_stay
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE royal_stay;

-- 1. Users (Customers & Administrators)
CREATE TABLE IF NOT EXISTS users (
  user_id       INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name     VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  phone         VARCHAR(20)  NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('guest', 'admin') NOT NULL DEFAULT 'guest',
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Rooms Inventory
CREATE TABLE IF NOT EXISTS rooms (
  room_id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room_number     VARCHAR(12)  NOT NULL UNIQUE,
  room_name       VARCHAR(120) NOT NULL,
  category        ENUM('Standard', 'Deluxe', 'Executive', 'Suite', 'Family') NOT NULL,
  price_per_night DECIMAL(10, 2) NOT NULL CHECK (price_per_night > 0),
  max_guests      TINYINT UNSIGNED NOT NULL CHECK (max_guests BETWEEN 1 AND 10),
  bed_type        VARCHAR(60)  NOT NULL,
  area_sqft       SMALLINT UNSIGNED NOT NULL,
  floor_label     VARCHAR(40)  NOT NULL,
  amenities       JSON         NULL,
  description     TEXT         NOT NULL,
  image_url       VARCHAR(255) NOT NULL,
  status          ENUM('Available', 'Maintenance') NOT NULL DEFAULT 'Available',
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 3. Room Bookings (Prevents Double Bookings via Date Range Checks)
CREATE TABLE IF NOT EXISTS bookings (
  booking_id      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_code    VARCHAR(24)  NOT NULL UNIQUE,
  user_id         INT UNSIGNED NULL,
  room_id         INT UNSIGNED NOT NULL,
  guest_name      VARCHAR(100) NOT NULL,
  guest_email     VARCHAR(150) NOT NULL,
  guest_phone     VARCHAR(20)  NOT NULL,
  check_in_date   DATE         NOT NULL,
  check_out_date  DATE         NOT NULL,
  guests_count    TINYINT UNSIGNED NOT NULL,
  nights          SMALLINT UNSIGNED NOT NULL,
  subtotal_amount DECIMAL(10, 2) NOT NULL,
  tax_amount      DECIMAL(10, 2) NOT NULL,
  total_amount    DECIMAL(10, 2) NOT NULL,
  special_request VARCHAR(500) NULL,
  status          ENUM('Confirmed', 'Checked-In', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Confirmed',
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bookings_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL,
  CONSTRAINT fk_bookings_room FOREIGN KEY (room_id) REFERENCES rooms(room_id) ON DELETE RESTRICT,
  CONSTRAINT chk_valid_dates CHECK (check_out_date > check_in_date),
  INDEX idx_room_dates (room_id, check_in_date, check_out_date, status)
);

-- 4. Payments / Invoices
CREATE TABLE IF NOT EXISTS payments (
  payment_id     INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id     INT UNSIGNED NOT NULL,
  payment_method ENUM('Card', 'UPI', 'NetBanking', 'PayAtHotel') NOT NULL DEFAULT 'UPI',
  amount_paid    DECIMAL(10, 2) NOT NULL,
  payment_status ENUM('Pending', 'Paid', 'Refunded') NOT NULL DEFAULT 'Paid',
  transaction_ref VARCHAR(64) NOT NULL UNIQUE,
  paid_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_payments_booking FOREIGN KEY (booking_id) REFERENCES bookings(booking_id) ON DELETE CASCADE
);

-- 5. Guest Contact Inquiries
CREATE TABLE IF NOT EXISTS inquiries (
  inquiry_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name  VARCHAR(100) NOT NULL,
  email      VARCHAR(150) NOT NULL,
  subject    VARCHAR(150) NOT NULL,
  message    TEXT         NOT NULL,
  status     ENUM('New', 'Reviewed', 'Resolved') NOT NULL DEFAULT 'New',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =============================================================================
-- Sample Overlap Prevention Query (Check availability before inserting booking)
-- =============================================================================
-- SELECT COUNT(*) AS conflicts
-- FROM bookings
-- WHERE room_id = :room_id
--   AND status IN ('Confirmed', 'Checked-In')
--   AND check_in_date < :new_check_out
--   AND check_out_date > :new_check_in;

-- =============================================================================
-- Seed Data (Sample Rooms)
-- =============================================================================
INSERT INTO rooms (room_number, room_name, category, price_per_night, max_guests, bed_type, area_sqft, floor_label, amenities, description, image_url, status)
VALUES
  ('101', 'Royal Deluxe King', 'Deluxe', 4999.00, 2, '1 King Bed', 420, 'Floor 1', JSON_ARRAY('Free Wi-Fi','Breakfast','Smart TV','Rain Shower','City View'), 'Warm walnut interiors, crisp Egyptian cotton bedding, and skyline views designed for restful stays.', 'assets/room-deluxe.jpg', 'Available'),
  ('201', 'Executive Skyline Suite', 'Executive', 8499.00, 3, '1 King Bed + Lounge', 680, 'Floor 2', JSON_ARRAY('Free Wi-Fi','Breakfast','Mini Bar','Work Desk','Balcony','Airport Transfer'), 'Spacious suite with private living lounge, brass accents, and panoramic evening city views.', 'assets/room-executive.jpg', 'Available'),
  ('301', 'Grand Family Twin Suite', 'Family', 6999.00, 4, '2 Queen Beds', 580, 'Floor 3', JSON_ARRAY('Free Wi-Fi','Breakfast','Smart TV','Bathtub','Kids Friendly'), 'Bright, serene suite tailored for families with twin queen beds and a sunlit seating corner.', 'assets/room-family.jpg', 'Available'),
  ('401', 'Imperial Penthouse', 'Suite', 12999.00, 4, '1 King Bed + Living Room', 1050, 'Penthouse', JSON_ARRAY('Free Wi-Fi','Breakfast','Private Lounge','Jacuzzi','Butler Service','Airport Transfer'), 'Our flagship penthouse suite blending understated luxury, panoramic views, and dedicated concierge care.', 'assets/room-executive.jpg', 'Available'),
  ('102', 'Classic Courtyard Room', 'Standard', 3299.00, 2, '1 Queen Bed', 310, 'Floor 1', JSON_ARRAY('Free Wi-Fi','Air Conditioning','Work Desk','Coffee Maker'), 'Calm, comfortable sanctuary ideal for solo business travelers and short city getaways.', 'assets/room-deluxe.jpg', 'Available'),
  ('302', 'Heritage Garden Family Room', 'Family', 6499.00, 4, '2 Queen Beds', 540, 'Floor 3', JSON_ARRAY('Free Wi-Fi','Breakfast','Garden View','Smart TV','Extra Wardrobe'), 'Thoughtfully arranged family room offering generous storage, natural light, and peaceful ambiance.', 'assets/room-family.jpg', 'Available');
