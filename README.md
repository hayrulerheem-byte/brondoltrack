# BrondolTrack – Penjejak Aktiviti Pekerja (Roller Cage Manual)

**Projek Inovasi AGR675 · UiTM Cawangan Melaka, Kampus Jasin · Kumpulan M3AT2406A**

Aplikasi web rakan lapangan untuk **pengutip brondolan jenis roller cage yang digunakan secara manual** (ditolak dengan tangan). Tiada motor, sensor, ESP32 atau Bluetooth.

Laman langsung: https://hayrulerheem-byte.github.io/brondoltrack/

## Apa yang boleh dibuat
- **Pekerja** — tambah, sunting dan padam pekerja. Setiap pekerja ada nama, ID, dan jenis upah: kadar RM/kg atau upah harian (RM/hari).
- **Log harian** — tarikh, blok, kg brondolan, beg/tong, jam bekerja atau masa mula/tamat, serta nota.
- **Sesi lapangan (pilihan)** — pemasa dan jejak GPS (jarak dan lokasi). Log masih boleh diisi tanpa sesi.
- **Ringkasan mingguan** — jumlah kg, hari pekerja, purata kg/hari dan kg/jam bagi setiap pekerja.
- **Prestasi bulanan** — jumlah kg, hari bekerja, purata kg/hari dan kg/jam, kedudukan, serta carta ringkas.
- **Pengiraan gaji** — (kg × kadar) atau (hari × upah harian), plus bonus pilihan, dalam jadual bulanan.
- **Laporan PDF** — laporan gaya audit ladang dalam Bahasa Melayu, boleh ditapis untuk seorang pekerja atau semua pekerja.
- **Data** — disimpan dalam telefon (localStorage). Eksport CSV, sandaran/pulih JSON.

## Cara guna ringkas
1. Buka laman, atau fail `index.html`, dalam pelayar telefon (Chrome disyorkan).
2. Isi **Tetapan ladang** (nama ladang dan blok) pada skrin Info — ini akan keluar pada pengepala PDF.
3. Tambah pekerja pada skrin **Pekerja**.
4. Setiap hari, isi **Log** untuk setiap pekerja yang bekerja.
5. Semak skrin **Prestasi** untuk ringkasan minggu, bulan, gaji, dan muat turun laporan PDF.
6. Pasang ke skrin utama: menu pelayar ⋮ → *Tambah ke skrin utama*.

## Pasukan
- Muhammad Khairul Irham bin Mohd Nazim (2024430216)
- Afif Jazimin bin Abdul Rahman (2024213609)
- Emil Marzuqi bin Mazlan (2024297622)

Pensyarah: Puan Nur Wajihah Mohd Nawi

## Nota
Data tidak dihantar ke pelayan. Jika storan pelayar dipadam, rekod hilang — gunakan sandaran JSON atau eksport CSV. Laporan PDF dijana terus dalam pelayar (jsPDF), tanpa internet selepas fail pustaka dimuat sekali.
