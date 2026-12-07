require('dotenv').config();
const db = require('./database');
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

const uploadDir = path.join(__dirname, 'uploads');

// Download gambar dari URL dan simpan ke uploads/
function downloadImage(url, filename) {
    return new Promise((resolve, reject) => {
        const filepath = path.join(uploadDir, filename);
        if (fs.existsSync(filepath)) {
            console.log(`  [SKIP] ${filename} sudah ada`);
            return resolve(filename);
        }
        const file = fs.createWriteStream(filepath);
        const client = url.startsWith('https') ? https : http;
        const req = client.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (response) => {
            if (response.statusCode === 301 || response.statusCode === 302) {
                file.close();
                fs.unlink(filepath, () => {});
                return downloadImage(response.headers.location, filename).then(resolve).catch(reject);
            }
            if (response.statusCode !== 200) {
                file.close();
                fs.unlink(filepath, () => {});
                return reject(new Error(`HTTP ${response.statusCode} for ${url}`));
            }
            response.pipe(file);
            file.on('finish', () => { file.close(); resolve(filename); });
        });
        req.on('error', (err) => {
            fs.unlink(filepath, () => {});
            reject(err);
        });
        req.setTimeout(15000, () => {
            req.destroy();
            fs.unlink(filepath, () => {});
            reject(new Error('Timeout: ' + url));
        });
    });
}

