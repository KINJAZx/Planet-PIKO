# Master prompt: penempatan objek Planet Piko

Dokumen ini melengkapi [MASTER-PROMPT.md](MASTER-PROMPT.md). Isinya khusus posisi, kemiringan dan kontak objek dengan tanah. Kerjakan bagian 3 secara berurutan. Pekerjaan selesai bila semua kriteria di bagian 5 terpenuhi.

## 1. Tugas

Bertindak sebagai environment artist dan developer Three.js. Rapikan penempatan semua objek di planet sehingga setiap benda menapak di tanah, tegak lurus terhadap permukaan di tempatnya berdiri, tidak menindih jalan, dan tersusun dengan pola yang jelas.

**Jangan diubah:** bentuk model, warna, tekstur, cahaya, UI, alur permainan, teka-teki, kecepatan mobil dan setir manual. Jumlah perintah gambar tidak boleh naik lebih dari 10%.

## 2. Masalah yang terlihat dan penyebabnya

Jari-jari planet hanya 32 m. Tanah turun 0,25 m pada jarak 4 m, 0,57 m pada 6 m, dan 0,78 m pada 7 m dari titik singgung.

| Gambar                    | Yang terlihat                                                                                                                                         | Penyebab di kode                                                                                                                                                                                                          |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Bukit Bintang          | Komidi putar menutup separuh jalan dan menggantung di tepinya. Ubin plaza bertabrakan dengan ubin jalan. Ada segitiga pasir dan batu tepi yang lepas. | Pusat komidi putar 3,7 m dari tengah jalan, padahal jari-jarinya 2,4 m dan setengah lebar jalan 2,5 m. Plaza memakai pola ubin lurus dengan arah berbeda dari jalan. Batu tepi dan pagar berhenti sebelum saling bertemu. |
| 2. Arcade                 | Mesin berdiri miring di tengah jalan. Pemain melihat punggungnya yang kosong.                                                                         | Arcade ditaruh 4,5 m di depan titik parkir, tepat di garis tengah jalan (jarak ke jalan 0 m).                                                                                                                             |
| 3. Bengkel Bebek          | Lantai bengkel menggantung di atas rumput. Bebek melayang di tepi plaza.                                                                              | Bangunan memakai bidang datar titik parkir, bukan bidang tanah di bawah bangunan. Ujung terjauhnya sekitar 0,6 m di atas tanah.                                                                                           |
| 4. Pasar Kaset            | Papan A, B, C menindih batu tepi. Cincin kuning dan ubin putihnya tembus lantai. Batu tepi tinggi, miring dan renggang.                               | Cincin dan papan datar di atas plaza yang melengkung. Semua batu tepi memakai arah tegak pusat plaza.                                                                                                                     |
| 5. Jalan ke Bukit Bintang | Pagar menabrak komidi putar. Tiang lampu miring dan dasarnya di atas tanah.                                                                           | Pagar tidak mengenal area bangunan. Tiang 3 m dari tengah jalan tetapi memakai arah tegak garis tengah jalan.                                                                                                             |

## 3. Aturan penempatan

### 3.1 Satu aturan dasar

1. Setiap benda memakai arah tegak dan tinggi tanah di titiknya sendiri, bukan milik titik parkir atau garis tengah jalan.
2. Benda datar yang lebih lebar dari 1 m dan menempel di tanah (plaza, halaman, cincin parkir) dibentuk mengikuti lengkung planet.
3. Bangunan berlantai datar berdiri di atas fondasi batu. Sisi atas fondasi rata, sisi bawahnya masuk ke tanah di semua sudut.
4. Pengecualian: jembatan tetap datar melintang karena memang konstruksi kayu di atas air.

### 3.2 Tata letak empat lokasi

Pola yang sama dipakai di semua lokasi: **jalan → plaza bundar → halaman → bangunan menghadap plaza.** Bangunan berada di sisi luar tikungan, pada garis bagi antara dua ruas jalan, sehingga tidak ada jalan yang tertutup dan bagian depannya terlihat saat mobil datang.

| Lokasi        | Arah dari jalur maju | Jarak pusat bangunan ke pusat plaza | Benda di halaman                                |
| ------------- | -------------------: | ----------------------------------: | ----------------------------------------------- |
| Bengkel Bebek |        106° ke kanan |                               7,2 m | Tiga bebek sebaris, jarak sama, menghadap plaza |
| Pasar Kaset   |         121° ke kiri |                               7,2 m | Papan A, B, C sebaris, jarak sama               |
| Bukit Bintang |        108° ke kanan |                               6,3 m | Bebas                                           |
| Arcade        |         112° ke kiri |                               6,0 m | Lampu kecil dua baris menuju mesin              |

