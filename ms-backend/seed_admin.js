// Seed admin user dari .env (idempotent). Jalankan: node seed_admin.js
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2');

const env = {};
fs.readFileSync(path.join(__dirname, '.env'), 'utf8')
  .split(/\r?\n/)
  .forEach((line) => {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]] = m[2];
  });

const username = env.ADMIN_USERNAME || 'admin';
const password = env.ADMIN_PASSWORD || 'admin123';

const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'db_ms_elektronik'
});

db.query(
  'INSERT INTO users (nama, email, password, role) VALUES (?, ?, ?, ?) ' +
  'ON DUPLICATE KEY UPDATE password = VALUES(password), role = VALUES(role)',
  [username, `${username}@ms-elektronik.local`, password, 'admin'],
  (err, result) => {
    if (err) {
      console.error('GAGAL seed admin:', err.message);
      process.exit(1);
    }
    db.query('SELECT id, nama, email, role FROM users', (e2, rows) => {
      if (e2) { console.error(e2.message); process.exit(1); }
      console.log('OK seed admin. isi tabel users:', JSON.stringify(rows));
      db.end();
    });
  }
);