// ============================================================
// DATA PRODUK KOMPONEN & ALAT ELEKTRONIK
// ============================================================
const produkBaru = [

    // ===== KOMPONEN PASIF =====
    {
        nama: 'Resistor 1/4W Kit Isi 600pcs (10Ω – 1MΩ)',
        deskripsi: 'Set resistor karbon 1/4 Watt, 30 nilai berbeda masing-masing 20 pcs. Rentang 10Ω hingga 1MΩ, toleransi ±5%. Cocok untuk prototyping dan proyek elektronika.',
        harga: 35000,
        stok: 50,
        kategori: 'Komponen Pasif',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/resistor-kit.jpg',
        filename: 'resistor_kit_600.jpg'
    },
    {
        nama: 'Kapasitor Elektrolit Kit 200pcs (1µF – 1000µF)',
        deskripsi: 'Kit kapasitor elektrolit aluminium 16V/25V/50V, 10 nilai berbeda. Cocok untuk filter, decoupling, dan power supply. Dikemas dalam kotak sortir.',
        harga: 42000,
        stok: 40,
        kategori: 'Komponen Pasif',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/kapasitor-kit.jpg',
        filename: 'kapasitor_kit_200.jpg'
    },
    {
        nama: 'Kapasitor Keramik Kit 300pcs (10pF – 100nF)',
        deskripsi: 'Set kapasitor keramik 50V, 15 nilai berbeda masing-masing 20 pcs. Untuk bypass dan decoupling pada frekuensi tinggi.',
        harga: 28000,
        stok: 45,
        kategori: 'Komponen Pasif',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/kapasitor-keramik.jpg',
        filename: 'kapasitor_keramik_kit.jpg'
    },
    {
        nama: 'Induktor Toroid Kit 100pcs (1µH – 470µH)',
        deskripsi: 'Set induktor toroid 10 nilai berbeda, arus hingga 1A. Digunakan pada filter EMI, DC-DC converter, dan rangkaian RF.',
        harga: 55000,
        stok: 30,
        kategori: 'Komponen Pasif',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/induktor-kit.jpg',
        filename: 'induktor_toroid_kit.jpg'
    },
    {
        nama: 'Potensiometer Putar 10kΩ (Linear, WH148)',
        deskripsi: 'Potensiometer single-turn 10kΩ linear tipe WH148 dengan knob. Diameter shaft 6mm, cocok untuk volume control dan pengaturan tegangan.',
        harga: 5000,
        stok: 100,
        kategori: 'Komponen Pasif',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/potensiometer.jpg',
        filename: 'potensiometer_10k.jpg'
    },

    // ===== KOMPONEN AKTIF =====
    {
        nama: 'Transistor NPN BC547 (Pack 50 pcs)',
        deskripsi: 'Transistor NPN general purpose BC547, Ic max 100mA, Vce max 45V, hFE 110–800. Untuk switching, amplifier audio, dan rangkaian logika.',
        harga: 18000,
        stok: 80,
        kategori: 'Komponen Aktif',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/transistor-bc547.jpg',
        filename: 'transistor_bc547_50pcs.jpg'
    },
    {
        nama: 'IC Op-Amp LM358 (Pack 10 pcs)',
        deskripsi: 'IC Op-Amp dual channel LM358, supply 3V–32V single atau ±1.5V–±16V dual. Digunakan untuk komparator, amplifier, dan filter aktif.',
        harga: 22000,
        stok: 60,
        kategori: 'Komponen Aktif',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/ic-lm358.jpg',
        filename: 'ic_lm358_10pcs.jpg'
    },
    {
        nama: 'IC Timer NE555 (Pack 10 pcs)',
        deskripsi: 'IC Timer NE555 serbaguna, mode astable dan monostable. Frekuensi hingga 500kHz, supply 4.5V–16V. Cocok untuk PWM, osilator, dan timer.',
        harga: 15000,
        stok: 70,
        kategori: 'Komponen Aktif',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/ic-ne555.jpg',
        filename: 'ic_ne555_10pcs.jpg'
    },
    {
        nama: 'MOSFET N-Channel IRF540N (Pack 5 pcs)',
        deskripsi: 'MOSFET N-channel IRF540N, Vds 100V, Id 33A, Rds(on) 44mΩ. Untuk motor driver, switching power supply, dan inverter.',
        harga: 32000,
        stok: 40,
        kategori: 'Komponen Aktif',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/mosfet-irf540.jpg',
        filename: 'mosfet_irf540n_5pcs.jpg'
    },
    {
        nama: 'Dioda Rectifier 1N4007 (Pack 50 pcs)',
        deskripsi: 'Dioda rectifier 1N4007, Vrrm 1000V, If 1A. Untuk penyearah tegangan AC ke DC, proteksi polaritas, dan freewheeling relay.',
        harga: 12000,
        stok: 100,
        kategori: 'Komponen Aktif',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/dioda-1n4007.jpg',
        filename: 'dioda_1n4007_50pcs.jpg'
    },
    {
        nama: 'LED 5mm Kit (Merah/Hijau/Biru/Kuning – 100 pcs)',
        deskripsi: 'Kit LED 5mm 4 warna (25 pcs per warna), tegangan maju 1.8V–3.3V, arus 20mA. Untuk indikator, display, dan dekorasi.',
        harga: 20000,
        stok: 60,
        kategori: 'Komponen Aktif',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/led-kit.jpg',
        filename: 'led_kit_100pcs.jpg'
    },

    // ===== MODUL & DEV BOARD =====
    {
        nama: 'Arduino Uno R3 (ATmega328P, CH340)',
        deskripsi: 'Mikrokontroler Arduino Uno R3 berbasis ATmega328P dengan USB-to-serial CH340. 14 pin digital I/O, 6 pin analog, 32KB flash. Kompatibel IDE Arduino.',
        harga: 55000,
        stok: 35,
        kategori: 'Modul & Dev Board',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/arduino-uno.jpg',
        filename: 'arduino_uno_r3.jpg'
    },
    {
        nama: 'ESP8266 NodeMCU V3 (WiFi IoT Board)',
        deskripsi: 'Board IoT ESP8266 NodeMCU V3, WiFi 802.11 b/g/n, 11 pin GPIO, ADC 10-bit, flash 4MB. Cocok untuk proyek IoT dan smart home berbasis WiFi.',
        harga: 45000,
        stok: 40,
        kategori: 'Modul & Dev Board',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/nodemcu-esp8266.jpg',
        filename: 'nodemcu_esp8266.jpg'
    },
    {
        nama: 'ESP32 DevKit V1 (WiFi + Bluetooth)',
        deskripsi: 'Board ESP32 dual-core 240MHz, WiFi + Bluetooth 4.2, 36 pin GPIO, 4MB flash, ADC 12-bit. Ideal untuk proyek IoT, wearable, dan kontrol nirkabel.',
        harga: 65000,
        stok: 30,
        kategori: 'Modul & Dev Board',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/esp32-devkit.jpg',
        filename: 'esp32_devkit_v1.jpg'
    },
    {
        nama: 'Modul Relay 4 Channel 5V',
        deskripsi: 'Modul relay 4 channel, tegangan koil 5V, kontak 10A/250VAC. Dengan optocoupler isolasi, kompatibel Arduino dan ESP. Untuk kontrol perangkat AC.',
        harga: 28000,
        stok: 50,
        kategori: 'Modul & Dev Board',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/relay-4ch.jpg',
        filename: 'relay_4ch_5v.jpg'
    },
    {
        nama: 'Modul LCD 16x2 + I2C Adapter',
        deskripsi: 'LCD karakter 16x2 dengan backlight biru, dilengkapi modul I2C PCF8574. Hanya butuh 2 kabel data (SDA/SCL) ke Arduino. Kontras adjustable.',
        harga: 32000,
        stok: 45,
        kategori: 'Modul & Dev Board',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/lcd-i2c.jpg',
        filename: 'lcd_16x2_i2c.jpg'
    },
    {
        nama: 'Breadboard 830 Titik + Jumper Wire Kit',
        deskripsi: 'Breadboard MB-102 830 titik koneksi tanpa solder, disertai 65 pcs jumper wire (M-M, M-F, F-F). Ideal untuk prototyping rangkaian elektronika.',
        harga: 38000,
        stok: 55,
        kategori: 'Modul & Dev Board',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/breadboard-jumper.jpg',
        filename: 'breadboard_jumper_kit.jpg'
    },

    // ===== SENSOR & AKTUATOR =====
    {
        nama: 'Sensor Suhu & Kelembaban DHT22',
        deskripsi: 'Sensor digital suhu (-40°C~80°C, ±0.5°C) dan kelembaban (0–100%RH, ±2%). Output single-wire, tegangan 3.3V–5V. Lebih akurat dari DHT11.',
        harga: 28000,
        stok: 40,
        kategori: 'Sensor & Aktuator',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/sensor-dht22.jpg',
        filename: 'sensor_dht22.jpg'
    },
    {
        nama: 'Sensor Ultrasonik HC-SR04',
        deskripsi: 'Sensor jarak ultrasonik HC-SR04, range 2cm–400cm, akurasi ±3mm, sudut 15°. Tegangan 5V, interface trigger/echo. Untuk robotik dan deteksi objek.',
        harga: 18000,
        stok: 55,
        kategori: 'Sensor & Aktuator',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/sensor-hcsr04.jpg',
        filename: 'sensor_hcsr04.jpg'
    },
    {
        nama: 'Motor Servo SG90 9g Mini',
        deskripsi: 'Servo micro SG90 9g, torsi 1.8kg/cm, sudut 180°, tegangan 4.8V–6V. Cocok untuk robot lengan, gimbal kamera mini, dan proyek mekanik kecil.',
        harga: 22000,
        stok: 50,
        kategori: 'Sensor & Aktuator',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/servo-sg90.jpg',
        filename: 'servo_sg90.jpg'
    },
    {
        nama: 'Motor DC + Gearbox TT (Robot Car)',
        deskripsi: 'Motor DC 3V–6V dengan gearbox plastik rasio 1:48, kecepatan 125RPM@3V. Shaft 3mm, cocok untuk robot line follower dan mobil RC mini.',
        harga: 15000,
        stok: 60,
        kategori: 'Sensor & Aktuator',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/motor-dc-gearbox.jpg',
        filename: 'motor_dc_gearbox.jpg'
    },

    // ===== ALAT UKUR =====
    {
        nama: 'Multimeter Digital DT-830B',
        deskripsi: 'Multimeter digital DT-830B, mengukur tegangan AC/DC, arus DC, resistansi, dan dioda. Layar LCD 3.5 digit, probe banana plug. Cocok untuk pemula.',
        harga: 55000,
        stok: 25,
        kategori: 'Alat Ukur',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/multimeter-dt830.jpg',
        filename: 'multimeter_dt830b.jpg'
    },
    {
        nama: 'Multimeter Digital Auto-Range UNI-T UT61E+',
        deskripsi: 'Multimeter auto-range UNI-T UT61E+, True RMS, mengukur AC/DC tegangan, arus, resistansi, kapasitansi, frekuensi, dan temperatur. Dilengkapi USB logger.',
        harga: 420000,
        stok: 10,
        kategori: 'Alat Ukur',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/multimeter-uni-t.jpg',
        filename: 'multimeter_unit_ut61e.jpg'
    },
    {
        nama: 'Logic Analyzer USB 8 Channel 24MHz',
        deskripsi: 'Logic analyzer USB 8 channel, sampling rate hingga 24MHz, kompatibel software Sigrok/PulseView. Mendukung decode I2C, SPI, UART, 1-Wire, dll.',
        harga: 85000,
        stok: 15,
        kategori: 'Alat Ukur',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/logic-analyzer.jpg',
        filename: 'logic_analyzer_8ch.jpg'
    },

    // ===== ALAT SOLDER & REWORK =====
    {
        nama: 'Solder Listrik 40W Gagang Plastik',
        deskripsi: 'Solder listrik 40W 220V, ujung tembaga berlapis timah, panas stabil dalam 3 menit. Cocok untuk pemula dan perbaikan elektronik ringan.',
        harga: 35000,
        stok: 40,
        kategori: 'Alat Solder & Rework',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/solder-40w.jpg',
        filename: 'solder_40w.jpg'
    },
    {
        nama: 'Solder Station Digital T12 OLED (65W)',
        deskripsi: 'Soldering station digital T12 65W dengan display OLED, kontrol suhu 200°C–450°C, pemanasan cepat <10 detik. Kompatibel tip T12 JBC. Ideal untuk SMD.',
        harga: 185000,
        stok: 15,
        kategori: 'Alat Solder & Rework',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/solder-station-t12.jpg',
        filename: 'solder_station_t12.jpg'
    },
    {
        nama: 'Timah Solder 0.8mm 60/40 Rosin Core (100g)',
        deskripsi: 'Timah solder 60% timah / 40% timbal, diameter 0.8mm, flux rosin core. Titik lebur 183°C, mengalir lancar, sisa flux minimal. Gulungan 100 gram.',
        harga: 28000,
        stok: 60,
        kategori: 'Alat Solder & Rework',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/timah-solder.jpg',
        filename: 'timah_solder_100g.jpg'
    },
    {
        nama: 'Desoldering Pump / Penyedot Timah',
        deskripsi: 'Pompa penyedot timah (solder sucker) bodi aluminium, ujung silikon anti panas, mekanisme pegas kuat. Untuk melepas komponen through-hole dengan mudah.',
        harga: 22000,
        stok: 45,
        kategori: 'Alat Solder & Rework',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/penyedot-timah.jpg',
        filename: 'penyedot_timah.jpg'
    },
    {
        nama: 'Flux Pasta Solder No-Clean SMD (10cc)',
        deskripsi: 'Flux pasta no-clean untuk soldering SMD, mencegah oksidasi, meningkatkan aliran timah. Sisa flux tidak korosif, tidak perlu dibersihkan. Kemasan syringe 10cc.',
        harga: 18000,
        stok: 50,
        kategori: 'Alat Solder & Rework',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/flux-pasta.jpg',
        filename: 'flux_pasta_10cc.jpg'
    },

    // ===== KABEL & KONEKTOR =====
    {
        nama: 'Kabel Jumper Dupont M-M 40 pcs 20cm',
        deskripsi: 'Kabel jumper Dupont male-to-male 40 pcs, panjang 20cm, pitch 2.54mm. Untuk koneksi breadboard dan modul Arduino. Warna-warni mudah dibedakan.',
        harga: 12000,
        stok: 80,
        kategori: 'Kabel & Konektor',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/jumper-mm.jpg',
        filename: 'jumper_mm_40pcs.jpg'
    },
    {
        nama: 'Kabel USB Micro B 1 Meter (Data + Charge)',
        deskripsi: 'Kabel USB A ke Micro-B 1 meter, mendukung data transfer dan pengisian daya. Kompatibel Arduino Nano, NodeMCU, modul GPS, dll. Kabel tembaga murni.',
        harga: 15000,
        stok: 70,
        kategori: 'Kabel & Konektor',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/kabel-micro-usb.jpg',
        filename: 'kabel_micro_usb_1m.jpg'
    },
    {
        nama: 'Header Pin 40 Pin Male Straight (5 pcs)',
        deskripsi: 'Header pin single row 40 pin male straight, pitch 2.54mm, tinggi 11.5mm. Mudah dipotong sesuai kebutuhan. Untuk PCB, breadboard, dan modul.',
        harga: 8000,
        stok: 100,
        kategori: 'Kabel & Konektor',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/header-pin.jpg',
        filename: 'header_pin_40_5pcs.jpg'
    },
    {
        nama: 'Terminal Block PCB 2-Pin KF301 (10 pcs)',
        deskripsi: 'Terminal block screw 2-pin KF301, pitch 5mm, arus max 15A, tegangan 300V. Untuk koneksi kabel ke PCB yang mudah dilepas-pasang. Pack 10 pcs.',
        harga: 12000,
        stok: 80,
        kategori: 'Kabel & Konektor',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/terminal-block.jpg',
        filename: 'terminal_block_2pin.jpg'
    },

    // ===== POWER SUPPLY =====
    {
        nama: 'Adaptor DC 12V 2A (Switching)',
        deskripsi: 'Adaptor switching 12V 2A (24W), input 100V–240V AC, output stabil, dilengkapi konektor DC 5.5x2.1mm. Cocok untuk Arduino shield, LED strip, dan router.',
        harga: 35000,
        stok: 40,
        kategori: 'Power Supply',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/adaptor-12v.jpg',
        filename: 'adaptor_12v_2a.jpg'
    },
    {
        nama: 'Modul Step-Down Buck Converter LM2596',
        deskripsi: 'Modul DC-DC step-down LM2596, input 4V–35V, output 1.25V–30V adjustable, arus max 3A. Efisiensi tinggi, dilengkapi voltmeter LED. Untuk regulasi tegangan.',
        harga: 18000,
        stok: 55,
        kategori: 'Power Supply',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/buck-converter.jpg',
        filename: 'buck_lm2596.jpg'
    },
    {
        nama: 'Baterai 18650 Li-Ion 3000mAh (2 pcs)',
        deskripsi: 'Baterai Li-Ion 18650 3000mAh 3.7V, discharge rate 10A, siklus >500 kali. Untuk power bank DIY, senter LED, dan proyek portabel. Pack 2 pcs.',
        harga: 55000,
        stok: 35,
        kategori: 'Power Supply',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/baterai-18650.jpg',
        filename: 'baterai_18650_2pcs.jpg'
    },

    // ===== KOMPONEN MEKANIK =====
    {
        nama: 'PCB Lubang Protoboard 5x7cm (5 pcs)',
        deskripsi: 'PCB protoboard FR4 double-side 5x7cm dengan lubang 2.54mm, berlapis tembaga. Untuk pembuatan rangkaian permanen. Pack 5 pcs.',
        harga: 20000,
        stok: 60,
        kategori: 'Komponen Mekanik',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/pcb-protoboard.jpg',
        filename: 'pcb_protoboard_5x7.jpg'
    },
    {
        nama: 'Heatsink Aluminium TO-220 (10 pcs)',
        deskripsi: 'Heatsink aluminium untuk paket TO-220 (transistor, MOSFET, regulator). Dimensi 19x15x10mm, thermal resistance 15°C/W. Dilengkapi baut M3. Pack 10 pcs.',
        harga: 15000,
        stok: 50,
        kategori: 'Komponen Mekanik',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/heatsink-to220.jpg',
        filename: 'heatsink_to220_10pcs.jpg'
    },

    // ===== ALAT TANGAN & AKSESORIS =====
    {
        nama: 'Tang Potong Elektronik (Flush Cutter)',
        deskripsi: 'Tang potong flush cutter baja vanadium, rahang presisi untuk memotong kaki komponen setelah disolder. Panjang 125mm, pegangan ergonomis anti-slip.',
        harga: 45000,
        stok: 30,
        kategori: 'Alat Tangan & Aksesoris',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/tang-potong.jpg',
        filename: 'tang_potong_flush.jpg'
    },
    {
        nama: 'Helping Hand / Third Hand dengan Kaca Pembesar',
        deskripsi: 'Alat bantu solder "helping hand" dengan 4 klip buaya fleksibel dan kaca pembesar 5x. Alas besi berat anti geser. Untuk memegang PCB saat soldering.',
        harga: 55000,
        stok: 20,
        kategori: 'Alat Tangan & Aksesoris',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/helping-hand.jpg',
        filename: 'helping_hand.jpg'
    },
    {
        nama: 'Kotak Komponen Sortir 16 Sekat',
        deskripsi: 'Kotak penyimpanan komponen elektronik transparan 16 sekat adjustable, ukuran 27x18x5cm. Untuk menyimpan resistor, kapasitor, IC, dan komponen kecil.',
        harga: 32000,
        stok: 35,
        kategori: 'Alat Tangan & Aksesoris',
        gambar_url: 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/1/kotak-komponen.jpg',
        filename: 'kotak_komponen_16.jpg'
    },
];

