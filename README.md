# BrondolTrack – Aplikasi Pengutip Brondolan Pintar (Prototaip)
**Projek Inovasi AGR675 · Pengutip brondolan jenis roller (roller cage + tong kutipan)**

## 1. Apa itu BrondolTrack?
Roller cage untuk mengutip brondolan sudah ada di pasaran, tetapi semuanya **manual** – ditolak dengan tangan dan tiada rekod hasil. BrondolTrack ialah aplikasi telefon (web app) yang menjadikan roller kumpulan kami **pintar**, dengan dua fungsi:

1. **Kawal roller** – mengawal roller bermotor melalui Bluetooth (BLE).
2. **Rekod kutipan** – merekod setiap sesi kutipan secara digital dan memaparkan papan pemuka.

Cadangan nama: **BrondolTrack** (dipilih), **SawitRoll Pintar**, **KutipPintar**.

## 2. Fungsi utama
### A. Skrin Kawal 🎮
- **Sambung (Bluetooth)** ke ESP32 pada roller (Web Bluetooth, Chrome Android).
- Butang besar **Hidup/Mati motor**.
- **Kelajuan roller** (slider 0–100%).
- **Arah putaran**: Hadapan / Undur (untuk lepaskan sangkutan pelepah/sampah).
- **Paras tong** (%) + **amaran TONG PENUH** (getaran telefon, motor berhenti automatik).
- **Bateri %**.
- **Berat brondolan masa nyata (kg)** daripada load cell.
- **Sesi Kutipan**: Mula → Tamat & Rekod; borang rekod diisi automatik (berat, masa, GPS).
- **Mod Demo / Simulasi** – berfungsi TANPA perkakasan (bateri susut, tong terisi, kiraan kg langsung). Sesuai untuk pembentangan menggunakan telefon sahaja.
- Log arahan BLE (untuk tunjuk protokol semasa demo).

### B. Skrin Rekod 📝
Setiap rekod: tarikh/masa, blok, peringkat ladang, nama pekerja, berat brondolan (kg), masa diambil (minit), lokasi GPS (pilihan), nota. Disimpan dalam telefon (localStorage) – boleh guna tanpa internet.

### C. Papan Pemuka 📈
- Jumlah kg **hari ini** dan **minggu ini (7 hari)**.
- Purata **kg per jam** (produktiviti).
- **Carta bar kutipan mengikut blok**.
- Jadual **prestasi pekerja** (kg & kg/jam).
- **Eksport CSV** (boleh dibuka di Excel / Google Sheets).
- 6 **rekod contoh** (bertanda CONTOH) – boleh dipadam dengan butang "Padam rekod contoh".

## 3. Bagaimana app ini menambah baik roller cage (poin kebaharuan untuk laporan)
1. **Daripada manual kepada bermotor & dikawal telefon** – kurang penat, kelajuan boleh disesuaikan ikut keadaan tanah (rata/berlumpur/berbukit).
2. **Fungsi undur** – melepaskan pelepah, rumput atau sampah yang tersangkut dalam sangkar tanpa perlu membongkok.
3. **Amaran tong penuh + henti automatik** – elak brondolan tumpah semula dan elak beban berlebihan pada motor.
4. **Timbangan terbina (load cell)** – berat brondolan diketahui terus di lapangan, tiada timbang berasingan.
5. **Rekod digital setiap sesi** – menggantikan buku log kertas; data mengikut blok, peringkat dan pekerja.
6. **Ukuran produktiviti (kg/jam)** – penyelia boleh menilai prestasi pekerja dan merancang tenaga kerja (berkait topik Pengurusan Buruh AGR675).
7. **Lokasi GPS** – kenal pasti blok yang banyak brondolan tercicir (tanda isu tuaian/penyelenggaraan).
8. **Eksport CSV** – data boleh dikongsi dengan pegawai pengembangan / pengurus ladang untuk perancangan (berkait Pemindahan Teknologi & Perancangan Program).
9. **Kos rendah & tanpa langganan** – app percuma, berjalan dalam pelayar, tiada pelayan; perkakasan guna ESP32 murah.
10. **Mod Demo** – latihan petani/pekerja boleh dibuat tanpa mesin sebenar.

