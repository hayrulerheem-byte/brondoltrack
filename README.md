# BrondolTrack – Penjejak Aktiviti Pekerja (Roller Cage Manual)

**Projek Inovasi AGR675 · UiTM Cawangan Melaka, Kampus Jasin · Kumpulan M3AT2406A**

Aplikasi web rakan lapangan untuk **kutipan buah gugur / biji lerai** menggunakan roller cage yang ditolak dengan tangan. Tiada motor, sensor, ESP32, Bluetooth atau jejak GPS.

Laman langsung: https://hayrulerheem-byte.github.io/brondoltrack/

## Apa yang boleh dibuat
- **Pekerja** — tambah, sunting dan padam pekerja. Setiap pekerja ada nama, ID (format seperti PKJ-001), dan jenis upah: kadar RM/kg atau upah harian (RM/hari).
- **Log harian** — tarikh, blok, hasil kutipan (kg), beg/tong, jam bekerja atau masa mula/tamat, serta nota.
- **Sesi lapangan (pilihan)** — pemasa ringkas. Log harian boleh diisi tanpa sesi.
- **Ringkasan mingguan** — hasil kutipan (kg), hari pekerja, purata kg/hari dan kg/jam bagi setiap pekerja.
- **Prestasi bulanan** — jumlah kg, hari bekerja, purata kg/hari dan kg/jam, kedudukan, serta carta ringkas.
- **Nilai hasil dan upah** — nilai hasil = kg × kadar MPOB (harga rujukan BTS di pintu kilang, bukan upah). Upah pekerja = (hari × upah harian) atau (kg × kadar upah), plus bonus pilihan.
- **Laporan PDF** — laporan bulanan hasil kutipan buah gugur, dalam Bahasa Melayu, untuk semua atau seorang pekerja.
- **Data** — disimpan dalam telefon (localStorage). Eksport CSV, sandaran/pulih JSON.

## Kadar MPOB (lalai, boleh diedit)
Kadar nilai hasil lalai berdasarkan **Harga Panduan BTS (FFB) MPOB, wilayah Selatan, Oktober 2026**, di pintu kilang: **RM 47.04 bagi setiap 1% OER × 19.50% OER = RM 917.28/tan = RM 0.91728/kg**.

Sumber rasmi: [Infografik MPOB FFB Reference Price by Region, October 2026](https://bepi.mpob.gov.my/images/infografik/Harga_Panduan_BTS_MPOB.png) (dipaparkan di [BEPI MPOB](https://bepi.mpob.gov.my/)).

Angka ini ialah harga rujukan jualan buah tandan segar, bukan kadar upah kutipan. Ia boleh dipinda pada skrin Info (Tetapan).

## Cara guna ringkas
1. Buka laman, atau fail `index.html`, dalam pelayar telefon (Chrome disyorkan).
2. Isi **Tetapan ladang** (nama ladang, blok, dan kadar MPOB jika perlu) pada skrin Info.
3. Tambah pekerja, atau tekan **Muat Data Pekerja** untuk memuatkan senarai pekerja dan rekod sedia ada.
4. Setiap hari, isi **Log** (hasil kutipan dalam kg) untuk setiap pekerja yang bekerja.
5. Semak skrin **Prestasi** untuk ringkasan minggu, bulan, upah, nilai hasil, dan muat turun laporan PDF.
6. Pasang ke skrin utama: menu pelayar ⋮ → *Tambah ke skrin utama*.

## Pasukan
- Muhammad Khairul Irham bin Mohd Nazim (2024430216)
- Afif Jazimin bin Abdul Rahman (2024213609)
- Emil Marzuqi bin Mazlan (2024297622)

Pensyarah: Puan Nur Wajihah Mohd Nawi

## Nota
Data tidak dihantar ke pelayan. Jika storan pelayar dipadam, rekod hilang — gunakan sandaran JSON atau eksport CSV. Laporan PDF dijana terus dalam pelayar (jsPDF), tanpa internet selepas fail pustaka dimuat sekali.
