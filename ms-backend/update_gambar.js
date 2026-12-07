require('dotenv').config();
const db = require('./database');
const https = require('https');
const fs = require('fs');
const path = require('path');

const uploadDir = path.join(__dirname, 'uploads');

function downloadImage(url, filename) {
    return new Promise((resolve, reject) => {
        const filepath = path.join(uploadDir, filename);
        const file = fs.createWriteStream(filepath);
        const req = https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' } }, (res) => {
            if (res.statusCode === 301 || res.statusCode === 302) {
                file.close();
                fs.unlink(filepath, () => {});
                return downloadImage(res.headers.location, filename).then(resolve).catch(reject);
            }
            if (res.statusCode !== 200) {
                file.close();
                fs.unlink(filepath, () => {});
                return reject(new Error('HTTP ' + res.statusCode));
            }
            res.pipe(file);
            file.on('finish', () => { file.close(); resolve(filename); });
        });
        req.on('error', err => { fs.unlink(filepath, () => {}); reject(err); });
        req.setTimeout(20000, () => { req.destroy(); reject(new Error('Timeout')); });
    });
}nd

// Gambar asli dari Unsplash - foto produk elektronik nyata
const gambarProduk = [
    // TV
    { id: 15, filename: 'samsung_tv_43_4k.jpg',     url: 'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?w=500&h=400&fit=crop' },
    { id: 16, filename: 'lg_tv_32_hd.jpg',           url: 'https://images.unsplash.com/photo-1461151304267-38535e780c79?w=500&h=400&fit=crop' },
    { id: 17, filename: 'polytron_tv_40.jpg',         url: 'https://images.unsplash.com/photo-1571415060716-baff5f717c0f?w=500&h=400&fit=crop' },
    // AC
    { id: 18, filename: 'sharp_ac_1pk.jpg',           url: 'https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=500&h=400&fit=crop' },
    { id: 19, filename: 'daikin_ac_inverter_1pk.jpg', url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=500&h=400&fit=crop' },
    { id: 20, filename: 'panasonic_ac_half_pk.jpg',   url: 'https://images.unsplash.com/photo-1581090700227-1e37b190418e?w=500&h=400&fit=crop' },
    // Kulkas
    { id: 21, filename: 'samsung_kulkas_2pintu.jpg',  url: 'https://images.unsplash.com/photo-1584568694244-14fbdf83bd30?w=500&h=400&fit=crop' },
    { id: 22, filename: 'sharp_kulkas_1pintu.jpg',    url: 'https://images.unsplash.com/photo-1571175443880-49e1d25b2bc5?w=500&h=400&fit=crop' },
    { id: 23, filename: 'lg_kulkas_sbs.jpg',          url: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=500&h=400&fit=crop' },
    // Mesin Cuci
    { id: 24, filename: 'samsung_mesin_cuci_fl.jpg',  url: 'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?w=500&h=400&fit=crop' },
    { id: 25, filename: 'lg_mesin_cuci_tl.jpg',       url: 'https://images.unsplash.com/photo-1604335399105-a0c585fd81a1?w=500&h=400&fit=crop' },
    // Smartphone
    { id: 26, filename: 'samsung_galaxy_a15.jpg',     url: 'https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=500&h=400&fit=crop' },
    { id: 27, filename: 'xiaomi_redmi_13c.jpg',       url: 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=500&h=400&fit=crop' },
    { id: 28, filename: 'realme_c67.jpg',             url: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=500&h=400&fit=crop' },
    { id: 29, filename: 'oppo_a38.jpg',               url: 'https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=500&h=400&fit=crop' },
    // Laptop
    { id: 30, filename: 'asus_vivobook_14.jpg',       url: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=500&h=400&fit=crop' },
    { id: 31, filename: 'lenovo_ideapad_slim3.jpg',   url: 'https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?w=500&h=400&fit=crop' },
    { id: 32, filename: 'acer_aspire3.jpg',           url: 'https://images.unsplash.com/photo-1541807084-5c52b6b3adef?w=500&h=400&fit=crop' },
    // Kipas
    { id: 33, filename: 'panasonic_kipas_berdiri.jpg',url: 'https://images.unsplash.com/photo-1558618047-f4e80c0d1e6a?w=500&h=400&fit=crop' },
    { id: 34, filename: 'maspion_kipas_dinding.jpg',  url: 'https://images.unsplash.com/photo-1601628828688-632f38a5a7d0?w=500&h=400&fit=crop' },
    // Setrika
    { id: 35, filename: 'philips_setrika_uap.jpg',    url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=500&h=400&fit=crop' },
    // Rice Cooker
    { id: 36, filename: 'miyako_rice_cooker.jpg',     url: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=500&h=400&fit=crop' },
    { id: 37, filename: 'philips_rice_cooker.jpg',    url: 'https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=500&h=400&fit=crop' },
    // Blender
    { id: 38, filename: 'philips_blender.jpg',        url: 'https://images.unsplash.com/photo-1570222094114-d054a817e56b?w=500&h=400&fit=crop' },
    // Dispenser
    { id: 39, filename: 'miyako_dispenser.jpg',       url: 'https://images.unsplash.com/photo-1563861826100-9cb868fdbe1c?w=500&h=400&fit=crop' },
    // Vacuum
    { id: 40, filename: 'philips_vacuum.jpg',         url: 'https://images.unsplash.com/photo-1558317374-067fb5f30001?w=500&h=400&fit=crop' },
    // Speaker
    { id: 41, filename: 'jbl_go3.jpg',               url: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=500&h=400&fit=crop' },
    { id: 42, filename: 'polytron_speaker.jpg',       url: 'https://images.unsplash.com/photo-1545454675-3531b543be5d?w=500&h=400&fit=crop' },
    // Power Bank & Charger
    { id: 43, filename: 'anker_powerbank.jpg',        url: 'https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=500&h=400&fit=crop' },
    { id: 44, filename: 'baseus_charger_gan.jpg',     url: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=500&h=400&fit=crop' },
    // Kabel & Aksesoris
    { id: 45, filename: 'ugreen_hdmi.jpg',            url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=500&h=400&fit=crop' },
    { id: 46, filename: 'panasonic_stopkontak.jpg',   url: 'https://images.unsplash.com/photo-1558618047-3c8c76ca7d13?w=500&h=400&fit=crop' },
];

async function main() {
    console.log('=== UPDATE GAMBAR PRODUK DENGAN FOTO ASLI ===\n');
    let ok = 0, fail = 0;

    for (let i = 0; i < gambarProduk.length; i++) {
        const p = gambarProduk[i];
        process.stdout.write(`[${i+1}/${gambarProduk.length}] ID ${p.id} - ${p.filename} ... `);
        try {
            // Hapus file lama kalau ada
            const oldPath = path.join(uploadDir, p.filename);
            if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);

            await downloadImage(p.url, p.filename);

            // Update DB
            await new Promise((resolve, reject) => {
                db.query('UPDATE products SET gambar = ? WHERE id = ?', [p.filename, p.id], (err) => {
                    if (err) reject(err); else resolve();
                });
            });

            const size = fs.statSync(path.join(uploadDir, p.filename)).size;
            console.log(`✓ (${(size/1024).toFixed(0)}KB)`);
            ok++;
        } catch (e) {
            console.log(`✗ ${e.message}`);
            fail++;
        }
    }

    console.log(`\n=== SELESAI: ${ok} berhasil, ${fail} gagal ===`);
    process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
