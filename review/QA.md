# Hasil pemeriksaan Planet Piko

## Adegan uji

![Mulai](cover.jpg)

![Berkendara di dekat jembatan](ride.jpg)

![Pencarian di bengkel](garage.jpg)

![Membidik hadiah](claw.jpg)

Lihat juga [pembuka portrait](portrait.jpg), [kontrol sentuh](phone.jpg), [bengkel portrait](phoneGarage.jpg), dan [surat demo](letter.jpg). Gambar berasal dari sesi demo fiktif. Referensi di folder references adalah ilustrasi arah seni, terpisah dari hasil browser.

## Hasil pengujian

- Semua model dibangun ulang dengan Blender 5.2.6 dan oklusi ambien di-bake dengan Cycles/OptiX di RTX 5060 Ti. Pengecualian: antena bebek dan kabinet arcade, termasuk gambar menunya, dibuat ulang di CPU Mac (Blender 5.2.3) karena koneksi server putus. Sepuluh file GLB berukuran total sekitar 5 MB setelah kompresi meshopt.
- Chrome desktop dengan viewport 1056 × 650. Jalan dari garasi menuju bengkel menggunakan W dan A/D mengikuti panah, tebakan tuas, klakson pasar, kursi bulan, dua sumbu capit, amplop, simulasi jawaban dan main ulang berhasil. Untuk mempersingkat tes, perpindahan setelah bengkel memakai bantuan antar ke lokasi. Jalur bantuan bidik dan jalur bidik manual diuji terpisah.
- Chrome dengan emulasi sentuh 360 × 800. Pengujian sengaja membatalkan pemuatan car.glb untuk memicu mode ringan. Tiga tujuan diambil dengan urutan berbeda, mesin capit dan surat bisa dibuka. Selesai tanpa membalas dan jalan pintas ke surat tidak memicu POST balasan.
- Dua belas tes logika menguji setir manual, laju, keliling globe, waypoint, inventaris, jangkauan hadiah, batas rumput, jalan dan teluk, serta halaman dan fondasi bangunan. Build, lint, TypeScript serta tes API produksi dengan basis data uji terpisah berhasil. Tes API mencakup origin, sesi, cookie, pencabutan akses, input tidak valid, dua kiriman bersamaan dan status sudah menjawab. Data penerima asli tidak dipakai.
- Sesudah inspeksi visual, panduan arah dipindahkan dari kepala pengemudi, pencahayaan rumput dikurangi dan apron ditambahkan di persimpangan. Kamera puzzle dan posisi bebek disesuaikan untuk mengatasi daun serta ban yang menghalangi pandangan. Panel bidik dipindahkan ke samping pada desktop.

## Angka performa dan batas pengujian

[Pengukuran terbaru](metrics.json) berasal dari Chrome di Apple M1, ukuran 390 × 844, sekitar lima detik setelah mendarat, mobil diam. Statistik dari requestAnimationFrame dan renderer.info pada build dev.

| Ukuran       | Planet baru | Setelah diringankan |
| ------------ | ----------: | ------------------: |
| Segitiga     |     954.517 |             667.329 |
| Draw call    |         307 |                 128 |
| Median frame |     16,7 ms |             16,7 ms |
| P95 frame    |     33,4 ms |             33,4 ms |

Kedua angka mencakup bayangan, bloom dan grading. Beban Mac saat kedua pengukuran tidak sama, jadi p95 hanya petunjuk.

Perbandingan build produksi lama dan baru di Mac yang sama, ukuran HP, grafis tinggi (780 × 1688), beban Mac tinggi dan berubah-ubah:

| Ukuran                    |             Lama |             Baru |
| ------------------------- | ---------------: | ---------------: |
| Menyetir 7 detik          | 36 sampai 44 fps | 52 sampai 55 fps |
| Waktu GPU di dekat arcade |  22 sampai 24 ms |  15 sampai 20 ms |
| Unduhan model (gzip)      |           2,3 MB |           2,3 MB |

- Tangkapan layar di tiga titik jalan berbeda rata-rata 0,3 sampai 0,4 dari 255. Bengkel, pasar, komidi putar dan mesin capit dibandingkan dengan mata.
- Yang diubah: potongan model digabung, objek di balik cakrawala dan di luar layar tidak digambar, rumput jauh memakai lebih sedikit segitiga, bloom tidak lagi menulis ulang buffer MSAA, tekstur di-decode di luar thread utama, dan shader disiapkan saat layar pembuka (versi baru: tidak ada shader baru selama satu putaran planet).
- Mode Otomatis kini hanya mengubah ketajaman (0,85 sampai 2 piksel per titik). Bayangan, bloom, rumput dan bulu tetap. Hanya pilihan grafis hemat yang menguranginya. Pergantian ketajaman dapat memunculkan satu jeda sekitar 0,1 detik.
- Setir manual: tanpa sentuhan setir, arah mobil berubah 0,00° selama 2,7 detik. Kecepatan puncak 10,5 (sebelumnya 5,5). Sudut kamera 48° menjadi sekitar 62° di desktop dan 62° menjadi sekitar 75° di HP.

HP fisik, beban jangka panjang, GPU Android/iOS, speaker, dan level audio keluaran belum diverifikasi. Game tanpa soundtrack.

## Penempatan

- Bangunan, plaza, pagar, batu tepi dan lampu ditata ulang menurut [master prompt penempatan](../MASTER-PROMPT-PENEMPATAN.md). Aturan, ukuran dan hasil pemeriksaannya ada di sana.
- Data posisi bangunan ada di satu tempat, `yards` di `game/field.ts`. Rumput, tanaman, pagar, tabrakan dan kamera memakainya bersama.

## Planet

- Atlas daun, paving, rumput dasar dan awan dirender dengan Blender Cycles/OptiX di RTX 5060 Ti. Pasir, batu, kayu, kulit pohon, riak dan kaustik dihitung dengan NumPy di server yang sama.
- Rumput per helai, angin, air, kaustik, langit, bloom dan color grading dihitung langsung oleh GPU pemain. Air tidak memantulkan objek di sekitarnya, hanya langit dan matahari.

## Antarmuka

- Layar diperiksa lewat tangkapan layar pada 1280 × 760, 390 × 844, 360 × 640 dan 844 × 390. HP asli belum dicoba.
- Diperbaiki: surat di desktop terjepit di kiri layar, peta mode ringan miring di HP, pesan menutupi judul peta, ikon klakson sama dengan ikon suara, dan bebek tertutup panel di HP pendek.