- Jarak tepi halaman ke tengah jalan minimal 2,7 m. Halaman tidak menyentuh teluk atau jalan setapak.
- Halaman berubin, selebar bangunan ditambah sedikit ruang, menyambung mulus dari bawah plaza sampai belakang bangunan.

### 3.3 Plaza, jalan dan batu tepi

- Plaza memakai pola ubin melingkar dengan jumlah ubin bulat di tiap lingkaran, sehingga tidak ada sambungan. Di tengahnya satu batu bundar, di pinggirnya satu lingkaran batu pembatas berwarna lebih terang. Batu pembatas ini juga melintasi mulut jalan sebagai ambang yang rapi.
- Batu tepi rendah (0,12 sampai 0,16 m di atas plaza), sama tinggi, rapat, masing-masing tegak di titiknya. Terbuka hanya di mulut jalan, jalan setapak dan halaman.
- Pagar kayu berjalan terus sampai bertemu batu tepi. Tidak ada celah pasir. Pagar tidak masuk ke plaza, halaman, jalan lain, atau jalan setapak.
- Cincin parkir rata dan mengikuti lengkung plaza. Ubin putih yang tembus lantai diganti empat penanda tipis pada cincin.

### 3.4 Benda kecil dan tanaman

- Tiang lampu tegak di titiknya, dasarnya masuk tanah, berjarak tetap, dan tidak berdiri di dalam halaman.
- Tiang gerbang awal masuk ke tanah.
- Tidak ada pohon, semak, batu atau rumput di dalam halaman. Pohon berjarak minimal 1,1 m dari tepinya.

### 3.5 Penyesuaian permainan

- Batas tabrakan mengikuti posisi bangunan yang baru. Mobil bisa melewati semua plaza tanpa terhalang.
- Kamera teka-teki ikut berpindah bersama bangunan, dengan jarak dan sudut yang sama seperti sebelumnya. Tiga bebek, papan dan kursi bulan tetap terlihat utuh di desktop dan HP.
- Saat mobil berhenti di sebuah lokasi, kamera berputar pelan ke arah bangunan. Saat mobil jalan lagi, kamera kembali ke belakang mobil. Setir tetap manual.
- Titik parkir, rute, panah, tempat penyimpanan progres dan jarak pemicu lokasi tidak berubah.

## 4. Urutan kerja

1. Simpan cadangan, lalu foto keempat lokasi dari empat sisi sebagai pembanding.
2. Hitung area bangunan di satu tempat (`game/field.ts`) supaya rumput, tanaman, pagar, tabrakan dan kamera memakai data yang sama.
3. Bentuk plaza, halaman dan fondasi.
4. Pindahkan bangunan dan benda halaman, lalu pagar, batu tepi dan lampu.
5. Sesuaikan kamera dan tabrakan.
6. Foto ulang dari sisi yang sama dan dari kelima sudut gambar pengguna. Perbaiki yang masih salah.

## 5. Kriteria selesai

- [x] Celah antara dasar bangunan dan tanah 0 m di semua sudut, diukur dari geometri.
- [x] Bangunan tegak: selisih arah tegaknya dengan arah tanah di bawahnya 0°.
- [x] Jarak setiap halaman ke tengah jalan minimal 2,7 m.
- [x] Tidak ada tiang pagar di dalam plaza, halaman, jalan lain atau jalan setapak.
- [x] Mobil bisa mengitari seluruh jalan tanpa menabrak.
- [x] Kelima sudut dari gambar pengguna difoto ulang dan diperiksa.
- [x] Teka-teki dan mesin capit terlihat benar di desktop dan HP.
- [x] Tes logika, tes permainan penuh, mode ringan, tes API dan build lulus.

## 6. Hasil pemeriksaan (25 Desember 2026)

- Fondasi diuji di sembilan titik per bangunan: sisi bawahnya lebih dari 0,3 m di bawah tanah, sisi atasnya di atas halaman.
- 1.458 tiang pagar dan batu tepi diperiksa selama satu putaran. Semua kakinya minimal 0,18 m di dalam tanah, kemiringan terbesar 0,9°, dan tidak ada yang berdiri di jalan. Tiang di tepi teluk tidak ikut dihitung karena tanahnya menurun ke air.
- Satu putaran penuh ditempuh 20,5 detik tanpa tabrakan. Laju terendah 9,9 dari puncak 10,5.
- Perintah gambar 128, sebelumnya 133.
- Kecepatan sama dengan versi sebelumnya. Tiga kali bergantian di Mac yang sedang terbebani berat, ukuran HP, grafis tinggi: lama 26 sampai 27 fps, baru 27 sampai 28 fps.
- HP asli belum dicoba. Tampilan HP diperiksa di Chrome dengan ukuran layar HP.
