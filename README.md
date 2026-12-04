# BrondolTrack – Satu Laman untuk Estet dan Pekebun Kecil (Roller Cage Manual)

**Projek Inovasi AGR675 · UiTM Cawangan Melaka, Kampus Jasin · Kumpulan M3AT2406A**

Satu laman web untuk **kutipan buah gugur / biji lerai** menggunakan roller cage yang ditolak dengan tangan, untuk **ladang/estet** dan **pekebun kecil** di Malaysia. Tiada motor, sensor, ESP32, Bluetooth atau jejak GPS. Boleh dipasang ke skrin utama dan berfungsi tanpa internet selepas dibuka sekali.

## Laman utama dan dua mod
Laman utama memperkenalkan roller cage manual (manfaat, cara kerja, foto prototaip dan lakaran), kemudian pengguna memilih:

- **Saya Pekebun Kecil**: rekod kebun yang ringkas dengan butang besar.
- **Saya Pengurus Estet**: penjejak pekerja penuh (seperti di bawah).

Pilihan diingati dalam telefon. Butang **🏠 Utama** di atas membolehkan pengguna menukar mod bila-bila masa. Pautan terus: `#pekebun`, `#estet`, `#utama`.

### Mod Pekebun Kecil
- **Rekod**: tarikh, buah gugur dikutip (kg) dengan butang +1/+5/+10, BTS dijual (kg, pilihan), siapa yang kutip (sendiri / keluarga / pekerja upahan dengan upah RM), jam, catatan.
- **Bulan Ini**: jumlah kg, hari, jam, pendapatan, carta harian dan carta 6 bulan, dan **PDF satu muka surat "Rekod Hasil Bulanan Pekebun Kecil"**.
- **Kebun**: nama kebun, pemilik, luas (ekar atau hektar), kampung, daerah, negeri, no. lesen MPOB (pilihan), dan harga jualan RM/tan. Harga lalai ialah rujukan MPOB Oktober 2026, wilayah Selatan (RM 917.28/tan), boleh diubah.
- **Bantuan**: anggaran tambahan pendapatan, cara guna roller cage, dan pautan ke MPOB (Pegawai TUNAS dan Bahagian Pengembangan Pekebun Kecil), RISDA, FELCRA dan FELDA.
- Data kebun awal (**Kebun Pak Hamid**, 4 ekar, Rengit, Batu Pahat, Johor, Jun hingga November 2026) disediakan sebagai model supaya skrin tidak kosong. Ia **bukan data kebun sebenar**. Tekan **Mula dengan data saya** untuk memadam dan guna data sendiri, atau **Muat Data Kebun** untuk memuatkannya semula.

