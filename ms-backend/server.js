require('dotenv').config();
const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Folder statis untuk menyimpan & mengakses gambar upload
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
app.use('/uploads', express.static(uploadDir));

// Konfigurasi Multer untuk upload gambar produk
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

// Koneksi MySQL (sesuaikan user, password, dan database Anda)
const db = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'db_ms_elektronik',
  waitForConnections: true,
  connectionLimit: 10
});

// Pastikan kolom pendukung pada tabel orders tersedia
db.query(`ALTER TABLE orders ADD COLUMN status_pembayaran VARCHAR(20) DEFAULT 'pending'`, () => {});
db.query(`ALTER TABLE orders ADD COLUMN cart_items TEXT NULL`, () => {});

// ── AUTH LOGIN ADMIN ──────────────────────────────────────────
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  db.query(
    'SELECT * FROM users WHERE nama = ? AND password = ?',
    [username, password],
    (err, results) => {
      if (err) return res.status(500).json({ success: false, message: 'Server error' });
      if (results.length > 0) {
        return res.json({ success: true, message: 'Login admin berhasil!' });
      }
      return res.status(401).json({ success: false, message: 'Username atau password salah!' });
    }
  );
});

// ── CATEGORIES CRUD ───────────────────────────────────────────
app.get('/api/categories', (req, res) => {
  db.query('SELECT * FROM categories ORDER BY id ASC', (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

app.post('/api/categories', (req, res) => {
  const { nama_kategori } = req.body;
  db.query('INSERT INTO categories (nama_kategori) VALUES (?)', [nama_kategori], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id: result.insertId, message: 'Kategori berhasil ditambahkan!' });
  });
});

app.put('/api/categories/:id', (req, res) => {
  const { nama_kategori } = req.body;
  db.query('UPDATE categories SET nama_kategori = ? WHERE id = ?', [nama_kategori, req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Kategori berhasil diperbarui!' });
  });
});

app.delete('/api/categories/:id', (req, res) => {
  db.query('DELETE FROM categories WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Kategori berhasil dihapus!' });
  });
});

// ── PRODUCTS CRUD ─────────────────────────────────────────────
app.get('/api/products', (req, res) => {
  db.query('SELECT * FROM products ORDER BY id DESC', (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

app.post('/api/products', upload.single('gambarFile'), (req, res) => {
  const { nama_produk, deskripsi, harga, stok, category_id } = req.body;
  const gambar = req.file ? req.file.filename : 'default.jpg';

  db.query(
    'INSERT INTO products (nama_produk, deskripsi, harga, stok, category_id, gambar) VALUES (?, ?, ?, ?, ?, ?)',
    [nama_produk, deskripsi, Number(harga), Number(stok), Number(category_id) || 1, gambar],
    (err, result) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: result.insertId, message: 'Produk berhasil ditambahkan!' });
    }
  );
});

app.put('/api/products/:id', upload.single('gambarFile'), (req, res) => {
  const { nama_produk, deskripsi, harga, stok, category_id, gambarLama } = req.body;
  const gambar = req.file ? req.file.filename : (gambarLama || 'default.jpg');

  db.query(
    'UPDATE products SET nama_produk = ?, deskripsi = ?, harga = ?, stok = ?, category_id = ?, gambar = ? WHERE id = ?',
    [nama_produk, deskripsi, Number(harga), Number(stok), Number(category_id) || 1, gambar, req.params.id],
    (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ message: 'Data produk berhasil diperbarui!' });
    }
  );
});

app.delete('/api/products/:id', (req, res) => {
  db.query('DELETE FROM products WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Produk berhasil dihapus!' });
  });
});