## 4. Protokol BLE (untuk ESP32)
Nordic UART Service (NUS), mesej teks diakhiri `\n`:

| Item | UUID |
|---|---|
| Service | `6e400001-b5a3-f393-e0a9-e50e24dcca9e` |
| RX (telefon → ESP32, write) | `6e400002-b5a3-f393-e0a9-e50e24dcca9e` |
| TX (ESP32 → telefon, notify) | `6e400003-b5a3-f393-e0a9-e50e24dcca9e` |

- Arahan app → ESP32: `ON`, `OFF`, `SPD:0-100`, `DIR:F`, `DIR:R`, `TARE`, `STATUS`
- Data ESP32 → app (setiap 1 saat): `BAT:87`, `BIN:45`, `KG:3.42`, `FULL:1`, `MOTOR:ON`

Lakaran Arduino: `BrondolTrack_ESP32.ino` (nama peranti BLE "BrondolTrack"). Ciri keselamatan: motor berhenti bila sambungan putus atau tong penuh. **Belum diuji pada perkakasan sebenar** – nilai kalibrasi (load cell, jarak tong, voltan bateri) perlu dilaraskan.

## 5. Senarai komponen & anggaran harga (RM) – ANGGARAN SAHAJA
| Komponen | Anggaran (RM) | Sumber / catatan |
|---|---|---|
| ESP32 DevKit V1 | 15 – 30 | Rectronx (RM15–22, 2026); Einstronic RM29.90 |
| Pemacu motor BTS7960 43A | 25 – 31 | Einstronic RM25.00; iConTech RM24.90; GI Electronic RM30.40 |
| Load cell 50kg + modul HX711 | 10 – 25 | QQ Trading (load cell 50kg RM10); Littlecraft (RM3.90–12.90 setiap item) |
| Motor DC bergear 12V (cth. 60–100 rpm) | 40 – 90 | anggaran, belum disemak |
| Bateri 12V (7Ah SLA atau LiFePO4) | 40 – 120 | anggaran, belum disemak |
| Sensor ultrasonik kalis air JSN-SR04T | 15 – 30 | anggaran, belum disemak |
| Penukar buck 12V→5V, suis, fius, wayar, kotak kalis air | 20 – 40 | anggaran, belum disemak |
| **Jumlah elektronik (anggaran)** | **≈ RM165 – 365** | tidak termasuk roller cage & tong |

Harga diambil daripada laman kedai dalam talian Malaysia pada 23 Nov 2026 (Rectronx, Einstronic, iConTech, GI Electronic, QQ Trading, Littlecraft) dan boleh berubah. Item "belum disemak" ialah anggaran kasar – sila semak di Shopee/Lazada/Cytron sebelum dimasukkan dalam bahagian Kos laporan.

## 6. Cara guna
1. Buka `index.html` dalam **Chrome di Android** (untuk Bluetooth, mesti dari alamat **https://**).
2. Untuk demo tanpa perkakasan: skrin **Kawal** → hidupkan **Mod Demo / Simulasi** → tekan butang kuasa → **Mula Sesi** → **Tamat & Rekod**.
3. Pasang ke skrin utama: menu Chrome ⋮ → *Tambah ke skrin utama*.

## 7. Had prototaip
- **Web Bluetooth hanya di Chrome/Edge Android & desktop** – iPhone (Safari/Chrome iOS) tidak menyokong; guna Mod Demo atau app Bluefy di iPhone. Rekod & Papan Pemuka berfungsi di semua telefon.
- Bluetooth & GPS memerlukan laman **https://** (tidak berfungsi jika fail dibuka terus dari storan telefon).
- Data disimpan dalam pelayar telefon itu sahaja (tiada pelayan/awan); padam data pelayar = padam rekod. Eksport CSV untuk sandaran.
- Mod Demo mempercepat kadar kutipan supaya tong penuh dalam ~1 minit untuk pembentangan – bukan data sebenar.
- Lakaran ESP32 belum dikompil/diuji pada perkakasan.
