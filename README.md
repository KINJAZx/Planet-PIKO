<div align="center">

<a href="https://planet-piko.vercel.app"><img src="docs/gambar/planet.webp" alt="Planet Piko berputar" width="100%"></a>

# Planet Piko · Satu Koin Lagi

**Setir mobil kuning Piko mengelilingi planet mungil, temukan tiga barang yang hilang,<br>lalu mainkan mesin capit yang menyimpan sepucuk surat.**

[![Main sekarang](https://img.shields.io/badge/MAIN_SEKARANG-planet--piko.vercel.app-e23d28?style=for-the-badge)](https://planet-piko.vercel.app)

![Next.js](https://img.shields.io/badge/Next.js-16-111?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-0.188-111?logo=threedotjs)
![Blender](https://img.shields.io/badge/Blender-5.2-e87d0d?logo=blender&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169e1?logo=postgresql&logoColor=white)

</div>

## Keliling planet

<img src="docs/gambar/keliling.webp" alt="Mobil Piko melewati jembatan, bengkel, pasar, dan komidi putar" width="100%">

Rekaman langsung dari game. Rumput, air, langit, bayangan, dan cahayanya digambar saat itu juga oleh GPU pemain.

## Semua model 3D

Klik gambar mana pun untuk membuka modelnya di GitHub, lalu geser untuk memutarnya sendiri.

<table>
<tr>
<td align="center" width="25%"><a href="docs/3d/car.stl"><img src="docs/gambar/3d-car.webp" alt="Mobil dan Piko berputar"></a><br><b>Mobil dan Piko</b></td>
<td align="center" width="25%"><a href="docs/3d/garage.stl"><img src="docs/gambar/3d-garage.webp" alt="Bengkel Bebek berputar"></a><br><b>Bengkel Bebek</b></td>
<td align="center" width="25%"><a href="docs/3d/market.stl"><img src="docs/gambar/3d-market.webp" alt="Pasar Kaset berputar"></a><br><b>Pasar Kaset</b></td>
<td align="center" width="25%"><a href="docs/3d/carousel.stl"><img src="docs/gambar/3d-carousel.webp" alt="Komidi putar berputar"></a><br><b>Komidi putar</b></td>
</tr>
<tr>
<td align="center"><a href="docs/3d/arcade.stl"><img src="docs/gambar/3d-arcade.webp" alt="Mesin capit berputar"></a><br><b>Mesin capit</b></td>
<td align="center"><a href="docs/3d/tower.stl"><img src="docs/gambar/3d-tower.webp" alt="Mercusuar berputar"></a><br><b>Mercusuar</b></td>
<td align="center"><a href="docs/3d/duck.stl"><img src="docs/gambar/3d-duck.webp" alt="Bebek berputar"></a><br><b>Bebek</b></td>
<td align="center"><a href="docs/3d/balloon.stl"><img src="docs/gambar/3d-balloon.webp" alt="Balon udara berputar"></a><br><b>Balon udara</b></td>
</tr>
</table>

Berkas STL di `docs/3d` hanya untuk dilihat, tanpa warna dan tekstur. Versi aslinya ada di [`public/models`](public/models) (GLB untuk game) dan [`art/renders`](art/renders) (GLB penuh dan proyek Blender).

## Perjalanannya

<table>
<tr>
<td width="50%"><img src="docs/gambar/lokasi-jembatan.webp" alt="Jembatan menuju Bengkel Bebek"><br><b>1. Bengkel Bebek.</b> Seberangi jembatan dan cari bebek yang antenanya terlalu niat.</td>
<td width="50%"><img src="docs/gambar/lokasi-pasar.webp" alt="Pasar Kaset"><br><b>2. Pasar Kaset.</b> Bunyikan klakson sekali buat memanggil penjaganya.</td>
</tr>
<tr>
<td><img src="docs/gambar/lokasi-bukit.webp" alt="Komidi putar di Bukit Bintang"><br><b>3. Bukit Bintang.</b> Hentikan komidi putar tepat di kursi bulan sabit.</td>
<td><img src="docs/gambar/mesin-capit.webp" alt="Bermain mesin capit"><br><b>4. Arcade.</b> Bidik, tekan Capit!, lalu buka amplopnya.</td>
</tr>
</table>

### Di HP

<p align="center">
<img src="docs/gambar/hp-pembuka.webp" alt="Layar pembuka di HP" width="30%">
<img src="docs/gambar/hp-setir.webp" alt="Setir dan gas di HP" width="30%">
<img src="docs/gambar/hp-capit.webp" alt="Mesin capit di HP" width="30%">
</p>

## Cara main

| Aksi              | Komputer                             | HP           |
| ----------------- | ------------------------------------ | ------------ |
| Maju, rem, mundur | <kbd>W</kbd> <kbd>S</kbd> atau panah | Tombol panah |
| Belok             | <kbd>A</kbd> <kbd>D</kbd> atau panah | Geser setir  |
| Lebih cepat       | <kbd>Shift</kbd>                     |              |
| Klakson           | <kbd>H</kbd>                         | Tombol toa   |
| Masuk ke lokasi   | <kbd>E</kbd>                         | Tombol merah |
| Kembali ke jalan  | <kbd>R</kbd>                         | Lewat menu   |

Mobil tidak pernah berbelok sendiri. Kalau tersesat, ikuti panah kuning. Menu juga punya gas otomatis, antar ke lokasi, mode ringan, dan pengurangan gerak.

## Cara dunianya dibuat

1. Kode Python di [`art`](art) membentuk model, tanaman, dan awan.
2. Blender menghitung bayangan halus dan merender tekstur. Hasil aslinya ada di [`art/renders`](art/renders).
3. Skrip di [`scripts`](scripts) mengompres model (meshopt) dan tekstur (WebP) ke [`public`](public).
4. Three.js dan shader di [`game`](game) menggambar dunianya di GPU pemain.

- **Model:** semua bangunan, mobil, dan Piko dibentuk lewat kode Python di Blender, jadi bisa dibuat ulang kapan saja.
- **Planet:** jari-jarinya 32 m. Rumput per helai, angin, riak air, kaustik, dan bulu Piko dihitung oleh shader.
- **Penempatan:** tiap bangunan punya halaman dan fondasi yang mengikuti lengkung planet. Aturannya ada di [master prompt penempatan](MASTER-PROMPT-PENEMPATAN.md).
- **Ringan:** sekitar 7 MB untuk kunjungan pertama. Pada layar ukuran HP di Chrome (Apple M1), game memakai 128 perintah gambar dengan median 16,7 ms per frame. Rinciannya ada di [catatan QA](review/QA.md).

## Isi repo

| Folder                         | Isi                                                  |
| ------------------------------ | ---------------------------------------------------- |
| `app`, `components`            | Halaman, antarmuka, dan surat                        |
| `game`                         | Mesin 3D: planet, mobil, kamera, shader, suara       |
| `lib`, `db`, `scripts`         | Server jawaban, skema database, perintah pemilik     |
| `public`                       | Model dan tekstur yang dipakai game                  |
| `art`                          | Kode pembuat aset, proyek Blender, hasil render asli |
| `docs`, `review`, `references` | Panduan, gambar README, catatan QA, dan gambar acuan |
| `tests`                        | Tes logika, permainan penuh, mode ringan, dan API    |

## Jalankan di komputer sendiri

Perlu Node.js 22.18 atau lebih baru.

```bash
git clone https://github.com/KINJAZx/Planet-PIKO.git
cd Planet-PIKO
npm ci
npm run dev
```

Buka http://127.0.0.1:3000. Mode ini berjalan sebagai demo tanpa database, dan jawabannya tidak dikirim ke mana pun.

Untuk mengganti isi surat, memasang online, membaca jawaban, atau merender ulang aset, baca [panduan lengkap](docs/PANDUAN.md).

<div align="center">

**[Main Planet Piko](https://planet-piko.vercel.app)**

</div>