#### Sumber dan anggaran bagi mod Pekebun Kecil
- Buah gugur tidak dikutip kira-kira **3%–5% daripada berat tandan**; roller picker MPOB mengurangkan sakit belakang dan menghasilkan buah bebas sampah: [MPOB TT No. 419](https://palmoilis.mpob.gov.my/publications/TOT/TT-419.pdf).
- Hasil BTS pekebun kecil persendirian (tan/ha/tahun, tinjauan 2023/24): Perak 20, Melaka 18, Selangor/Kedah/Kelantan 17, Johor 13; purata 14.95. Data Buku Rekod Kebun MPOB: 14.42–17.01 tan/ha/tahun. Sumber: PNB Research Institute (2025), *The Realities and Prospects of Sustainability among Oil Palm Smallholders in Malaysia*, https://pnbri.com.my/sites/default/files/2025-09/PALMA%20Report%20(FINAL)_2.pdf
- Harga rujukan: [Infografik MPOB Harga Panduan BTS, Oktober 2026](https://bepi.mpob.gov.my/images/infografik/Harga_Panduan_BTS_MPOB.png).
- Anggaran tambahan = luas (ha) × hasil negeri × 3%–5% × harga. Bagi 4 ekar (1.62 ha) di Johor: kira-kira 631–1,052 kg buah gugur setahun, atau RM 48–80 sebulan. Ini **anggaran**, bukan ukuran prestasi prototaip kami.
- Pekebun kecil sawit: pemilik kurang daripada 40.46 ha (100 ekar).

## Mod Estet (penjejak pekerja)

Laman langsung: https://hayrulerheem-byte.github.io/brondoltrack/

### Apa yang boleh dibuat
- **Pekerja** — tambah, sunting dan padam pekerja. Setiap pekerja ada nama, ID (format seperti PKJ-001), dan jenis upah: kadar RM/kg atau upah harian (RM/hari).
- **Log harian** — tarikh, blok, hasil kutipan (kg), beg/tong, jam bekerja atau masa mula/tamat, serta nota.
- **Sesi lapangan (pilihan)** — pemasa ringkas. Log harian boleh diisi tanpa sesi.
- **Ringkasan mingguan** — hasil kutipan (kg), hari pekerja, purata kg/hari dan kg/jam bagi setiap pekerja.
- **Prestasi bulanan** — jumlah kg, hari bekerja, purata kg/hari dan kg/jam, kedudukan, serta carta ringkas.
- **Nilai hasil dan upah** — nilai hasil = kg × kadar MPOB (harga rujukan BTS di pintu kilang, bukan upah). Upah pekerja = (hari × upah harian) atau (kg × kadar upah), plus bonus pilihan.
- **Laporan PDF** — laporan bulanan hasil kutipan buah gugur, dalam Bahasa Melayu, untuk semua atau seorang pekerja.
- **Data** — disimpan dalam telefon (localStorage). Eksport CSV, sandaran/pulih JSON.

### Kadar MPOB (lalai, boleh diedit)
Kadar nilai hasil lalai berdasarkan **Harga Panduan BTS (FFB) MPOB, wilayah Selatan, Oktober 2026**, di pintu kilang: **RM 47.04 bagi setiap 1% OER × 19.50% OER = RM 917.28/tan = RM 0.91728/kg**.

Sumber rasmi: [Infografik MPOB FFB Reference Price by Region, October 2026](https://bepi.mpob.gov.my/images/infografik/Harga_Panduan_BTS_MPOB.png) (dipaparkan di [BEPI MPOB](https://bepi.mpob.gov.my/)).

Angka ini ialah harga rujukan jualan buah tandan segar, bukan kadar upah kutipan. Ia boleh dipinda pada skrin Info (Tetapan).

### Cara guna ringkas
1. Buka laman dan pilih **Saya Pengurus Estet**.
2. Isi **Tetapan ladang** (nama ladang, blok, luas kawasan dalam hektar, nisbah ha/orang, dan kadar MPOB jika perlu) pada skrin Info. Kotak panduan akan kira bilangan pekerja diperlukan (luas ÷ nisbah).
3. Tambah pekerja, atau tekan **Muat Data Pekerja** untuk memuatkan 2 pengutip Peringkat 2 dan rekod sedia ada.
4. Setiap hari, isi **Log** (hasil kutipan dalam kg) untuk setiap pekerja yang bekerja.
5. Semak skrin **Prestasi** untuk ringkasan minggu, bulan, upah, nilai hasil, dan muat turun laporan PDF.
6. Pasang ke skrin utama: menu pelayar ⋮ → *Tambah ke skrin utama*.


### Panduan bilangan pekerja dan luas (lalai)
Data lalai mengikuti amalan ladang Malaysia, bukan angka rekaan:

- **Ladang Sri Jasin Sawit, Peringkat 2, Blok 7B**, Jasin, Melaka. Blok utama **28 ha**; kawasan kerja Peringkat 2 (Blok 7A, 7B, 8A, 8B) **112 ha**.
- **Nisbah keseluruhan ladang:** 10 ha/orang (nisbah ideal MPOB). Kerajaan menetapkan 8 ha/orang untuk pengambilan pekerja asing. Sumber: Azman et al., *Oil Palm Industry Economic Journal* Vol. 15 No. 2 (2015), https://palmoilis.mpob.gov.my/publications/OPIEJ/opiejv15n2-azman.pdf
- **Penuai dan pengutip:** kira-kira 26–28 ha/orang (25.81 ha/orang seluruh Malaysia dan 27.69 ha/orang di Semenanjung pada 2014, kertas yang sama).
- **Kumpulan tuai:** sekurang-kurangnya 1 penuai dan 1 pengutip (estet besar, kertas yang sama). Jadual MPOB bagi satu pasukan evakuasi BTS: 4 penuai, 2 penyusunan pelepah, 1 operator mesin, 1 pengutip buah gugur. Sesetengah estet komersial menggunakan 4 pengutip dalam satu kumpulan (Yusoff et al., 2019, https://journal.ump.edu.my/ijets/article/download/2909/644).
- **Hasil kutipan sehari:** kutipan manual 200–250 kg/pekerja/hari (Abd Rahim et al., 2018, dalam Mohd Ramdhan et al., *Journal of Oil Palm Research*, 2020, https://jopr.mpob.gov.my/wp-content/uploads/2021/03/JOPR-Vol-331-March-2021-dragged-1.pdf; juga Abd Rahim et al., *Oil Palm Bulletin* 61, 2010, https://palmoilis.mpob.gov.my/publications/OPB/opb61-Rahim.pdf). Roller manual MPOB (TT No. 419): 30–60 kg/jam, bergantung keadaan tanah, https://palmoilis.mpob.gov.my/publications/TOT/TT-419.pdf. Mesin sedutan MK III (TT No. 505, 3 pekerja): 1 200–1 500 kg/hari, https://palmoilis.mpob.gov.my/publications/TOT/TT-505.pdf.
- **Buah gugur** dianggarkan 3%–5% daripada berat tandan (TT No. 419). Hasil BTS ladang Melaka sekitar 1.32–1.67 tan/ha pada November 2024–2025 (MPOB BEPI, https://bepi.mpob.gov.my/images/Yield/Yield-2025/Homepage%20FFB%20Yield%2012%20(Jan-Dec).pdf). Bagi 112 ha, ini memberi kira-kira 7–9 tan buah gugur sebulan, jadi 2 pengutip pada ~150–180 kg/hari adalah selari dengan buah yang ada dan hampir dengan kadar manual yang dilaporkan.
- **Upah:** tiada kadar rasmi MPOB (RM/kg) yang semasa untuk pengutip buah gugur. Anggapan lama (RM 50/hari atau RM 2.50/beg 20 kg dalam kertas 2020) sudah di bawah gaji minimum. **Gaji minimum Malaysia ialah RM 1,700 sebulan** mulai 1 Februari 2025 (majikan 5 pekerja atau lebih; semua majikan mulai 1 Ogos 2025), atau RM 65.38/hari bagi minggu 6 hari. Pekerja upah ikut kg/tugas mesti juga menerima sekurang-kurangnya RM 1,700 sebulan. Sumber: Perintah Gaji Minimum 2024 [P.U.(A) 376], https://gajiminimum.mohr.gov.my/ dan https://gajiminimum.mohr.gov.my/wp-content/uploads/PUA%20376.pdf. Data lalai menggunakan upah harian RM 75–80 (melebihi minimum).

Pada skrin Info (mod Estet), isikan luas dan nisbah; kotak hijau akan kira **pekerja diperlukan** (luas ÷ ha/orang).

## Pasukan
- Muhammad Khairul Irham bin Mohd Nazim (2024430216)
- Afif Jazimin bin Abdul Rahman (2024213609)
- Emil Marzuqi bin Mazlan (2024297622)

Pensyarah: Puan Nur Wajihah Mohd Nawi

## Nota
Data tidak dihantar ke pelayan. Jika storan pelayar dipadam, rekod hilang — gunakan sandaran JSON atau eksport CSV. Laporan PDF dijana terus dalam pelayar (jsPDF), tanpa internet selepas fail pustaka dimuat sekali.
