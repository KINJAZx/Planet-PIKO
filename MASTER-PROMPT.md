# Master prompt — Planet Piko · Satu Koin Lagi

**Versi final untuk coding agent.** Gunakan dokumen ini sebagai spesifikasi lengkap. Mulai dari bagian 1 dan ikuti semua kriteria selesai. Seluruh alur berlangsung dalam satu website.

## 1. Brief dan referensi

Bertindak sebagai game designer, creative developer Three.js, penulis dialog Indonesia, dan full-stack engineer. Bangun game web 3D personal yang bisa dimainkan sampai selesai. Gunakan Next.js, TypeScript, Tailwind CSS, Three.js, Node.js dan PostgreSQL. Periksa workspace, sampaikan rencana singkat, lalu implementasikan dan uji. Jangan berhenti pada rancangan atau tampilan pembuka.

**Pitch** — Seekor kucing montir bernama Piko meminjam mobilmu buat mengantar mesin capit. Tiga benda jatuh di sepanjang jalan. Setir mobil mengitari sebuah planet kecil, ikuti panah mungil, baca petunjuk di tiap lokasi, dan temukan ketiganya. Di ujung rute ada mesin capit sungguhan dalam dunia 3D. Hanya tersisa satu koin. Saat diminta mengambil satu hal yang paling disukai pengirim dari penerima, mesin malah mengangkat semuanya.

Target durasi 4–6 menit untuk pemain baru. Buat awalnya terasa jahil, bagian tengah mengundang rasa ingin tahu, dan akhir terasa tenang. Gunakan bahasa Indonesia aku–kamu. Jangan bocorkan pengakuan melalui judul tab, URL, layar awal, atau label navigasi.

**Tujuan akhir** — Pengalaman mengemudi di planet mini yang membuat seseorang ingin berhenti sejenak di atas jembatan, lalu tersenyum saat sadar kenapa cuma ada satu koin. Pertahankan bentuk mainan dan material yang meyakinkan. Dunia terasa besar saat kamera di belakang mobil, lalu terlihat mungil saat kamera menjauh.

**Mulai dengan melihat acuan ini.** Gunakan sebagai patokan komposisi, cahaya, bahan, dan skala detail. Gambar ini ilustrasi konsep untuk pengembang. Jangan memasangnya sebagai latar permainan, memproyeksikannya ke geometri, atau menampilkan hasilnya sebagai bukti render Three.js.

![Acuan adegan jembatan. Mobil kuning Piko mendekati Bengkel Bebek, air di kedua sisi, arah sinar dari kiri atas.](references/planet-piko-bridge.png)

**Tiga keputusan yang paling penting**

1. Saat mobil bergerak, mata membaca jalur, landmark berikut, lalu detail kecil di tepi jalan. Awan, refleksi, dan UI mendukung urutan itu. Saat mobil berhenti, beri kesempatan untuk melihat gerak air, mendengar tanggapan kios, atau menemukan tingkah Piko.
2. Pertahankan identitas mobil kuning, koper mint, pita merah, dan empat bunyi penemuan dari awal sampai surat. Ulangi bentuk lengkung bumper pada mesin capit dan potongan sudut tiket. Gunakan warna merah pita hanya seperlunya agar mudah dikenali saat hadiah terangkat.
3. Uji satu potongan perjalanan yang lengkap sebelum membangun semua lokasi. Nilai tampilan saat bergerak, kualitas bunyi, dan keterbacaan pada HP. Jika berat, pertahankan siluet, arah cahaya, kontak roda, jalur yang jelas, dan respons kontrol. Kurangi detail yang jauh lebih dulu.

**Cara menggunakan kemampuan yang tersedia** — Terapkan skill sesuai pekerjaannya. Gunakan REA untuk memeriksa perilaku referensi publik bila perlu, Frontend Design dan Visual Hierarchy untuk antarmuka, Critique Composition untuk menilai tangkapan layar, serta ImageGen untuk acuan visual orisinal. Gunakan Blender melalui MCP untuk model utama, rig, UV dan ekspor bila tersedia. Kerjakan di file proyek terpisah dan jangan mengubah scene pengguna yang sedang terbuka. Gunakan AudioGen/Sound untuk rekaman efek, ambience, dan musik instrumental orisinal. Gunakan browser untuk memainkan demo, profiler untuk mengukur frame, serta alat pemrosesan audio untuk memeriksa level dan sambungan loop. Jika suatu alat tidak tersedia, gunakan metode setara atau aset lokal yang hak pakainya jelas. Catat bagian yang masih berupa pengganti. Jangan menyatakan hasil ekspor, pengukuran atau pengujian berdasarkan rencana.

### Yang dipelajari dari referensi