// ── ORDERS (CUSTOMER CHECKOUT -> PENDING | KASIR ADMIN -> LUNAS) ──
app.get('/api/orders', (req, res) => {
  db.query('SELECT * FROM orders ORDER BY id DESC', (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// 1. Buat pesanan baru (Customer = 'pending', Kasir Admin is_admin_pos = 'success' & langsung potong stok)
app.post('/api/orders', (req, res) => {
  const { detail_produk, total_bayar, cartItems, nama_pembeli, no_hp_pembeli, is_admin_pos } = req.body;
  const simplifiedItems = Array.isArray(cartItems)
    ? cartItems.map(i => ({ id: i.id, nama_produk: i.nama_produk, quantity: Number(i.quantity) }))
    : [];

  const initialStatus = is_admin_pos ? 'success' : 'pending';

  db.query(
    `INSERT INTO orders (nama_pembeli, no_hp_pembeli, detail_produk, total_bayar, status_pembayaran, cart_items, tanggal)
     VALUES (?, ?, ?, ?, ?, ?, NOW())`,
    [nama_pembeli, no_hp_pembeli, detail_produk, Number(total_bayar), initialStatus, JSON.stringify(simplifiedItems)],
    (err, result) => {
      if (err) return res.status(500).json({ error: err.message });
      const newOrderId = result.insertId;

      if (!is_admin_pos) {
        return res.json({
          id: newOrderId,
          status_pembayaran: 'pending',
          message: 'Pesanan berhasil dibuat dan menunggu validasi admin.'
        });
      }

      // Jika transaksi dari Kasir Admin (Walk-in POS), langsung kurangi stok produk
      const deductNext = (index) => {
        if (index >= simplifiedItems.length) {
          return res.json({
            id: newOrderId,
            status_pembayaran: 'success',
            message: `Transaksi Kasir #${newOrderId} berhasil & stok diperbarui!`
          });
        }
        const item = simplifiedItems[index];
        db.query(
          'UPDATE products SET stok = GREATEST(0, stok - ?) WHERE id = ?',
          [Number(item.quantity), item.id],
          (err2) => {
            if (err2) return res.status(500).json({ error: err2.message });
            deductNext(index + 1);
          }
        );
      };

      deductNext(0);
    }
  );
});

// 2. Validasi ('approve') atau Tolak ('reject') pesanan oleh Admin
app.put('/api/orders/:id/validate', (req, res) => {
  const { action } = req.body; // 'approve' atau 'reject'
  const orderId = req.params.id;

  db.query('SELECT * FROM orders WHERE id = ?', [orderId], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0) return res.status(404).json({ error: 'Pesanan tidak ditemukan' });

    const order = results[0];
    if (order.status_pembayaran === 'success') {
      return res.status(400).json({ error: 'Pesanan ini sudah divalidasi sebelumnya.' });
    }

    if (action === 'reject') {
      db.query(
        `UPDATE orders SET status_pembayaran = 'failed' WHERE id = ?`,
        [orderId],
        (err2) => {
          if (err2) return res.status(500).json({ error: err2.message });
          return res.json({ message: `Pesanan #${orderId} ditolak / dibatalkan.` });
        }
      );
      return;
    }

    // Jika action === 'approve', potong stok sesuai cart_json lalu ubah status ke 'success'
    let itemsToDeduct = [];
    try {
      itemsToDeduct = order.cart_items ? JSON.parse(order.cart_items) : [];
    } catch {
      itemsToDeduct = [];
    }

    const deductNext = (index) => {
      if (index >= itemsToDeduct.length) {
        db.query(
          `UPDATE orders SET status_pembayaran = 'success' WHERE id = ?`,
          [orderId],
          (err3) => {
            if (err3) return res.status(500).json({ error: err3.message });
            return res.json({ message: `Pesanan #${orderId} berhasil divalidasi Lunas & stok diperbarui!` });
          }
        );
        return;
      }

      const item = itemsToDeduct[index];
      db.query(
        'UPDATE products SET stok = GREATEST(0, stok - ?) WHERE id = ?',
        [Number(item.quantity), item.id],
        (err4) => {
          if (err4) return res.status(500).json({ error: err4.message });
          deductNext(index + 1);
        }
      );
    };

    deductNext(0);
  });
});

// 3. Ubah status pengantaran kurir (Belum Diantar <-> Sudah Diantar)
app.put('/api/orders/:id/delivery', (req, res) => {
  const orderId = req.params.id;
  db.query('SELECT detail_produk FROM orders WHERE id = ?', [orderId], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0) return res.status(404).json({ error: 'Pesanan tidak ditemukan' });

    let detail = results[0].detail_produk || '';
    let delivered = false;

    if (/\[SUDAH DIANTAR:/i.test(detail)) {
      detail = detail.replace(/\[SUDAH DIANTAR:/i, '[DIANTAR:');
      delivered = false;
    } else if (/\[DIANTAR:/i.test(detail)) {
      detail = detail.replace(/\[DIANTAR:/i, '[SUDAH DIANTAR:');
      delivered = true;
    }

    db.query('UPDATE orders SET detail_produk = ? WHERE id = ?', [detail, orderId], (err2) => {
      if (err2) return res.status(500).json({ error: err2.message });
      res.json({
        delivered,
        message: delivered ? 'Status diubah menjadi Sudah Diantar!' : 'Status dikembalikan ke Belum Diantar.'
      });
    });
  });
});

// 4. Hapus riwayat pesanan
app.delete('/api/orders/:id', (req, res) => {
  db.query('DELETE FROM orders WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Riwayat pesanan berhasil dihapus!' });
  });
});

// ── SERVE FRONTEND (hasil build Vite) ─────────────────────────
const distDir = path.join(__dirname, '..', 'ms-frontend', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Server backend berjalan di http://localhost:${PORT}`);
});