require('dotenv').config();
const db = require('./database');

// Kategori untuk toko komponen & alat elektronik
const kategoriBaru = [
    'Komponen Pasif',
    'Komponen Aktif',
    'Modul & Dev Board',
    'Alat Ukur',
    'Alat Solder & Rework',
    'Kabel & Konektor',
    'Power Supply',
    'Sensor & Aktuator',
    'Komponen Mekanik',
    'Alat Tangan & Aksesoris',
];

async function query(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.query(sql, params, (err, result) => {
            if (err) reject(err);
            else resolve(result);
        });
    });
}

async function main() {
    console.log('=== SETUP KATEGORI KOMPONEN ELEKTRONIK ===\n');

    // 1. Hapus kategori lama yang tidak relevan
    const existing = await query('SELECT * FROM categories');
    console.log('Kategori existing:', existing.map(c => `${c.id}:${c.nama_kategori}`).join(', '));

    const katMap = {};
    existing.forEach(c => katMap[c.nama_kategori] = c.id);

    // 2. Tambah kategori baru yang belum ada
    for (const nama of kategoriBaru) {
        if (!katMap[nama]) {
            const result = await query('INSERT INTO categories (nama_kategori) VALUES (?)', [nama]);
            katMap[nama] = result.insertId;
            console.log(`✓ Tambah kategori: "${nama}" (ID: ${result.insertId})`);
        } else {
            console.log(`- Skip (sudah ada): "${nama}" (ID: ${katMap[nama]})`);
        }
    }

    console.log('\n=== RINGKASAN KATEGORI ===');
    const summary = await query(`
        SELECT c.nama_kategori, COUNT(p.id) as jumlah_produk
        FROM categories c
        LEFT JOIN products p ON p.category_id = c.id
        GROUP BY c.id, c.nama_kategori
        ORDER BY c.id ASC
    `);
    summary.forEach(s => console.log(`  ${s.nama_kategori}: ${s.jumlah_produk} produk`));

    console.log('\n=== SELESAI ===');
    process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