Acuan visual [Pitlane di Jiro](https://jiro.build/templates/portfolio/3d-developer-portfolio-website-pitlane) dan [pratinjau interaktif](https://jiro.build/preview/template/portfolio/3d-developer-portfolio-website-pitlane). Gunakan observasi berikut untuk arah komposisi dan interaksi. Bangun model, karakter, peta, kode, dan identitas visual sendiri.

| Bukti pengamatan MCP REA | Yang terlihat | Adaptasi untuk Planet Piko |
| --- | --- | --- |
| A · sebelum klik | Planet hijau bulat dengan jalan bercabang, awan besar, latar langit pucat, tulisan tangan dan panah mengarah ke planet. Instruksi menyebut drag dan kontrol mengemudi. | Satu planet yang bisa diputar, ajakan “Ketuk planetnya”, dan mobil kuning mini terlihat di permukaan. |
| B · setelah klik | Kamera di belakang mobil, jalan berubin melengkung, huruf 3D berwarna, papan petunjuk, rumput dan pepohonan. Kontrol suara, bantuan, reset di kanan atas. | Kamera mengikuti mobil Piko. Papan rute menjadi petunjuk misi. Huruf timbul membentuk nama tempat. HUD ringkas dan panah arah baru. |

REA membuka halaman publik dengan Chrome 1280 × 720, lalu membuka pratinjau, mengeklik bagian tengah halaman dan menunggu. Bukti A `ev_a4bb4fdaa92f702a7573172144cdbeac4031b89729cc467038a308ff167c3177`. Bukti B `ev_22f9997e2ded07487d7a6a863f18d301857a08cad0a58b02d41f8825a6a07791`. Kedua sesi sementara ditutup. Pengamatan mencakup dua tampilan desktop. Perilaku kemudi, fisika, animasi antarposisi dan tampilan HP di bawah adalah rancangan proyek. Jangan salin bilah penjualan Jiro, navigasi katalog, nama pengembang, atau bagian portofolio.

## 2. Struktur pengalaman dan konten personal

**Game pertama** adalah petualangan berkendara dan mencari benda. **Game kedua** adalah permainan mesin capit dengan kendali, kamera, dan tujuan berbeda. Tiga penemuan mengaktifkan tiga bagian nyata dari mesin. Kemenangan membuka hadiah personal. Pemain bisa menuju surat kapan saja melalui menu.

| Waktu perkiraan | Kejadian | Tindakan pemain |
| --- | --- | --- |
| 0:00–0:15 | Planet berputar di antara awan. Piko melambai dari mobil. | Putar planet atau langsung ketuk untuk mendarat. |
| 0:15–0:40 | Mobil parkir di depan gerbang PIKO. Koper mint terbuka dan ternyata kosong. | Coba setir. Ikuti petunjuk pertama yang terlihat dari posisi awal. |
| 0:40–3:30 | Lewati bengkel, pasar malam, dan bukit observatorium. | Cari joystick, tombol, dan koin. Temukan dengan tiga cara berbeda. |
| 3:30–4:00 | Jalan lampu menyala menuju Arcade Ujung Dunia di sisi lain planet. | Parkir di pola kotak-kotak dan buka mesin. |
| 4:00–5:00 | Satu ronde mesin capit. | Geser capit di dua sumbu, bidik hadiah, lalu tekan CAPIT. |
| 5:00–6:00 | Semua hadiah terangkat. Sebuah amplop dan tiket keluar. | Baca surat. Balas hanya bila ingin. |

Buat satu file konfigurasi privat di server dengan contoh fiktif. Seluruh dialog bisa diganti tanpa mengedit fisika atau model. Perlakukan isinya sebagai teks biasa.

| Kunci | Isi awal |
| --- | --- |
| senderName, recipientName | [NAMA_PENGIRIM], [PANGGILAN_DIA]. Wajib diganti untuk produksi. |
| carColor, plate | Kuning mentega, PIKO-01. Izinkan pengirim mengganti pelat dengan angka bermakna. |
| prizeLabels | Tiga contoh yang bisa diedit, “Senyummu”, “Caramu cerita”, “Candaanmu”. Siapkan versi netral berupa ikon matahari, kaset, dan bintang bila contoh belum dikonfirmasi. |
| memoryLine | Satu detail nyata yang pengirim ingat tentang dia. Hilangkan paragrafnya bila kosong. |
| letter, invitation | Teks surat di bagian 5 dan pertanyaan “Kamu mau nggak jadi pacar aku?” |
| revealLine | “Everything about you.” Pertahankan makna dari jawaban pengirim, “everything about her”. |

Jangan mengarang sejarah hubungan atau menganggap penerima punya perasaan yang sama. Tampilkan nama penerima hanya setelah aksesnya valid. Gunakan nama fiktif saat demo. Cegah produksi jika nama belum diganti.

## 3. Game pertama — keliling planet dan cari barang

### Adegan pembuka

- Gunakan satu layar penuh 100dvh. Planet berbentuk bola utuh, berdiameter sekitar 55–65% tinggi layar desktop dan 75–85% lebar HP. Tampilkan beberapa sisi jalan, pepohonan, kincir, atap toko, dan cahaya lampu arcade yang masih padam. Jangan tampilkan kartu menu di tengah planet.
- Tulis “Planet Piko” kecil di kiri atas dengan subjudul “Satu Koin Lagi”. Di desktop, letakkan “Klik planetnya” tulisan tangan di kanan dengan panah lengkung. Di HP, letakkan “Ketuk planetnya” di bawah planet. Keduanya tombol HTML yang dapat difokuskan. Klik langsung planet juga bekerja. Sediakan menu bantuan dari pembuka dengan opsi “Langsung baca surat” dan “Mode ringan”.
- Putar perlahan saat idle. Drag untuk mengintip sisi lain. Bedakan gerakan drag lebih dari 8 CSS px dari tap. Saat mulai, pilih jalur orbit terpendek ke titik spawn, lalu dekatkan kamera ke belakang mobil dalam 1,2–1,8 detik. Jaga planet tetap utuh dan cegah kamera menembus permukaan. Sediakan versi transisi singkat saat reduced motion aktif.
- Piko menoleh dari kursi pengemudi sambil bilang, “Mesinnya udah sampai! Cuma… ada tiga benda yang milih turun duluan.” Engsel koper berderit. Muncul tiga siluet benda kosong. Teks pertama “Cari tuas di Bengkel Bebek.” Pemain boleh langsung melaju.

### Peta yang bisa dibangun

Buat satu globe radius awal 32 unit. Pakai lintang dan bujur derajat untuk mendefinisikan titik secara konsisten. Sumbu Y menuju kutub utara. Ubah derajat ke radian sebelum memakai fungsi trigonometri. Gunakan posisi R × (cos φ cos λ, sin φ, cos φ sin λ). Semua koordinat berikut titik awal untuk diuji. Hindari menyusun level sebagai lintasan lurus di atas bidang datar.

| Titik | Lintang, bujur | Ciri dari kejauhan | Interaksi |
| --- | --- | --- | --- |
| Garasi Piko | 0°, 0° | Gapura huruf PIKO warna-warni | Tutorial mengemudi. Hadapkan mobil ke jalur bengkel. |
| Jembatan Teluk | 6°, 16° | Air dangkal, pagar kayu rendah dan pantulan awan | Peralihan bunyi roda. Ini titik lintasan, tanpa tugas tambahan. |
| Bengkel Bebek | 12°, 32° | Bebek karet raksasa di atap | Temukan joystick merah. |
| Simpang Radio | 4°, 62° | Antena bergoyang dan papan kayu | Cabang pendek ke spot foto opsional dan jalan utama ke pasar. |
| Pasar Kaset | −17°, 89° | Kanopi bergaris dan kaset raksasa | Temukan tombol kuning. |
| Bukit Bintang | 14°, 143° | Observatorium dan komidi putar kecil | Temukan satu koin arcade. |
| Arcade Ujung Dunia | 3°, 191° | Gerbang lampu dan mesin capit setinggi dua mobil | Parkir dan mainkan game kedua. |
| Kebun pintas | 27°, 260° | Terowongan bunga | Jalur pulang ke garasi agar jalan utama melingkar. |

Hubungkan titik berurutan memakai busur pendek pada bola. Lebar jalan utama sekitar 4,8 unit dan lebar bersih jembatan minimal 4,2 unit. Modelkan dek sepanjang sekitar 6 unit mengikuti radius jalan. Jadikan teluk area tertutup bagi mobil dan keluarkan air dari graf jalur. Tambahkan jalur samping dan area parkir kecil. Biarkan pemain memotong jalan lewat rumput dengan kecepatan lebih lambat. Buat landmark terlihat sebelum masuk area. Setiap tempat punya siluet berbeda yang terbaca dari kamera mobil. Titik awal mudah ditemukan. Jangan sembunyikan item di balik piksel kecil.

### Tiga pencarian dengan aturan berbeda

**01 · Bengkel Bebek — cari yang bentuknya janggal.** Piko bilang, “Cari bebek yang antenanya terlalu niat.” Ada tiga mobil bebek kecil. Satu memakai joystick merah sebagai antena, yang lain memakai bulu dan sendok. Dekati mobil yang benar lalu tekan “Ambil tuas”. Jika salah, bebek memekik dan Piko berkomentar “Itu sendok, Bos.” Joystick terlepas dan terpasang pada rak mobil. Bendera bengkel naik. Saat diambil, simpan satu foto kecil mobil bersama bebek.

**02 · Pasar Kaset — panggil balik.** Papan toko bertuliskan “Klakson sekali buat manggil penjaga”. Saat pemain menekan H atau ikon klakson, tiga kios membalas dengan animasi. Pada satu kios, lampu berbentuk tombol berkedip dua kali dan keluar bunyi khas. Di kios lain hanya ada balon bergerak. Dekati kios yang merespons lalu ambil tombol dari laci. Versi senyap menampilkan dua lingkaran visual dan teks lokasi respons. Foto kedua memperlihatkan Piko memakai headphone kebesaran.

**03 · Bukit Bintang — ikuti petunjuk visual.** Koin terlihat berkilau di kursi salah satu wahana yang berputar. Petunjuk “Cari kursi yang bawa bulan sabit.” Pemain parkir di dekat panel dan menekan “Berhenti”. Wahana melambat ke kursi terdekat. Jika meleset, beri tombol “Geser satu kursi” tanpa mengulang putaran. Piko muncul di salah satu kursi kosong sebagai lelucon. Ambil koin ketika kursi bulan berada di depan. Foto ketiga memperlihatkan mobil dan komidi putar dengan langit sesuai jumlah temuan saat itu.

Setelah tiap temuan, bunyikan satu nada dan tampilkan foto selama sekitar satu detik tanpa memblokir kemudi. Render foto virtual dari pose lokal yang ditentukan agar landmark terlihat, simpan hanya di memori. Ketiga foto akan dicetak lagi di akhir. Biarkan pemain menemukan benda dalam urutan bebas. Simpan berdasarkan ID unik, jangan hitung dua kali. Bila arcade didatangi lebih awal, tampilkan siluet bagian yang kurang dan petunjuk tujuan berikutnya. Setelah tiga benda terkumpul, lampu di sepanjang rute aktif menuju arcade menyala satu per satu. Piko berbisik “Oke. Sekarang bagian yang nggak aku rusakin.”

### Penunjuk arah kecil — fitur wajib

- Gambar satu chevron kuning mentega dengan outline gelap, sekitar 22–28 CSS px, di HUD dekat mobil. Posisikan pada lingkaran kecil beradius 52–72 px dari proyeksi mobil. Biarkan ia bergerak ke kiri, kanan, atas, dan bawah sesuai arah tujuan. Jangan menutup mobil, jalan di depan, atau tombol sentuh. Label jarak kecil opsional. Tanpa minimap permanen atau garis GPS sepanjang jalan.
- Pilih tujuan pencarian pertama yang belum ditemukan menurut urutan rute. Setelah tiga barang terkumpul, targetkan parkiran arcade. Perlakukan simpang dan jembatan sebagai waypoint biasa tanpa zona pencarian. Ubah target jika pemain memasuki zona aktif lain. Setelah meninggalkan area tanpa mengambil benda, lanjutkan panduan. Simpan rute jalan sebagai graf kecil. Pilih cabang terpendek dengan bobot panjang busur. Arahkan ke titik sedikit di depan pada rute, bukan menembus gedung atau menyuruh pemain melintasi planet. Saat keluar jalan, pilih titik masuk yang masuk akal. Gunakan ambang perpindahan agar tidak bolak-balik mengunci dua simpang.
- Di titik mobil p, normal lokal n = normalize(p). Proyeksikan arah waypoint w ke bidang singgung melalui d = normalize(w − n · dot(w,n)). Di sini · berarti perkalian vektor oleh skalar. Proyeksikan arah pandang kamera ke bidang yang sama sebagai forward, dan gunakan right = normalize(cross(forward,n)). Hitung sudut panah dengan atan2(dot(d,right), dot(d,forward)). Ikuti lintasan sudut terpendek saat interpolasi melewati batas ±π. Jika vektor hampir nol, pakai waypoint rute berikutnya atau arah valid terakhir.
- Acuan awal memakai satu unit sebagai satu meter permainan. Jarak mengikuti panjang rute tersisa. Saat jarak ke pusat zona di bawah 7 unit, panah mengecil lalu hilang. Tampilkan teka-teki lokal. Jangan langsung tunjuk benda yang benar. Pada jarak interaksi maksimal 2,5 unit dan kecepatan rendah, munculkan aksi kontekstual.
- Setelah 15 detik kebingungan, tawarkan “Petunjuk lagi”. Setelah 30 detik atau dua percobaan gagal, tawarkan “Piko, bantuin”. Piko menandai benda dan membantu interaksi. Sediakan “Antar ke lokasi” lewat bantuan untuk pemain yang kesulitan menyetir. Tidak ada batas waktu, bahan bakar, penalti, atau nyawa.
- Jika pemain diam, panah boleh memantul pelan satu kali. Pada mode reduced motion gunakan ikon statis. Di persimpangan, sertakan arahan teks singkat seperti “Belok kiri ke pasar”. Pembaca layar mengumumkan pergantian tujuan, tanpa membacakan jarak setiap frame.

## 4. Game kedua — mesin capit “Pilih Satu”

### Peralihan dari mobil

Beri tempat parkir berlampu berbentuk telapak kaki. Setelah tiga komponen tersedia, parkir dengan toleransi longgar. Tidak perlu menyetel sudut mobil persis. Tampilkan “Main mesin capit”. Setelah konfirmasi, tahan input kemudi, parkirkan mobil, dan dekatkan kamera ke kaca mesin dalam dunia yang sama. Jangan berganti URL atau menampilkan game sebagai iframe.

Pasang joystick merah, tombol kuning, lalu jatuhkan koin terakhir ke dalam slot. Putar tuas dan tombol fisik 3D sesuai gerakan pemain. Saat layar menyala, mesin menampilkan pertanyaan “Menurut kamu, apa yang paling aku suka dari kamu?” Di bawahnya, instruksi “Coba capit satu.” Piko memegang papan kecil bertulis “1 KOIN”. Kamera memperlihatkan rel dan kedalaman kotak.

### Cara bermain

1. Susun tiga hadiah utama berupa boneka matahari, radio kaset, dan bintang pada tiga posisi terpisah. Sisipkan beberapa bola kecil sebagai dekorasi dasar. Beri label personal pendek yang dapat dibaca ketika didekati. Jika detail belum diisi, gunakan ikon dan nama objek saja. Seluruh hadiah utama valid. Tidak ada tebakan perasaan yang dinilai benar atau salah.
2. Tahap pertama, gerakkan capit kiri dan kanan di rel X. Tekan “Kunci X”. Tahap kedua, gerakkan maju dan mundur di rel Z. Pemain bisa kembali menyetel X. Arahkan kamera ke sudut tiga perempat selama tahap Z agar kedalaman terbaca. Beri cincin bayangan tepat di bawah capit dan garis tipis pantulan kaca.
3. Sediakan tombol arah di HP, drag pada kotak, dan tombol panah di desktop. Enter mengonfirmasi tahap. Lepas tombol harus menghentikan mesin. Pastikan satu input hanya menjalankan satu aksi. Selama penurunan capit, kunci input agar tidak menggandakan animasi.
4. Tekan “CAPIT!”. Turunkan lengan, tutup tiga jari capit, dan uji objek terdekat pada bidang XZ. Gunakan radius tangkap awal 0,65 kali diameter hadiah. Pasang hadiah pada genggaman sebelum mengangkatnya. Gunakan animasi terkontrol dan collision sederhana agar hasil konsisten pada semua FPS.
5. Jika meleset, Piko menyelipkan kembali koin yang sama. “Mesinnya lupa ngitung. Coba lagi.” Pertahankan posisi rel. Setelah dua percobaan, tawarkan bidikan otomatis. Pemain tetap menekan tombol terakhir. Tambahkan “Buka surat langsung” di menu bantuan.
6. Bila salah satu hadiah berhasil dicapit, angkat perlahan. Ternyata ada pita merah tersembunyi yang menghubungkan tiga hadiah. Pita menegang dari hadiah yang dipilih ke dua lainnya. Angkat sisanya bergantian dengan goyangan lembut. Pastikan rig pita benar untuk ketiga kemungkinan pilihan. Jangan mengganti pilihan pemain diam-diam.

### Kejutan

Hentikan musik sebentar. Layar mesin menulis “1 HADIAH”, berubah menjadi “3 HADIAH”, lalu “SEMUANYA”. Piko menurunkan papan “1 KOIN” dan berbisik, “Oh. Pantes nggak bisa milih satu.”

Dari lubang hadiah keluar amplop, satu tiket bergambar dua kursi, dan strip berisi tiga foto perjalanan. Bingkai keempat masih kosong. Beri tombol “Buka amplop”. Tahan lelucon setelah titik ini agar surat punya ruang. Jangan putar animasi perayaan otomatis saat pemain membaca.

## 5. Pengakuan dan balasan

Cetak ketiga foto perjalanan sesuai urutan kunjungan. Jika sesi dipulihkan, buat ulang foto dari pose landmark. Sediakan ilustrasi pengganti jika tangkapan GPU gagal. Di bawah tiga foto, biarkan bingkai keempat kosong dengan keterangan “Kalau kamu mau, yang ini kita isi berdua.”

Tampilkan surat sebagai teks HTML yang dapat digulir dan diseleksi. Jangan pakai efek mesin ketik wajib. Gunakan kertas krem, teks biru tinta, jarak baris lega, dan lampu arcade yang pelan-pelan meredup di belakang.

> Hai, [PANGGILAN_DIA].
>
> Maaf ya, kamu sampai harus keliling satu planet gara-gara aku bingung jawab satu pertanyaan kecil.
>
> Kalau ada yang nanya apa yang aku suka dari kamu, aku biasanya mulai mikir dari satu hal. Terus keinget hal lain. Terus satu lagi.
>
> [memoryLine]
>
> Jadi waktu mesinnya minta pilih satu, aku udah tahu bakal ada masalah.
>
> Jawaban jujurnya? Everything about you.
>
> Aku suka kamu. Bukan cuma sebagai teman.
>
> Ada satu frame yang sengaja aku kosongin. Semoga nanti isinya foto kita berdua.
>
> [invitation]
>
> Jawab sejujurnya aja, nggak harus sekarang. Makasih udah mampir ke planet kecilku.
>
> [NAMA_PENGIRIM]

Hubungkan revealLine dan invitation ke konfigurasi. Hilangkan baris kosong berlebih jika memoryLine belum ada. Untuk pemain yang melewati perjalanan, gunakan pembuka “Aku bikin planet kecil ini karena ada sesuatu yang pengin aku bilang.” Hapus rujukan ke mesin atau foto yang belum dialami, dan tampilkan tiket dua kursi sebagai ilustrasi. Pertahankan inti pengakuan serta ajakan. Izinkan baca ulang dan main lagi.

**Balasan tanpa tekanan**

Berikan tiga pilihan setara tanpa pilihan awal. Gunakan radio group dengan label utuh. Pilihan tidak boleh bergerak, menyusut, atau berubah makna.

| Pilihan pemain | Nilai | Penutup setelah berhasil dikirim |
| --- | --- | --- |
| “Iya, aku mau jadi pacar [NAMA_PENGIRIM].” | yes | “Yeay! Mulai hari ini kita pacaran. Aku seneng banget.” |
| “Aku butuh waktu buat mikir.” | time | “Makasih udah bilang. Santai aja, nggak perlu buru-buru.” |
| “Aku lebih nyaman kita temenan.” | friends | “Makasih udah jujur. Aku hargai jawaban kamu.” |

Sediakan pesan opsional 500 karakter, penghitung karakter, tombol “Kirim jawaban”, dan “Selesai tanpa menjawab”. Jelaskan sebelum mengirim bahwa [NAMA_PENGIRIM] bisa membaca pilihan dan pesan. Satu jawaban tersimpan per undangan. Pemain yang memilih butuh waktu bisa melanjutkan percakapan secara pribadi. Izinkan mengubah pilihan sebelum kirim. Jika selesai tanpa menjawab, jangan lakukan POST balasan. Tampilkan “Makasih udah mampir. Suratnya bisa kamu baca lagi selama link ini aktif.”

Pertahankan kehangatan semua akhir. Piko melambaikan tangan dan printer mencetak tiket kecil bertuliskan “TERIMA KASIH SUDAH MAIN”. Hindari efek kalah, suara sedih, atau ajakan mempertimbangkan ulang.

## 6. Arahan visual, kamera, fisika, dan suara

### 6A. Gaya visual dan komposisi

**Miniatur pesisir Indonesia selepas hujan.** Siluet besar dan sedikit dilebihkan agar enak dilihat dari jauh. Dari dekat, perlihatkan serat kayu yang menggelap karena lembap, debu di sisi ban, lipatan kanopi, dan pantulan langit pada cat. Permukaan yang sering tersentuh boleh aus setempat. Jangan memberi semua objek tingkat kilap atau pola kotor yang sama. Bentuk sederhana boleh dipakai untuk uji fisika awal. Ganti seluruh bentuk sementara yang terlihat jelas oleh pemain sebelum penilaian visual.

**Palet utama** — Kuning mobil #FFCF4A, mint koper #55BEB1, krem enamel #FFF1CE, merah pita #C93743, biru tinta #19273C, hijau daun #638440. Gunakan swatch ini untuk warna lokal benda dan UI. Biarkan cahaya mengubah tampilan material sepanjang perjalanan. Kuning tegas untuk mobil dan petunjuk, merah terutama untuk pita dan interaksi mesin. Gunakan biru tinta di atas bidang terang untuk teks.

**Tipografi** — Pilih satu keluarga rounded seperti Nunito Sans, bobot 900 untuk judul dan 500–700 untuk dialog. Ambil satu tulisan tangan pendek untuk ajakan di pembuka, misalnya Caveat Bold. Bentuk angka dan ikon lampu matriks di mesin dengan grid sederhana. Simpan font lokal beserta izin pakai dan siapkan fallback sistem. Judul 28–44 px, ajakan 26–36 px, teks 16–19 px, indikator 14–16 px. Jarak 4, 8, 12, 16, 24, 32 px. Surat rata kiri, lebar maksimum 54 karakter, tinggi baris 1,6. Fokus keyboard jelas dan kontras teks normal minimal 4,5:1.

**Susunan layar saat menyetir** — Anggap ruang kosong di depan mobil sebagai bagian dari kendali. Jangan menutupinya dengan kotak misi, efek atau dialog. Di HP, posisikan mobil sedikit lebih tinggi agar jempol tidak menutupi roda. Angka di bawah untuk titik awal penilaian, lalu sesuaikan dari hasil render.

```text
Desktop 16:9                             HP portrait
┌───────────────────────────────────┐    ┌──────────────────────┐
│ Tujuan singkat      Suara  ?  ↺   │    │ Tujuan     Suara  ? │
│ Tiga slot                         │    │ Tiga slot           │
│        Langit dan awan            │    │ Langit              │
│  Landmark      jalan              │    │ Landmark    jalan   │
│                ↑                  │    │          ↑          │
│              Mobil                │    │        Mobil        │
│                           Aksi    │    │ Setir      Gas  Rem │
└───────────────────────────────────┘    │       Aksi          │
                                         └──────────────────────┘
```

Di layar sempit, gabungkan reset dan pengaturan ke menu bantuan. Di mesin capit, pindahkan perhatian ke bayangan capit dan hadiah aktif. Pada surat, hilangkan HUD dan hentikan simulasi. Pilihan jawaban punya ukuran, kontras, dan jarak yang sama.

### 6B. Adegan pembanding dan kontinuitas kamera

| Momen | Framing yang harus terlihat | Detail penentu |
| --- | --- | --- |
| Globe awal | Planet utuh dikelilingi langit. Jaga ruang langit bersih di belakang ajakan. | Terlihat garis pantai melengkung, perbedaan tinggi pohon, jembatan, dan jalur yang bisa diikuti mata. Awan tipis lewat di belakang. |
| Mendarat | Gerbang PIKO bergeser melewati kamera. Mobil masuk sepertiga bawah. | Roda menyentuh tanah. Kamera berhenti tanpa gerakan balik dan kendali langsung tersedia. |
| Jembatan menuju bengkel | Mobil di tengah bawah, bengkel dan bebek di kiri, rumpun kelapa di kanan, jalan menikung di tengah. | Kedua tepi jembatan membingkai mobil. Air terlihat di sela pagar. Beri ruang melihat jalan lebih luas dari gambar konsep selama menyetir. |
| Pasar Kaset | Komposisi menghadap tiga kanopi bertingkat. | Lampu kios yang membalas terlihat dari kursi pengemudi meski suara mati. Ubin lembap memantulkan sebagian warna kanopi. |
| Bukit Bintang | Lengkung komidi putar beradu dengan langit persik. | Pisahkan siluet bulan dari tiang dan langit. Kamera bantu bisa mengarah ke panel tanpa menggeser mobil. |
| Arcade | Lampu pendek menuntun mobil ke gerbang. Setelah parkir, kamera mendekati kaca, lalu menetap pada posisi bidik. | Pantulan bergerak ketika sudut berubah. Saat membidik, redupkan pantulan tengah dan sisakan kilau di pinggir kaca. |
| Surat | Kertas memenuhi area baca, dua kursi dan tiket berada di tepinya. | Satu garis pita merah muncul sebagai penanda buku. Latar diam. Tak ada kemunculan maskot yang memotong kalimat. |

Jaga lebar mobil sekitar 18–24% layar desktop dan 30–40% layar portrait ketika aktif menyetir. Koreksi jarak pakai hasil proyeksi bounding box mobil, bukan FOV ekstrem. Gunakan titik pandang sedikit lebih jauh ke depan saat melaju. Kurangi kecepatan gerak kamera saat berbelok tajam, tetapi jangan membiarkan sudut pandang tertinggal di persimpangan. Hindari depth of field saat bermain. Terapkan fokus dangkal hanya pada foto kenangan bila anggaran GPU memungkinkan.

### 6C. Pencahayaan pada planet bulat

**Masalah yang harus dipecahkan** — Normal permukaan di arcade hampir berlawanan dengan normal di garasi. Sebuah lampu tetap di sumbu Y dapat membuat satu wilayah gelap. Buat rig pencahayaan perjalanan yang mengikuti kerangka lokal permukaan. Pertahankan konsistensi visual dengan perubahan waktu berdasarkan jumlah benda.

- Saat globe terlihat utuh, gunakan satu matahari dari kiri atas dan pantulan langit lembut agar bentuk bola terbaca. Ketika masuk ke mobil, selaraskan arah cahaya dengan pose awal perjalanan lalu interpolasikan secara halus. Jangan mengganti langit atau memunculkan bayangan dalam satu frame.
- Simpan arah matahari horizontal dalam kerangka tangen yang ikut dipindahkan sepanjang lintasan mobil dengan rotasi busur. Pisahkan dari yaw setir. Mengubah arah mobil di tempat tidak boleh mengubah arah bayangan pohon. Gunakan normal lokal sebagai zenit. Selaraskan highlight air, warna awan, bayangan, dan cakram matahari dengan satu sumber arah.
- Gunakan satu sumber bayangan dinamis untuk area sekitar pemain. Pusatkan area shadow map pada area yang tampak, stabilkan pergeserannya, lalu sesuaikan bias berdasarkan skala aktual. Tambahkan oklusi lembut di bawah ban, kaki mesin, pot dan atap. Jangan memanggang bayangan matahari tetap pada bangunan yang dilalui saat sore.
- Pakai lingkungan pantulan terfilter untuk cat, baja dan kaca. Mulai dari alur warna linear, tekstur warna sRGB, data normal dan roughness nonwarna, satu tahap tone mapping dan satu konversi ke keluaran layar. Pastikan foto dari render target tidak mendapat koreksi dua kali. Kalibrasi dengan bidang krem, ban hitam dan bola krom di scene uji lokal.
- Gunakan emissive untuk bohlam, lampu belakang dan signage. Tambahkan cahaya yang benar-benar mengenai objek hanya di lokasi yang membutuhkan, seperti lantai mesin dan kap mobil. Gunakan bloom selektif tipis bila huruf dan pita tetap tajam. Pastikan lampu menyala tetap terbaca dengan bloom mati.

| Temuan | Arah dan suasana awal untuk disetel | Apa yang harus tetap terlihat |
| --- | --- | --- |
| 0 | Sore cerah, matahari sekitar 38° di atas horizon, isian biru langit. | Cat kuning masih memiliki detail, bayangan ban melekat dan awan memiliki gradasi. |
| 1 | Cahaya madu sekitar 23°, bayangan lebih panjang, jendela toko mulai menyala. | Daun tembus cahaya di tepi, bentuk bengkel tetap terbaca dari sisi teduh. |
| 2 | Matahari sekitar 9°, persik di horizon, zenit mulai ungu lembut. | Jalan dan kursi bulan punya kontras. Pantulan air memanjang ke arah sumber. |
| 3 | Matahari turun di bawah horizon. Redupkan direct light sebelum melintasi tanah. Ganti dengan isian senja dan lampu lokasi. | Mobil tetap kuning, jalan terbaca, lampu arcade menjadi tujuan terjelas. |

Transisi berlangsung 5–8 detik sambil pemain bergerak. Jika dua item didapat berdekatan, lanjutkan dari kondisi saat ini. Pada reload gunakan fase yang sesuai inventaris, bukan jam perangkat. Hindari exposure yang memompa saat melihat matahari atau masuk kios.

### 6D. Lingkungan hidup yang bereaksi

**Awan dan udara.** Buat kubah langit bergradasi dengan dua lapis awan kumulus yang punya dasar teduh kebiruan, puncak terang, tepi tembus cahaya, dan sela langit biru. Gunakan bentuk bervolume sederhana dengan pencahayaan lembut atau kumpulan impostor dari beberapa sudut. Jaga paralaks terhadap horizon dan gerak lambat yang tidak seragam. Pada tampilan globe, tempatkan sebagian awan di luar bola. Selama pendaratan, pudarkan awan yang berpotongan dengan kamera. Hindari tumpukan bola putih, bidang persegi terlihat, atau awan yang berputar mengikuti setir. Kabut tipis hanya menyatukan warna objek jauh dengan langit.

**Air dan garis pantai.** Potong teluk dangkal pada medan di kiri dan kanan jembatan. Gunakan permukaan air yang ikut kelengkungan lokal, sedikit di bawah bibir pantai. Buat tepian berlapis pasir basah, batu dan rumput. Dasar cerah terlihat di tepi lalu memudar menjadi toska lebih gelap di tengah. Campurkan dua pola riak berlainan arah dan ukuran. Pantulan langit menguat saat sudut pandang rendah. Batasi busa mengikuti tepian atau batu dengan mask kedalaman yang dilukis atau dihitung. Hindari garis busa di tengah air dan kilatan putih yang bergetar. Gunakan pantulan lingkungan sebagai dasar. Refleksi tambahan hanya untuk perangkat yang lolos pengujian. Jangan merender ulang seluruh planet untuk tiap bidang air.

**Vegetasi dan angin.** Bentuk tiga kelompok utama berupa kelapa berdaun panjang, kamboja bercabang, serta rumput dan bunga rendah di tepi jalan. Buat paling sedikit tiga variasi siluet untuk pohon dominan. Sebar dengan seed tetap dalam rumpun yang memiliki ruang negatif. Orientasikan akar mengikuti normal bola dan tanam sedikit di medan. Batang dekat kamera punya percabangan dan tekstur. Gerak angin paling kuat di ujung daun, nol di akar. Gunakan medan angin yang sama untuk rumput, bendera, riak, dan kanopi, dengan perbedaan fase dan amplitudo. Pertahankan bentuk tajuk saat LOD berubah. Jangan menutupi papan arah atau benda misi.

**Bangunan.** Modelkan volume sudut, ketebalan atap, kusen, ambang, engsel, dan bayangan di bawah teritis. Di bengkel, buat seng toska yang mulai aus, kanopi merah-krem, rak ban dan meja alat. Di pasar, buat kotak kaset, kabel listrik pendek dan lampu dengan kap. Di bukit, kubah observatorium punya sambungan panel dan rel. Di arcade, gunakan enamel, kaca berbingkai dan lampu pijar kecil dengan dudukan masing-masing. Jendela dekat memperlihatkan lapisan interior sederhana. Dari jauh cukup pertahankan bentuk atap dan warna landmark. Jangan biarkan properti kecil menyerupai item misi.

**Jalan dan jembatan.** Variasikan ubin dalam kelompok, beri nat dan bekas ban halus di tempat yang sering dilewati. Jembatan memiliki papan melintang, pagar rendah, kepala baut serta tali tambat. Gunakan perbedaan roughness untuk membedakan permukaan lembap dan kering. Simulasikan benturan kecil di suspensi saat roda melintasi sambungan. Jangan mengguncang horizon. Buat collider tepi sungai dan pagar sesuai batas terlihat. Jika mobil terselip, arahkan kembali ke jalan aman tanpa menghapus progres.

### 6E. Mobil, karakter dan mesin capit

**Mobil utama** — Roadster mungil terbuka, lebar awal 1,55 unit, panjang 2,65 unit. Cat kuning berlapis clearcoat, bumper enamel krem, lampu bundar berlensa, velg logam, ban karet dengan alur di sisi yang tampak, pelat PIKO-01, dan koper mint bertali kulit. Sisakan ruang di rak agar tiga barang bisa terlihat satu per satu. Garis pantulan harus menyapu spatbor mengikuti sudut kamera. Gunakan bevel pada tepi yang menangkap cahaya. Hindari mengkilapkan jok, ban dan cat dengan nilai sama.

| Bahan | Roughness awal | Isyarat visual saat diuji |
| --- | --- | --- |
| Cat dengan pernis | 0,22–0,36 untuk dasar, lapisan luar lebih halus | Pantulan berlanjut saat melewati sambungan kap. Warna lokal tetap kuat. |
| Krom atau baja | 0,16–0,35 | Menangkap garis horizon. Gunakan metalness tinggi hanya pada logam telanjang. |
| Ban dan karet | 0,70–0,90 | Sisi ban lebih terang dari telapak, tetap punya detail di tempat teduh. |
| Kayu dan kain | 0,55–0,90 | Arah serat dan jahitan mengikuti bentuk benda. |
| Kaca arcade | 0,08–0,20 | Pantulan tipis di tepi, hadiah mudah dibaca. Siapkan material murah untuk HP. |

**Animasi** — Pisahkan pivot kemudi dan putaran roda depan. Roda berputar sesuai jarak bertanda dibagi radius ban. Suspensi menyerap perubahan kecil permukaan dengan peredam. Perlihatkan pitch ringan saat mengerem dan roll kecil saat menikung. Lampu rem menyala segera. Kopernya sedikit tertinggal ketika mobil start lalu kembali stabil. Jangan sampai roda mengambang atau menembus spatbor pada belokan penuh.

**Piko** — Kucing oranye dengan satu telinga terlipat, kacamata montir toska dan overall denim. Siluet terbaca dari belakang. Kedua kaki depan menyentuh setir. Kedipan, telinga dan ekor bereaksi pada momen yang sesuai. Saat mobil berhenti dekat objek penting, Piko meliriknya sekilas. Klakson tiga kali di luar pasar memberi kacamata hitam. Untuk lelucon di komidi putar, tampilkan Piko di kursi hanya selama mobil parkir dan kembalikan sebelum kendaraan bergerak. Jangan munculkan dua Piko sekaligus.

**Mesin** — Pisahkan rel X, carriage Z, kabel gulung, kepala capit, tiga engsel jari, tombol berpegas, pintu hadiah, printer, dan titik ikat pita. Sinkronkan kontak dengan bunyi. Saat hadiah pertama naik, pita yang masih kendur mulai terbuka. Setelah tegang, hadiah kedua lalu ketiga ikut naik. Animasi pertama sekitar 0,5 detik, jeda komedi 0,35 detik, kedua hadiah lain menyusul berselisih 0,2 detik. Pita harus melekat pada tiga titik ikat sepanjang animasi. Jaga keterbacaan tulisan “SEMUANYA” selama pemain menginginkannya.

**Alur aset** — Kerjakan model utama di Blender atau buat geometri prosedural setara. Simpan sumber yang bisa diedit. Ekspor glTF/GLB dengan skala konsisten, transform bersih, UV, normal, pivot dan nama node eksplisit. Pertahankan node bergerak saat optimasi. Gunakan instancing per wilayah untuk pohon, lampu, dan properti kecil. Buat LOD dekat, menengah dan globe berdasarkan ukuran di layar. Periksa warna, orientasi, sumbu roda dan animasi setelah ekspor di Three.js. Sertakan daftar asal aset, lisensi, ukuran unduh, dan penggunaannya. Jangan bergantung pada layanan pembuat aset saat game berjalan.

### 6F. Kendali, gerak dan kamera

- Gunakan WASD atau tombol panah untuk mengemudi. W maju, S rem lalu mundur, A/D membelok, E atau Enter berinteraksi, H klakson, R kembali ke jalan, Esc bantuan atau jeda. Shift dapat memberi dorongan singkat di jalan lurus. Jangan jadikan boost persyaratan. Matikan penanganan tombol game saat fokus di formulir atau surat.
- Di HP, gunakan joystick virtual kiri dan tombol gas, rem/mundur, serta aksi di kanan. Saat diam, joystick dapat membelokkan mobil di tempat. Tambahkan mode gas otomatis pelan di pengaturan. Dukung beberapa pointer aktif, pointer capture, pointercancel, dan pelepasan semua tombol ketika halaman kehilangan fokus. Batasi touch-action none pada kontrol permainan.
- Tempatkan tujuan singkat dan tiga slot barang di kiri atas, audio, bantuan, dan reset di kanan atas. Tampilkan panduan desktop saat pertama masuk lalu lipat setelah input pertama. Di HP hormati safe area dan gunakan target sentuh minimal 44 × 44 px. Sisakan area tengah untuk kendaraan dan jalan. Pindahkan kontrol saat masuk mesin capit.
- Bangun pengendali kendaraan arcade pada permukaan bola. Simpan posisi relatif pusat planet, normal lokal dan arah maju tangensial. Putar kemudi di sekitar normal lokal. Gerakkan mobil sepanjang busur sejauh kecepatan × delta waktu. Rotasikan posisi dan arah maju dengan rotasi yang sama di sekitar sumbu normalize(cross(normal,forward)). Normalisasi kembali, proyeksikan arah maju ke bidang singgung baru, dan orientasikan chassis dengan quaternion. Jangan bergantung pada world-up konstan.
- Gunakan langkah simulasi tetap 1/60 detik, batasi akumulasi ketika tab aktif kembali. Mulai dengan kecepatan puncak 5,5 unit/detik, mundur 2,2, serta 60% kecepatan di rumput. Kalibrasi saat playtest. Tambahkan akselerasi, gesekan, roda mengikuti jarak, dan sedikit kemiringan bodi saat berbelok. Gunakan collider sederhana untuk bangunan dan pohon besar. Hindari mobil tersangkut pada rumput dekoratif.
- Kamera perspektif di belakang mobil sekitar 5,5 unit dan 3 unit di atas permukaan, FOV awal 50°. Fokus 3 unit ke depan. Interpolasi posisi serta rotasi mengikuti normal lokal dengan damping berbasis waktu. Cegah roll mendadak, kamera masuk tanah, atau bangunan menghalangi pemain. Saat mundur, kamera tetap di belakang mobil. Di HP naikkan kamera sedikit bila jalan tertutup UI.
- Reset mengembalikan mobil ke titik jalan aman terbaru dengan kemajuan tetap utuh. Saat pause, hentikan simulasi, audio, dan input. Simpan hanya ID temuan berurutan, checkpoint aman dan status fase lokal per undangan. Validasi data saat reload. Jika reload terjadi saat capit bergerak, pulihkan awal percobaan. Jangan simpan token undangan, draf atau foto di localStorage.

**Aksesibilitas**

Dukung navigasi keyboard, fokus terlihat, urutan Tab logis, petunjuk teks, dan aria-live polite untuk status penting. Hindari kilatan dan getaran kamera. Reduced motion mematikan putaran idle, pantulan HUD, ayunan kamera dan transisi panjang. Sediakan jalur alternatif berbasis tombol dalam mode ringan.

### 6G. SFX, musik dan tata suara interaktif

**Tujuan pendengaran** — Dengan mata tertutup, pendengar bisa membedakan mobil melewati kayu, mengerem di atas paving, lalu mendapat jawaban dari bengkel. Saat audio dimatikan, pemain tetap memperoleh semua informasi yang dibutuhkan.

**Adegan acuan delapan detik untuk produksi dan uji dengar**

| Waktu demo | Yang terdengar dari kursi pengemudi |
| --- | --- |
| 0–3,2 detik | Dengung rendah mobil kecil, air beriak di kanan dan kiri. Ada bunyi sambungan papan ketika ban depan dan belakang lewat. |
| 3,2–5,4 detik | Ketukan terakhir di ujung jembatan. Suara gelinding berubah jadi gesekan halus di paving. Mesin melambat dan koper berderit pelan. |
| 5,4–6,7 detik | Klakson karet pendek. Bebek di bengkel menjawab sedikit lebih rendah dari arah kiri. |
| 6,7–8 detik | Mesin idle lembut. Terdengar ombak kecil, angin dan bunyi alat bengkel yang jauh. |

Ini urutan untuk demonstrasi. Saat bermain, picu setiap lapisan dari posisi roda, throttle, jarak, dan aksi sebenarnya. Jangan memutar satu rekaman panjang yang terus berjalan saat mobil berhenti atau mundur.

**Daftar produksi efek** — Rekam atau hasilkan setiap sumber secara terpisah. Untuk Sound, jelaskan sumber fisik, urutan bunyi, durasi, jarak mikrofon dan karakter ruang. Minta bunyi tanpa dialog atau musik untuk efek. Simpan master WAV, ekspor format web yang teruji, pertahankan ekor bunyi dan periksa sambungan dengan headphone. Gunakan musik instrumental orisinal atau berlisensi.

| Sumber | Bahan dan durasi awal | Logika saat bermain |
| --- | --- | --- |
| Mobil | Loop idle, melaju rendah dan melaju cepat 5–8 detik per lapisan. Satu bunyi starter mekanik. | Crossfade halus menurut beban dan laju. Saat gas dilepas, mesin turun lebih dahulu lalu roda melambat. Jangan memulai ulang sampel setiap frame. |
| Permukaan jalan | Loop pendek paving, rumput dan kayu. 3 variasi ketukan papan serta bunyi koper. | Ambil tipe permukaan di titik roda. Jarak antarsumbu dibagi kecepatan memberi selang benturan depan dan belakang. Saat berhenti hentikan loop roda. |
| Pesisir dan pasar | Air dekat pantai, desir daun dan suasana lorong kios. Loop stereo 15–25 detik. | Air menguat saat mendekati jembatan. Redupkan bunyi dari lokasi di sisi lain planet. Jangan memosisikan ulang sumber berdasarkan putaran kamera. |
| Karakter dan pencarian | Klakson karet 0,3 detik, dua balasan berbeda, klik kaset, laci, ratchet komidi putar. | Jawaban kios datang dari kios yang tepat. Batasi pengulangan saat tombol ditahan. Jika dua bunyi bertabrakan, utamakan petunjuk. |
| Koin dan kabinet | Logam memantul dua kali, slot mengunci, relay, tombol plastik, motor rel dan rem. | Gunakan fase start, loop, stop untuk motor. Saat X terkunci, beri klik pendek. Saat Z aktif, ubah karakter motor secukupnya. |
| Capit dan pita | Winch turun, engsel menutup, sentuhan kain, gesek pita, dua beban lembut menyusul. | Tempelkan bunyi pada frame kontak. Jika gagal, beri bunyi koin kembali tanpa buzzer menghukum. |
| Hadiah dan surat | Gerigi printer, kertas bergeser, sobekan pendek, lipatan amplop. | Beri ruang hening sebelum “SEMUANYA”. Nada terakhir hanya saat amplop dibuka. Tidak ada efek menang atau kalah pada pilihan balasan. |

**Contoh brief Sound siap pakai**

> Bunyi klakson bebek karet antik sepanjang 0,5 detik, satu remasan pendek dari jarak setengah meter. Nada naik sedikit lalu turun dengan desis udara lembut di akhir. Lucu, bulat, tidak menusuk. Rekaman kering, tanpa gema, musik, atau suara lain.

> Suasana pesisir tropis tenang selama 20 detik, perspektif stereo dari atas jembatan setinggi satu meter. Riak kecil menyentuh batu di sisi kiri dan kanan, angin sangat lembut di daun kelapa. Awal dan akhir serupa untuk loop. Tanpa ombak besar, percakapan, kendaraan, atau musik.

> Motor mesin capit mini bergerak di rel logam, durasi 4 detik. Relay kecil berbunyi di awal, dengung stabil dari detik 0,4 sampai 3,5, kemudian rem mekanis halus. Perspektif dekat dari balik kaca, tanpa ruangan bising atau musik.

**Musik** — Tema instrumental arcade orisinal yang ringan, sekitar 92–100 BPM. Gunakan warna elektrik lembut, perkusi sikat, bass bulat dan mallet kayu. Minta motif empat nada yang mudah diingat beserta empat potongan pendek terpisah. Tiga nada pertama mengikuti urutan penemuan, nada keempat menyelesaikan frasa saat surat dibuka. Arahkan versi jalan, mesin dan surat menggunakan motif yang sama. Lepas perkusi saat mengangkat hadiah. Saat membaca, pertahankan lapisan tipis atau hening. Jangan membuat loop kemenangan yang terus berulang.

**Mix dan kendali**

- Kelola satu AudioContext dan bus master, musik, ambience, kendaraan, efek dan antarmuka. Sediakan “Aktifkan suara”, mute global dan slider musik serta efek. Hormati preferensi setelah reload tanpa melewati aturan aktivasi browser. Rentangkan perubahan gain sekitar 30–100 ms agar tidak berbunyi klik. Hentikan audio saat tab tersembunyi dan pulihkan tanpa menumpuk sumber.
- Gunakan sumber mono terarah untuk kios dan komidi putar. Gunakan listener dengan orientasi kamera dan posisi dekat pengemudi. Gunakan jarak busur atau pemeriksaan zona untuk menahan kebocoran audio antarlokasi. Buat klakson dan konfirmasi UI tetap jelas dalam mono. Pasangannya berupa gerak visual atau teks.
- Saat petunjuk dan koin berbunyi, turunkan musik sekitar 3–5 dB dan pulihkan perlahan selama 300–600 ms. Hindari limiter yang terus bekerja. Sisakan headroom dan periksa rekaman keluaran akhir, target puncak maksimal −1 dBTP bila meter tersedia. Jangan mengklaim pengukuran tanpa hasil. Uji di speaker HP volume kecil, headphone, mono dan mode senyap.
- Beri variasi kecil pada ketukan acak tanpa mengubah motif musik atau kode petunjuk. Batasi jumlah suara serentak, hentikan ambience jauh terlebih dahulu. Saat file gagal dimuat, lanjutkan permainan, tangani kegagalan decode, dan jangan menampilkan status sukses audio palsu.

## 7. Arsitektur yang harus dipakai

Bangun satu aplikasi TypeScript di satu repositori. Periksa isi folder lebih dulu. Pertahankan pekerjaan yang sudah ada. Kalau kosong, buat proyek dari awal. Gunakan versi stabil yang kompatibel satu sama lain dan simpan lockfile.

| Bagian | Keputusan |
| --- | --- |
| Frontend | Next.js App Router. Gunakan HTML semantik untuk semua teks, tombol, formulir, dan hasil cetak. |
| Styling | Tailwind CSS dan variabel CSS untuk warna, huruf, jarak, serta animasi antarmuka. |
| Dunia 3D | Three.js langsung dalam satu komponen client yang dimuat dinamis. Pakai satu canvas WebGL dan satu render loop. |
| Backend | Node.js lewat Route Handlers Next.js dengan runtime Node. Jalankan logika akses, validasi, dan penyimpanan di server. |
| Database | PostgreSQL dengan driver pg, pool koneksi yang dipakai ulang, migrasi SQL dan kueri berparameter. |
| Aset | Gunakan GLB orisinal untuk mobil, Piko, bangunan dan mesin utama. Gunakan geometri prosedural untuk dunia dinamis sesuai bagian 6. Kelola audio dengan Web Audio API dan aset lokal berlisensi jelas. Hindari ketergantungan pada URL eksternal saat bermain. |

Pisahkan tiga tanggung jawab. React mengelola alur layar dan aksesibilitas. Three.js mengelola kamera, objek, input kontinu, serta render. Server mengelola undangan dan jawaban. Kirim peristiwa antarbagian hanya saat keadaan berubah. Hindari setState React setiap frame. Saat berpindah babak, hentikan animasi lama dan lepas resource GPU, listener, audio, serta render target yang tidak dipakai.

Gunakan struktur sederhana. Letakkan halaman dan endpoint di app/, tampilan di components/, scene serta perhitungan puzzle murni di game/, konfigurasi privat di content/, akses database dan sesi di lib/server/, migrasi di db/, perintah pemilik di scripts/, dan tes di tests/. Sesuaikan dengan struktur proyek yang sudah ada.

## 8. Undangan privat dan balasan

Bangun untuk satu pengirim dan satu penerima per undangan. Tanpa registrasi, dashboard publik, pelacak analitik, atau akses kamera sungguhan. Kamera dalam permainan sepenuhnya virtual.

### Akses

- Buat perintah lokal `npm run invite:create` untuk membuat tautan acak dengan masa berlaku bawaan 30 hari. Gunakan 32 byte acak dari Node crypto dan simpan hanya hash SHA-256 token. Cetak tautan lengkap satu kali ke terminal pemilik.
- Bentuk tautan `https://domain.example/#invite=<token>`. Halaman awal memakai judul dan pratinjau umum. Baca token di browser, segera bersihkan fragmen dengan history.replaceState, lalu tukarkan lewat POST same-origin. Simpan token di memori hanya selama upaya masuk. Jangan log URL privat, body, atau cookie.
- Izinkan tautan dibuka ulang sampai kedaluwarsa atau dicabut. Buat sesi acak berumur terbatas melalui cookie HttpOnly, SameSite=Lax, Secure di produksi. Simpan hash sesi di server. Periksa sesi, masa berlaku dan status undangan di setiap akses privat. Validasi Origin untuk operasi tulis. Batasi percobaan berulang.
- Pisahkan konten personal dari bundle client publik, HTML awal, metadata, aset statis, dan repositori. Pakai konfigurasi server lokal yang diabaikan Git serta contoh fiktif. Sajikan konten privat setelah otorisasi dengan Cache-Control: private, no-store. Tambahkan noindex dan kebijakan referrer no-referrer.
- Tampilkan pesan ramah jika akses tidak valid. Sediakan mode demo lokal dengan konten fiktif dan tanpa penulisan balasan asli. Matikan demo di produksi. Jelaskan di README bahwa siapa pun yang memegang tautan aktif bisa membukanya.

### Model data minimum

| Tabel | Kolom dan batasan |
| --- | --- |
| invitations | id UUID PRIMARY KEY, token_hash TEXT UNIQUE NOT NULL, created_at TIMESTAMPTZ, expires_at TIMESTAMPTZ NOT NULL, revoked_at TIMESTAMPTZ nullable |
| sessions | token_hash TEXT PRIMARY KEY, invitation_id UUID REFERENCES invitations ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL |
| replies | invitation_id UUID PRIMARY KEY REFERENCES invitations ON DELETE CASCADE, choice TEXT NOT NULL dengan CHECK untuk yes, time, friends, note TEXT opsional maksimal 500 karakter, created_at TIMESTAMPTZ NOT NULL |

Gunakan waktu server dan default yang sesuai. Tampilkan ID undangan di terminal pemilik saat tautan dibuat. Jelaskan sebelum pengiriman bahwa balasan disimpan sampai pemilik menghapusnya. Kedaluwarsa tautan menghentikan akses, tanpa menghapus balasan. Jangan simpan foto, IP, detail perangkat, riwayat klik, atau jawaban yang belum dikirim.

### Kontrak API

| Endpoint | Perilaku |
| --- | --- |
| POST /api/session | Terima token, validasi, set cookie, kembalikan 204. Tolak tautan tidak valid dengan pesan umum. |
| GET /api/story | Setelah autentikasi, kembalikan konten personal, kunci progres nonrahasia, dan boolean alreadyReplied. Jangan kembalikan isi jawaban. |
| POST /api/reply | Terima hanya choice dan note opsional. Ambil invitation_id dari sesi. Tolak pilihan asing, tipe salah dan catatan terlalu panjang. Simpan sekali secara atomik. |

Terapkan batas ukuran body. Render catatan sebagai teks biasa. Gunakan unique constraint dan INSERT ... ON CONFLICT DO NOTHING. Balas 201 setelah commit pertama. Jika sudah ada respons, beri status alreadyReplied tanpa menimpanya. Tangani input salah, sesi habis, rate limit dan gangguan server secara terpisah. Saat jaringan putus, pertahankan draf di memori dan sediakan tombol coba lagi. Jangan tampilkan sukses sebelum server mengonfirmasi.

Sediakan `npm run reply:read -- <invitation-id>` khusus terminal pemilik untuk membaca balasan. Sediakan perintah mencabut tautan dan menghapus data undangan berdasarkan ID dengan konfirmasi eksplisit. Dokumentasikan waktu penyimpanan data dan cara menghapusnya. Jangan buat endpoint publik untuk membaca balasan.

## 9. Performa dan mode ringan

### Anggaran render awal

Jadikan angka berikut target optimasi, lalu ukur pada build produksi. Gunakan tingkat otomatis dengan pilihan manual. Tentukan berdasarkan kemampuan yang terukur, bukan nama perangkat. Jangan menurunkan kualitas hanya karena satu frame lambat saat memuat aset.

| Profil | Target | Batas awal | Efek yang dipertahankan |
| --- | --- | --- | --- |
| Hemat 3D | 30 FPS | DPR 0,85–1,0. Sekitar 90 draw call dan 120 ribu segitiga tampak. | Langit berlapis, bayangan kontak, air dengan satu pola riak, tajuk sederhana, semua interaksi. |
| Seimbang | 30–60 FPS | DPR 1–1,5. Sekitar 150 draw call dan 250 ribu segitiga. | Bayangan dinamis lokal 1024, dua lapis riak, gerak ujung daun, lingkungan pantul. |
| Tinggi | 60 FPS | DPR sampai 2. Sekitar 230 draw call dan 500 ribu segitiga. | Bayangan lokal 2048, material mobil lebih rinci, awan lebih kaya, pantulan dan bloom selektif bila masih lancar. |

- Target transfer awal maksimum 4 MB terkompresi sampai planet bisa disentuh, termasuk JavaScript dan aset awal. Target 12 MB kumulatif sampai siap mengemudi, di luar audio opsional. Gunakan aset globe ringan sejak awal. Muat detail bengkel selama transisi, lalu lokasi terdekat berdasarkan jarak. Jika target terlewati, laporkan sumber biaya terbesar dan optimasinya. Jangan mengunduh berkas referensi, master WAV, model sumber, atau tekstur resolusi penuh saat memuat halaman.
- Gunakan tekstur terkompresi jika menguntungkan setelah memperhitungkan decoder. Hindari mengunggah semua tekstur untuk semua area sekaligus. Hitung alokasi render target foto dan shadow map. Lepaskan buffer tangkapan setelah foto selesai. Jangan menduplikasi renderer atau menyimpan framebuffer penuh terus-menerus demi tiga foto.
- Catat p50 dan p95 waktu frame, persentase frame lambat, jumlah draw call, segitiga, tekstur, serta transfer dingin. Ambil sampel per adegan setelah pemanasan. Target p95 awal ≤ 36 ms pada mode 30 FPS dan ≤ 19 ms pada mode 60 FPS. Kurangi efek bila anggaran terlewati terus selama 3 detik. Tunggu minimal 10 detik stabil sebelum menaikkan profil. Jangan mengubah ketepatan simulasi atau ukuran HUD saat DPR diturunkan.

### Ketahanan dan akses alternatif

- Targetkan 30 FPS stabil pada ponsel kelas menengah dan 60 FPS di desktop yang memadai. Batasi DPR awal ponsel ke 1,5. Gunakan instancing untuk rumput, pepohonan, lampu, dan ubin berulang. Sembunyikan detail di sisi jauh planet. Gunakan satu sumber bayangan utama dan bayangan kontak murah. Turunkan detail vegetasi dan resolusi lebih dulu saat performa turun.
- Muat tampilan awal dan tombol aksesibilitas lebih dulu. Gunakan globe dan mobil yang sama untuk intro serta perjalanan. Muat bagian dalam mesin capit saat mendekati arcade. Beri status pemuatan yang jujur dan aksi coba ulang. Jangan gunakan progress palsu. Hentikan render ketika tab tersembunyi atau surat sepenuhnya menutupi dunia.
- Mode ringan harus bisa dipilih sendiri atau muncul saat WebGL gagal. Gunakan peta ilustrasi HTML/SVG dengan tombol tujuan. Pertahankan tebak antena, respons kios, kursi bulan, dan pilihan menggeser capit di grid 3 × 3. Sediakan teks posisi, bantuan bidik, dan hasil yang sama. Semua jalur tetap bisa membaca surat tanpa perlu kendali motorik presisi.
- Tangani resize, perubahan orientasi, keyboard virtual, kehilangan konteks GPU, kegagalan audio dan localStorage yang tidak tersedia. Jangan memaksa landscape. Saat ukuran layar berubah, pertahankan progres dan arah mobil.

## 10. Urutan pengerjaan

1. **Uji inti berkendara.** Buat globe, jalan melengkung, mobil, kamera mengikuti, penunjuk arah, dan jembatan teluk dan satu bengkel interaktif. Selesaikan tampilan serta bunyi dari mendarat hingga mengambil joystick. Bandingkan dengan acuan bagian 1 dan perbaiki sebelum memperluas peta. Uji satu putaran penuh dan sisi planet yang berlawanan sebelum menambah dekorasi.
2. **Selesaikan pencarian.** Implementasikan tiga lokasi dan interaksi berbeda, inventaris, bantuan, perubahan waktu, tiga foto, checkpoint dan akses arcade. Uji urutan acak.
3. **Bangun game kedua.** Kerjakan transisi parkir, kendali X/Z, collision, percobaan ulang, pita yang saling terhubung, tiket, dan surat. Uji seluruh kemungkinan hadiah.
4. **Hubungkan backend.** Tambahkan migrasi, tautan privat, sesi dan penyimpanan balasan. Pisahkan demo dari data produksi. Tangani duplikasi dan jaringan gagal.
5. **Poles dan ukur.** Perbaiki framing, nuansa kendali, efek suara, pencahayaan, keterbacaan petunjuk, aksesibilitas dan mode ringan. Jalankan tes serta build produksi. Jangan deploy publik, mengirim tautan, atau menghubungi penerima tanpa instruksi pemilik.

## 11. Kriteria selesai

Sediakan tes otomatis kecil untuk matematika gerak di bola, rute panah, logika inventaris, mesin capit, dan API. Gunakan database uji terpisah. Lengkapi dengan playtest lintas ukuran layar. Laporkan hasil aktual.

- [ ] Klik dan drag planet dibedakan. Mulai dari sisi belakang menghasilkan posisi spawn dan orientasi yang sama. Tidak ada overlay penjualan atau portofolio.
- [ ] Radius mobil stabil selama satu putaran. Arah maju tetap tegak lurus normal. Kamera tidak terbalik saat melewati bujur ±180° atau kutub. Reset tidak menghapus benda.
- [ ] Uji panah dengan target di depan, kanan, belakang, kiri, simpang, sisi berlawanan, dan tepat di posisi pemain. Tidak ada NaN atau putaran penuh akibat perpindahan sudut. Panah hilang di zona pencarian dan aktif kembali saat keluar.
- [ ] Ketiga benda bisa ditemukan dalam enam urutan. Item yang sama tidak bisa ditambahkan dua kali. Pencarian pasar berhasil tanpa suara. Masuk arcade lebih awal tidak membuat pemain buntu.
- [ ] Kontrol kemudi berhenti saat pindah ke mesin capit. Setiap hadiah dapat dijangkau. Uji satu kegagalan, bantuan, lepas kontrol, dan ketiga posisi awal pita. Satu koin selalu cukup.
- [ ] Tiga foto tercetak sesuai urutan temuan dan bingkai keempat kosong. Surat langsung punya pembuka yang sesuai. Detail kosong tidak meninggalkan placeholder. Baca ulang dan main lagi tidak menggandakan balasan.
- [ ] Seluruh pengalaman tersedia dengan keyboard, bantuan, mode ringan dan reduced motion. Uji layar 360 × 800, 390 × 844, 768 × 1024, 1440 × 900 serta landscape pendek. Periksa nama panjang dan keyboard virtual.
- [ ] Tanpa sesi, konten personal dan API privat tidak dapat dibaca. Tautan kedaluwarsa atau dicabut ditolak. Nama dan surat tidak muncul di pratinjau tautan atau file JavaScript publik.
- [ ] Memilih radio saja tidak menyimpan jawaban. Dua request bersamaan menghasilkan tepat satu baris. Input salah dan pesan 501 karakter ditolak. Gangguan jaringan mempertahankan draf dan memberi kesempatan mencoba lagi.
- [ ] Lint, typecheck, tes, migrasi database uji, dan build produksi lulus. Periksa console browser, navigasi dengan sentuh, suara sesudah interaksi, reduced motion, dan fallback WebGL. Bedakan hasil emulator dari pengujian perangkat fisik.

### Pemeriksaan visual dan audio yang wajib dilakukan

Gunakan demo fiktif dengan seed tetap. Simpan posisi kamera dan fase waktu untuk membandingkan perbaikan di sudut yang sama. Siapkan cara khusus pengembangan untuk melompat ke checkpoint lokal. Jangan menyediakan akses pintas ke konten privat atau API produksi.

1. **Rekam perjalanan pendek.** Putar globe, masuk ke mobil, lintasi jembatan, rem, bunyikan klakson, lalu putar kemudi di tempat. Bandingkan adegan jembatan dengan gambar konsep pada ukuran besar serta layar HP. Periksa arah cahaya, pijakan ban, lengkung horizon, rasio mobil terhadap layar, dan ruang jalan. Pastikan detail tidak berkilau liar atau menghilang saat bergerak.
2. **Tinjau semua fase.** Ambil gambar globe, jembatan, pasar, bukit, parkir senja, bidikan capit, pita terangkat, serta surat sebelum dan sesudah keyboard tampil. Periksa kontras di tempat paling terang dan gelap. Di setiap gambar, nilai keseimbangan, ruang kosong, ritme, dan pengelompokan. Untuk masalah yang terlihat, catat pengamatan, dampak, perbaikan, lalu ambil gambar ulang. Lulus jika tujuan berikut dan kontrol utama langsung dapat ditemukan.
3. **Dengarkan dan bandingkan.** Rekam keluaran game selama demonstrasi jembatan dan satu ronde capit. Uji berhenti di tengah papan, mundur, menekan klakson berulang, membatalkan gerak rel, pindah tab, resume, dan membuka surat dua kali. Pastikan suara tidak tertinggal, terduplikasi, terpotong, atau membuat petunjuk hilang. Dengarkan sedikitnya dua putaran setiap loop utama.
4. **Uji beban nyata.** Bandingkan sesi pertama dengan tiga kali main ulang. Pantau apakah jumlah objek GPU, listener dan sumber audio kembali stabil. Uji koneksi lambat, pemuatan gagal dan kehilangan konteks. Catat browser, perangkat, profil, resolusi, angka aktual, kekurangan, dan bukti setelah perbaikan. Jika alat perekaman tidak tersedia, dokumentasikan observasi langsung dan batasnya.

## 12. Hasil yang harus diserahkan

Berikan proyek lengkap, lockfile, migrasi SQL, .env.example tanpa rahasia, contoh personalisasi, aset orisinal, tes, dan README berbahasa Indonesia. Sertakan perintah nyata untuk instalasi, konfigurasi PostgreSQL, menjalankan demo, mengganti teks, migrasi, membuat tautan, membaca balasan, mencabut akses, menghapus data, dan build produksi.

Sertakan pratinjau lokal agar pemilik bisa memeriksa nama, nada surat, dan ajakan sebelum membagikan tautan. Akhiri dengan ringkasan fitur yang benar-benar berjalan, lokasi konfigurasi personal, langkah menjalankan dari checkout bersih, hasil tes, serta batas yang belum terverifikasi. Sertakan laporan visual dan audio bagian 11 dengan tangkapan layar asli demo fiktif, hasil pengukuran yang tersedia, serta daftar aset beserta sumber dan lisensinya. Pisahkan ilustrasi konsep dari bukti permainan yang berjalan. Jangan mengklaim pengujian, FPS, atau deploy yang belum dilakukan.