// Gambar placeholder per produk (via.placeholder.com selalu tersedia)
const placeholderColors = {
    'Komponen Pasif':          { bg: '1e3a5f', fg: 'ffffff' },
    'Komponen Aktif':          { bg: '2d4739', fg: 'ffffff' },
    'Modul & Dev Board':       { bg: '4a1942', fg: 'ffffff' },
    'Sensor & Aktuator':       { bg: '7c2d12', fg: 'ffffff' },
    'Alat Ukur':               { bg: '1e3a5f', fg: 'e0e7ff' },
    'Alat Solder & Rework':    { bg: '431407', fg: 'fed7aa' },
    'Kabel & Konektor':        { bg: '064e3b', fg: 'd1fae5' },
    'Power Supply':            { bg: '1e1b4b', fg: 'c7d2fe' },
    'Komponen Mekanik':        { bg: '374151', fg: 'f3f4f6' },
    'Alat Tangan & Aksesoris': { bg: '292524', fg: 'fef3c7' },
};

function getPlaceholder(produk) {
    const c = placeholderColors[produk.kategori] || { bg: '1e293b', fg: 'ffffff' };
    const label = encodeURIComponent(produk.nama.substring(0, 25));
    return `https://via.placeholder.com/400x300/${c.bg}/${c.fg}?text=${label}`;
}

