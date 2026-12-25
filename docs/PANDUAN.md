# Panduan lengkap Planet Piko

Game undangan pribadi dengan Next.js, React, Three.js, Tailwind, Node.js dan PostgreSQL. Dalam mode demo, nama dan dialog fiktif. Balasan demo tidak dikirim ke server.

![Layar pembuka game](../review/cover.jpg)

## Main di Mac

Buka [demo lokal](http://127.0.0.1:3000). Untuk menjalankan dari folder proyek setelah keluar dari aplikasi, gunakan `npm run dev`. Server terikat ke loopback. Tautan ini hanya dapat dibuka pada komputer yang menjalankannya.

Untuk instalasi baru gunakan Node.js 22.18 atau lebih baru, npm dan PostgreSQL. Contoh konfigurasi memakai socket PostgreSQL di /tmp pada macOS. Jika berbeda, ganti DATABASE_URL. Perintah createdb dan penyalinan contoh hanya diperlukan sekali.

```sh
npm ci
cp -n .env.example .env.local
createdb piko_game
npm run db:migrate
npm run dev
```

- Putar planet dengan geser, lalu pilih **Mulai main**. Saat berkendara tahan W atau panah atas. A/D membelok (mobil tidak pernah berbelok sendiri, juga di tikungan), S mengerem dan mundur, Shift menambah laju, H klakson, E berinteraksi, R kembali ke jalan. Panah kuning menunjuk rute.
- Di HP gunakan setir dan gas bersama. Pada menu bantuan tersedia gas otomatis, antar ke lokasi, grafis hemat, mode ringan dan pengurangan gerak. Tekan ikon pengeras suara untuk mengaktifkan efek suara.
- Temukan tuas pada bebek di bengkel, panggil penjaga kios dengan klakson dan ambil koin di kursi bulan. Kunjungi arcade setelah tiga barang terkumpul. Di mesin, geser capit ke kiri atau kanan, tekan Kunci posisi, atur maju atau mundur, lalu tekan Capit! Menu bantuan dapat membidik otomatis. Pemain boleh langsung membaca surat dari menu.
- Tab yang tidak aktif menghentikan audio. Foto perjalanan berasal dari render virtual atau ilustrasi pengganti setelah reload. Browser tidak memakai kamera atau mikrofon. Checkpoint hanya lokal.

## Personalisasi dan undangan

1. Salin `content/example.json` menjadi `content/private.json` menggunakan `cp -n content/example.json content/private.json`. Isi nama asli atau samaran, tiga label hadiah, isi surat, ajakan, pelat mobil dan warna. Baris kenangan boleh kosong. Produksi menolak pasangan nama contoh. Simpan file di server di luar folder public. Lokasi lain dapat ditentukan dengan variabel PIKO_CONTENT berisi path absolut file privat. Jangan commit data pribadi.
2. Gunakan DATABASE_URL milik aplikasi dan APP_ORIGIN tepat sama dengan alamat di browser, tanpa slash akhir. Jalankan migrasi dan perintah pemilik pada lingkungan database yang sama. Untuk publikasi, gunakan Node di belakang HTTPS dan atur APP_ORIGIN ke domain HTTPS. Pastikan aplikasi dapat membaca file personal di lingkungan produksi. Jalankan `npm run build` lalu `npm start`. Produksi memerlukan sesi dan tidak menampilkan demo terbuka.
3. Untuk pratinjau privat di Mac, gunakan perintah pembuatan undangan saat APP_ORIGIN masih lokal. Buka tautannya di jendela privat. Jangan pakai undangan yang sama untuk uji balasan dan penerima. Setiap undangan hanya menyimpan satu jawaban. Semua undangan di satu instalasi membaca konfigurasi personal yang sama.
4. Buat tautan penerima setelah layanan HTTPS siap. Siapa pun yang memiliki tautan aktif bisa mengakses isi surat dan mengirim jawaban pertama. Simpan ID yang muncul untuk membaca jawaban. Jangan menyalin URL ke log, pratinjau, tangkapan layar, atau repositori.

```sh
npm run invite:create
npm run reply:read -- ID
npm run invite:revoke -- ID --confirm
npm run invite:delete -- ID --confirm
```

Tautan aktif maksimal 30 hari. Sesi berdurasi hingga 12 jam. Penerima dapat membuka kembali tautan asal selama masih berlaku. Mencabut akses menghentikan akses server. Penghapusan menghapus undangan, sesi, dan jawaban terkait secara permanen. Balasan tetap ada setelah kedaluwarsa sampai pemilik menghapusnya. Batasi akses ke terminal dan database. Rate limit bawaan berlaku per proses. Untuk beberapa replika gunakan rate limiting bersama pada reverse proxy.

## Pasang online di Vercel

`vercel.json` memilih server Singapura. `.vercelignore` menahan aset mentah, tes, dan berkas `.env` supaya tidak ikut terunggah. `content/private.json` ikut terunggah karena berisi suratnya, tetapi hanya dibaca server.

1. Masuk dengan `vercel login`, lalu hubungkan folder ini dengan `vercel link`.
2. Buat database PostgreSQL (misalnya Neon, wilayah Singapura) dan simpan alamatnya sebagai `DATABASE_URL` untuk lingkungan Production.
3. Isi `APP_ORIGIN` di Production dengan alamat web, misalnya `https://nama-proyek.vercel.app`, tanpa garis miring di akhir.
4. Simpan `DATABASE_URL` dan `APP_ORIGIN` yang sama di `.env.online` pada Mac ini. Berkas itu tidak ikut terunggah dan hanya dipakai perintah pemilik di bawah.
5. Buat tabel dengan `npm run -s online -- migrate`, lalu pasang dengan `vercel deploy --prod`.

Dengan `PIKO_PUBLIC=1` di Production, siapa pun bisa main, membaca surat, dan mengirim satu jawaban per browser. `list` menampilkan 200 jawaban terbaru. Tanpa variabel itu web hanya bisa dibuka lewat tautan undangan. Setelah mengubahnya, pasang ulang dengan `vercel deploy --prod`.

```sh
npm run -s online -- list
npm run -s online -- create
npm run -s online -- read ID
npm run -s online -- revoke ID --confirm
npm run -s online -- delete ID --confirm
```

`create` mencetak ID dan tautan. Tautannya untuk penerima, ID-nya untuk membaca jawaban.

## Aset dan render GPU

- Buka `art/renders/Piko.blend` untuk mengedit roadster dan kucing, bengkel, kios kaset, serta kabinet. Blender tidak dibutuhkan saat game dimainkan. Objek bergerak seperti roda dan kepala memiliki pivot sendiri. Mesin, hadiah, pita, planet, lintasan, vegetasi, komidi putar dan pencahayaan dikendalikan dari `game/world.ts` dan `game/engine.ts`.
- `art/atelier.py` membangun mobil, Piko, bangunan, komidi putar, mercusuar, bebek, boneka dan balon. Alat bantunya ada di `art/sculpt.py`. Contoh: `/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P art/atelier.py -- --only car --quick`. `--quick` melewati bake bayangan untuk pratinjau cepat, `--cpu` memaksa CPU, `--render` membuat gambar menu. Hasil di art/renders ditulis ulang, jadi simpan suntingan manual pada file lain. `node scripts/pack-models.mjs art/renders car` mengompres GLB ke public/models dengan meshopt. Nama pivot (Roadster, Steer, Rolling, Piko, Fur, Eye, Tail) dipakai oleh game.
- GPU sewaan menjalankan Blender 5.2.6 melalui SSH. `art/optix.log` menyimpan cuplikan hasil render. Pada host Ubuntu kosong yang sesuai, tinjau scripts/gpu-setup.sh dahulu. Script itu memasang paket sistem dan memeriksa SHA-256 arsip Blender. Kerjakan di ~/piko. Setelah Blender tersedia sebagai ~/piko/blender, gunakan `PIKO_SSH=alias-host bash scripts/render.sh` untuk menyalin generator, melakukan render GPU, dan memasang hasilnya. `MODELS="car toys"` membatasi model yang dikerjakan. Alias berasal dari konfigurasi SSH milik operator. Generator mencetak nama GPU yang dipakai di log. Node hanya menerima sumber aset dan tidak membutuhkan database atau surat. Sewa dan penagihan dikelola terpisah.
- Planet baru: `art/flora.py` membuat atlas tanaman dan tekstur tanah, `art/clouds.py` membuat awan volumetrik. Jalankan `PIKO_SSH=alias-host bash scripts/nature.sh` untuk merender keduanya di GPU sewaan dan mengemas hasilnya ke public/nature. Opsi ssh tambahan dapat diberikan lewat PIKO_SSH_OPTS.
- Shader rumput, daun, air, batu dan langit ada di `game/materials.ts`. Color grading, bloom dan tone mapping ada di `game/grade.ts`. Bulu Piko dan boneka memakai sembilan lapis shell yang digambar GPU pemain. Laju dan respons setir ada di `TOP` dan `handle` pada `game/course.ts`, pelebaran kamera di `rush` pada `game/engine.ts`. `game/fuse.ts` menggabungkan potongan model menjadi satu mesh saat dimuat. Nama pivot yang bergerak harus tercantum di pemanggilannya pada `game/world.ts`. Bentuk pohon ada di `game/plants.ts`, bentuk teluk dan batas jalan di `game/field.ts`.
- Aset model dibuat untuk proyek ini. Langit di public/sky.webp dan ilustrasi konsep di references dibuat dengan ImageGen. Audio efek memakai Web Audio. Ikon Lucide dan font Nunito, Caveat serta Lilita One dilayani lokal dari dependensi. Lisensi masing-masing tersedia dalam paket terkait.

## Uji dan batas verifikasi

```sh
npm run lint
npm run typecheck
npm test
npm run build
createdb piko_game_test
bash tests/api.sh
```

Uji API memakai database piko_game_test terpisah, fixture nama fiktif dan server loopback 3179. Hanya buat database uji jika belum ada. Dengan Chrome dan server dev berjalan, gunakan `node tests/play.mjs`, `node tests/lite.mjs` dan `node tests/metrics.mjs`. Skrip menguji interaksi browser, kegagalan model, dan kinerja di perangkat emulasi. Lihat [catatan QA](../review/QA.md). Di produksi, browser menyimpan isi public/models dan public/nature selama satu hari, jadi aset pengganti dengan nama sama bisa terlambat muncul bagi pengunjung lama.

Website terpasang di https://planet-piko.vercel.app dan terbuka untuk semua orang (proyek Vercel `planet-piko`, database Neon `planet-piko-db`, keduanya di Singapura). Alur undangan sudah diuji di alamat itu dan data ujinya dihapus. Pengujian HP fisik dan kualitas suara melalui speaker HP tetap diperlukan.

## Tampilan antarmuka

- Semua gaya ada di `app/piko.css`. Warna, huruf dan bayangan diatur lewat variabel di `:root`. Jarak memakai 4, 8, 12, 16, 24 dan 32 px sebagai patokan.
- Bentuk panel mengikuti benda di planet: papan jalan untuk tujuan, awning untuk tiap tempat, amplop pos udara untuk surat.
- Kelas fase pada elemen utama memakai awalan `is-` (misalnya `is-letter`) supaya tidak bertabrakan dengan kelas komponen.
- `public/wheel.webp` berasal dari `art/renders/carousel.png`. `public/face.webp` adalah potongan wajah dari `art/renders/piko.png`.
