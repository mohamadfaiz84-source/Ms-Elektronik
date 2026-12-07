-- Jalankan SQL ini di phpMyAdmin atau MySQL client kamu
-- untuk menambah kolom yang dibutuhkan Midtrans ke tabel orders

ALTER TABLE orders
  ADD COLUMN order_id VARCHAR(50) NULL AFTER id,
  ADD COLUMN status_pembayaran ENUM('pending','success','failed') NOT NULL DEFAULT 'pending' AFTER total_bayar,
  ADD COLUMN cart_items TEXT NULL AFTER status_pembayaran;

-- Tambah index agar pencarian by order_id cepat
ALTER TABLE orders ADD INDEX idx_order_id (order_id);

-- Update data lama agar status-nya 'success' (bukan pending)
UPDATE orders SET status_pembayaran = 'success' WHERE status_pembayaran = 'pending' AND order_id IS NULL;
