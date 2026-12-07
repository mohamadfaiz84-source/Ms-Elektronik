# Deploy MS Elektronik

Aplikasi: Express + MySQL (backend) dan React/Vite (frontend).
Backend juga menyajikan hasil build frontend, jadi cukup satu service.

## Struktur

```
ms-elektronik/
├── ms-backend/     Express API + upload gambar + serve dist frontend
└── ms-frontend/    React + Vite (build ke dist/)
```

## 1. Siapkan database cloud

Pilih salah satu: Railway MySQL, Aiven MySQL (free), atau PlanetScale.

Simpan: host, port, user, password, nama database.

## 2. Import data dari MySQL lokal

```bash
# dump dari lokal
mysqldump -u root db_ms_elektronik > dump.sql

# import ke DB cloud
mysql -h HOST -P PORT -u USER -p DATABASE < dump.sql
```

Alternatif tanpa data lama: jalankan `node seed_admin.js`, `node setup_categories.js`,
`node seed_products.js` dari folder `ms-backend` dengan env DB cloud aktif.

## 3. Deploy ke Railway

1. Push repo ini ke GitHub.
2. railway.app -> New Project -> Deploy from GitHub repo.
3. Settings:
   - Root Directory: kosongkan (root repo)
   - Build Command: `cd ms-backend && npm install && cd ../ms-frontend && npm install && npm run build`
   - Start Command: `node ms-backend/server.js`
4. Variables:

```
DB_HOST=...
DB_PORT=3306
DB_USER=...
DB_PASSWORD=...
DB_NAME=...
ADMIN_USERNAME=admin
ADMIN_PASSWORD=...
```

`PORT` diisi otomatis oleh Railway.
5. Deploy, lalu buka domain `https://xxx.up.railway.app`.

## 4. Verifikasi

- Halaman katalog tampil (bukan 404)
- `/api/products` mengembalikan JSON
- `/uploads/xxx.jpg` menampilkan gambar lama
- Login admin, upload produk baru, checkout, approve pesanan

## Catatan

- Jangan commit `.env`. Sudah masuk `.gitignore`.
- Folder `ms-backend/uploads` HARUS ikut repo supaya gambar produk lama tetap ada.
- Kalau nanti pindah ke object storage (S3/R2), sesuaikan konfigurasi `multer` di `ms-backend/server.js`.
- Railway trial $5, lalu ~$5/bulan. Alternatif gratis: Render free (tidur saat idle) + Aiven MySQL.