async function downloadWithFallback(produk) {
    const urls = [produk.gambar_url, getPlaceholder(produk)];
    for (const url of urls) {
        if (!url) continue;
        try {
            const result = await downloadImage(url, produk.filename);
            console.log(`  ✓ Gambar OK: ${produk.filename}`);
            return result;
        } catch (e) {
            console.log(`  ✗ Gagal (${url.substring(0, 60)}...): ${e.message}`);
        }
    }
    return null;
}

async function query(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.query(sql, params, (err, result) => {
            if (err) reject(err);
            else resolve(result);
        });
    });
}

async function getCategoryMap() {
    const rows = await query('SELECT id, nama_kategori FROM categories');
    const map = {};
    rows.forEach(r => map[r.nama_kategori] = r.id);
    return map;
}

async function insertProduk(nama, deskripsi, harga, stok, categoryId, gambar) {
    const sql = 'INSERT INTO products (nama_produk, deskripsi, harga, stok, category_id, gambar) VALUES (?, ?, ?, ?, ?, ?)';
    const result = await query(sql, [nama, deskripsi, harga, stok, categoryId, gambar]);
    return result.insertId;
}

async function main() {
    console.log('=== SEED PRODUK KOMPONEN & ALAT ELEKTRONIK ===\n');
    console.log(`Total produk yang akan ditambahkan: ${produkBaru.length}\n`);

    const katMap = await getCategoryMap();
    console.log('Kategori tersedia:', Object.keys(katMap).join(', '), '\n');

    let berhasil = 0;
    let gagal = 0;

    for (let i = 0; i < produkBaru.length; i++) {
        const p = produkBaru[i];
        console.log(`[${i+1}/${produkBaru.length}] ${p.nama}`);

        const categoryId = katMap[p.kategori];
        if (!categoryId) {
            console.log(`  ✗ Kategori "${p.kategori}" tidak ditemukan di DB! Jalankan setup_categories.js dulu.\n`);
            gagal++;
            continue;
        }

        let gambarFile = null;
        try {
            gambarFile = await downloadWithFallback(p);
        } catch (e) {
            console.log(`  ! Error download: ${e.message}`);
        }

        try {
            const id = await insertProduk(p.nama, p.deskripsi, p.harga, p.stok, categoryId, gambarFile);
            console.log(`  ✓ Tersimpan di DB, ID: ${id}, Kategori: ${p.kategori}`);
            berhasil++;
        } catch (e) {
            console.log(`  ✗ Gagal simpan DB: ${e.message}`);
            gagal++;
        }

        console.log('');
    }

    console.log(`\n=== SELESAI ===`);
    console.log(`Berhasil: ${berhasil} produk`);
    console.log(`Gagal   : ${gagal} produk`);
    process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
