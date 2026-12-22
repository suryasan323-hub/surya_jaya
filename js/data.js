/* ============================================================================
   FILE: js/data.js
   FUNGSI UTAMA:
   Menyimpan seluruh data statis dan konfigurasi bisnis Pangkas Rambut Surya Jaya
   di satu tempat terpusat agar mudah dirawat tanpa mengubah struktur HTML/logika JS.

   FITUR DI DALAM FILE INI:
   1. Nomor kontak & WhatsApp resmi (WHATSAPP_NUMBER, DISPLAY_PHONE).
   2. Data profil & linimasa sejarah bisnis dari 2005 sampai sekarang (BRAND_STORY).
   3. Data 2 cabang resmi termasuk link Google Maps dan formasi kapster (BRANCHES).
   4. Kategori dan daftar harga 5 layanan resmi (CATEGORY_LABELS, SERVICES).
   5. Aturan tarif & jam layanan Home Service Pagi (HOME_SERVICE_MORNING_RULES).
   6. Daftar 5 pertanyaan umum pelanggan (FAQS).
   ============================================================================ */

window.SURYA_JAYA_DATA = (() => {
  // Nomor WhatsApp internasional (format wajib untuk tautan https://wa.me/...)
  const WHATSAPP_NUMBER = "6285717270276";

  // Nomor telepon/WhatsApp format baca untuk ditampilkan di antarmuka pengguna
  const DISPLAY_PHONE = "0857-1727-0276";

  // Profil sejarah perjalanan usaha (2005 -> 2022 -> 2024 -> Sekarang)
  // Input: tidak ada | Output: objek ringkasan, daftar milestone linimasa, dan catatan tim kapster
  const BRAND_STORY = {
    tagline: "Pangkas Rambut Asgar (Asli Garut) • Sejak 2005",
    summary:
      "Berawal dari merintis keterampilan cukur sejak 2005 saat ikut bekerja di tempat bos, pemilik memilih melangkah mandiri secara baik-baik ketika putra pemilik lama mulai ikut meneruskan usaha. Pada tahun 2022 lahirlah Pangkas Rambut Surya Jaya sebagai usaha sendiri, lalu di tahun 2024 berkembang membuka cabang kedua, Pangkas Rambut Surya Jaya Dua.",
    milestones: [
      {
        year: "2005",
        badge: "Awal Perjalanan",
        title: "Mulai Merintis Profesi Tukang Cukur",
        detail:
          "Menimba pengalaman selama 17 tahun bekerja di pangkas rambut bos, mengasah teknik cukur Asgar (Asli Garut) yang rapi, cepat, dan telaten."
      },
      {
        year: "2022",
        badge: "Cabang 1",
        title: "Berdiri Mandiri — Pangkas Rambut Surya Jaya",
        detail:
          "Undur diri secara baik-baik saat putra pemilik lama mulai meneruskan usaha, lalu resmi membuka gerai mandiri pertama Pangkas Rambut Surya Jaya."
      },
      {
        year: "2024",
        badge: "Cabang 2",
        title: "Ekspansi — Surya Jaya Dua",
        detail:
          "Berkat kepercayaan pelanggan setia, usaha berkembang dengan membuka cabang kedua dan didukung tim 3 kapster aktif yang saling bergiliran."
      },
      {
        year: "Sekarang",
        badge: "Layanan Lengkap",
        title: "2 Cabang & Home Service",
        detail:
          "Melayani cukur dewasa, anak, jenggot/kumis, semir rambut di kedua cabang setiap hari, serta Home Service Perorangan (pagi hari) dan Borongan (hotel/acara)."
      }
    ],
    teamNote:
      "Total 3 kapster aktif di 2 cabang: Owner bersama 1 rekan kapster bertugas di Cabang 2 (Surya Jaya Dua), sementara tim kapster lainnya bergantian/shift di Cabang 1 (Surya Jaya) agar kedua gerai tetap terlayani dengan baik."
  };

  // Daftar cabang resmi yang dirender ke kartu cabang, Hero, dropdown formulir, dan footer
  // Catatan: Alamat teks Cabang 1 dipertahankan sesuai kondisi saat ini, sedangkan Cabang 2 memakai link Maps resmi terbaru.
  const BRANCHES = [
    {
      id: "cabang-1",
      shortLabel: "Cabang 1",
      tag: "Cabang 1 • Berdiri 2022",
      name: "Pangkas Rambut Surya Jaya",
      // Alamat Cabang 1 dipertahankan sesuai data saat ini (terhubung ke Google Maps Cabang 1)
      address: "Titik lokasi lengkap tersedia di Google Maps Cabang 1",
      openHour: 7,
      closeHour: 22,
      // Jam operasional standar cabang (data statis terpisah dari verifikasi jadwal spesifik)
      standardHoursLabel: "Setiap Hari • 07:00 – 22:00 WIB",
      hoursLabel: "Setiap Hari • 07:00 – 22:00 WIB",
      // Kode sumber web untuk verifikasi jadwal spesifik / pagi via WhatsApp
      scheduleSourceCode: "WEB-SJ-C1",
      capsterSetup: "Sistem shift / bergantian antar kapster (1 kapster aktif per giliran)",
      busyNote:
        "Jam sibuk biasanya sore–malam sepulang kerja. Disarankan cek kondisi antrean via WhatsApp sebelum berangkat.",
      quietNote: "Waktu paling lengang biasanya pagi hingga siang hari (07:00 – 14:00 WIB).",
      phone: DISPLAY_PHONE,
      waNumber: WHATSAPP_NUMBER,
      facilities: ["Cukur Asgar Rapi", "Dewasa & Anak", "Cek Antrean WA", "Buka 07:00–22:00"],
      mapsUrl: "https://maps.app.goo.gl/ihmycAkdtp5WSxha7?g_st=aw",
      // Tautan halaman ulasan Google Maps untuk rating 4-5 bintang
      reviewUrl: "https://maps.app.goo.gl/ihmycAkdtp5WSxha7?g_st=aw",
      sharelocWaUrl:
        "https://wa.me/6285717270276?text=" +
        encodeURIComponent("[INFO LOKASI] Halo Pangkas Rambut Surya Jaya, boleh share titik lokasi (shareloc) Cabang 1?"),
      barbers: [
        { id: "c-shift", name: "Kapster Shift Cabang 1", specialty: "Rotasi Tim Surya Jaya" }
      ]
    },
    {
      id: "cabang-2",
      shortLabel: "Cabang 2",
      tag: "Cabang 2 • Berdiri 2024",
      name: "Pangkas Rambut Surya Jaya Dua",
      // Alamat Cabang 2 terhubung langsung ke tautan Google Maps resmi Cabang 2
      address: "Titik lokasi lengkap tersedia di Google Maps Cabang 2",
      openHour: 7,
      closeHour: 22,
      // Jam operasional standar cabang (data statis terpisah dari verifikasi jadwal spesifik)
      standardHoursLabel: "Setiap Hari • 07:00 – 22:00 WIB",
      hoursLabel: "Setiap Hari • 07:00 – 22:00 WIB",
      // Kode sumber web untuk verifikasi jadwal spesifik / pagi via WhatsApp
      scheduleSourceCode: "WEB-SJ-C2",
      capsterSetup: "Owner + 1 rekan kapster (pelayanan intensif & fleksibel)",
      busyNote:
        "Antrean cenderung ramai saat jam pulang kerja & akhir pekan. Tanya posisi antrean via WhatsApp sebelum berangkat.",
      quietNote: "Waktu paling nyaman tanpa menunggu lama biasanya pagi hingga awal sore (07:00 – 14:00 WIB).",
      phone: DISPLAY_PHONE,
      waNumber: WHATSAPP_NUMBER,
      facilities: ["Dikelola Owner & Rekan", "Buka 07:00–22:00", "Cukur Dewasa & Anak", "Home Service Pagi"],
      // Tautan Google Maps resmi Cabang 2 (Pangkas Rambut Surya Jaya Dua)
      mapsUrl: "https://maps.app.goo.gl/DGaEtYwbMiGwcUV58",
      // Tautan halaman ulasan Google Maps untuk rating 4-5 bintang
      reviewUrl: "https://maps.app.goo.gl/DGaEtYwbMiGwcUV58",
      sharelocWaUrl:
        "https://wa.me/6285717270276?text=" +
        encodeURIComponent("[INFO LOKASI] Halo Pangkas Rambut Surya Jaya Dua, boleh share titik lokasi (shareloc) Cabang 2?"),
      barbers: [
        { id: "c-owner", name: "Owner Surya Jaya", specialty: "Pengalaman Sejak 2005 • Classic & Rapi" },
        { id: "c-rekan", name: "Rekan Kapster Cabang 2", specialty: "Fade, Anak & Semir" }
      ]
    }
  ];

  // Pemetaan kode kategori layanan ke label Bahasa Indonesia untuk filter dan badge kartu harga
  const CATEGORY_LABELS = {
    haircut: "Potong Rambut",
    grooming: "Jenggot & Kumis",
    treatment: "Semir Rambut",
    package: "Paket Hemat"
  };

  // Daftar 5 layanan resmi Pangkas Rambut Surya Jaya beserta tarif (Rupiah) dan estimasi durasi
  const SERVICES = [
    {
      id: "svc-dewasa",
      category: "haircut",
      name: "Potong Rambut Dewasa",
      description: "Potongan rapi khas pangkas rambut Asgar, konsultasi model, bersih leher & hair tonic.",
      price: 25000,
      durationMin: 25,
      popular: true
    },
    {
      id: "svc-anak",
      category: "haircut",
      name: "Potong Rambut Anak",
      description: "Layanan sabar dan telaten khusus anak-anak agar tetap nyaman dan hasilnya rapi.",
      price: 20000,
      durationMin: 20,
      popular: false
    },
    {
      id: "svc-jenggot",
      category: "grooming",
      name: "Cukur Jenggot / Kumis",
      description: "Perapian garis kumis dan jenggot dengan pisau bersih dan hasil presisi.",
      price: 10000,
      durationMin: 15,
      popular: false
    },
    {
      id: "svc-semir",
      category: "treatment",
      name: "Semir Rambut",
      description: "Pewarnaan rambut rata dan natural untuk menutup uban atau menyegarkan tampilan.",
      price: 75000,
      durationMin: 45,
      popular: false
    },
    {
      id: "svc-ayah-anak",
      category: "package",
      name: "Paket Hemat Ayah & Anak",
      description: "1 Potong Rambut Dewasa + 1 Potong Rambut Anak dalam satu kunjungan hemat Rp5.000.",
      price: 40000,
      durationMin: 40,
      popular: true
    }
  ];

  // Catatan khusus bonus pijat kondisional pada daftar harga
  const MASSAGE_BONUS_NOTE =
    "Catatan Bonus Pijat: Fasilitas pijat ringan bersifat bonus kondisional, tergantung kondisi kapster dan kepadatan antrean di lokasi (bukan layanan wajib/jaminan).";

  // Disclaimer respon WhatsApp & prioritas pelanggan walk-in di lokasi
  const WALKIN_DISCLAIMER =
    "Perlu diketahui: Kapster merangkap langsung di kursi cukur (bukan admin khusus). Jika balasan WhatsApp tertunda, berarti kapster sedang fokus mencukur. Prioritas utama diberikan kepada pelanggan walk-in yang sudah duduk/hadir di lokasi; pesan WhatsApp akan dibalas setelah selesai mencukur.";

  // Aturan tarif dasar & rentang jam khusus layanan Home Service Perorangan (Pagi Hari)
  const HOME_SERVICE_MORNING_RULES = {
    basePrice: 35000,
    windowLabel: "Khusus Pagi Hari (07:00 – 11:00 WIB)",
    note: "Tarif potong rambut panggilan mulai Rp35.000 + ongkos jarak yang disepakati bersama via WhatsApp."
  };

  // Daftar 5 Pertanyaan Umum (FAQ) — disinkronkan dengan fallback HTML di index.html
  const FAQS = [
    {
      question: "Apakah bisa datang langsung (walk-in) tanpa chat WhatsApp dulu?",
      answer:
        "Tentu bisa! Anda bebas datang langsung ke Cabang 1 maupun Cabang 2. Namun saat jam pulang kerja (sore–malam) dan akhir pekan, kami menyarankan cek kondisi antrean lewat WhatsApp terlebih dahulu agar tidak menunggu terlalu lama."
    },
    {
      question: "Berapa rentang harga layanan di Pangkas Rambut Surya Jaya?",
      answer:
        "Tarif layanan mulai dari Rp10.000 (Cukur Jenggot / Kumis), Rp20.000 (Potong Rambut Anak), Rp25.000 (Potong Rambut Dewasa), Rp40.000 (Paket Hemat Ayah & Anak), hingga Rp75.000 (Semir Rambut)."
    },
    {
      question: "Bagaimana ketentuan Home Service Pagi untuk perorangan?",
      answer:
        "Layanan panggilan perorangan dilayani khusus pagi hari pukul 07:00 – 11:00 WIB agar tidak bentrok dengan jam ramai toko. Tarif dasar potong rambut mulai Rp35.000 ditambah ongkos jarak yang disepakati bersama via WhatsApp."
    },
    {
      question: "Apakah melayani rombongan, hotel, atau acara khusus?",
      answer:
        "Ya, tersedia Home Service Borongan untuk keluarga besar, tamu hotel, komunitas, maupun acara khusus (mulai dari 2 orang hingga rombongan). Jadwal dan harga borongan bersifat fleksibel sesuai kesepakatan di WhatsApp."
    },
    {
      question: "Apakah data yang saya isi di formulir website disimpan di server?",
      answer:
        "Tidak. Formulir di website ini hanya membantu menyusun pesan WhatsApp yang rapi agar langsung terkirim ke admin kami (0857-1727-0276). Kami juga tidak menyimpan alamat rumah lengkap maupun nomor HP Anda di penyimpanan browser."
    }
  ];

  // Output modul global untuk dikonsumsi oleh js/app.js
  return {
    WHATSAPP_NUMBER,
    DISPLAY_PHONE,
    BRAND_STORY,
    BRANCHES,
    CATEGORY_LABELS,
    SERVICES,
    MASSAGE_BONUS_NOTE,
    WALKIN_DISCLAIMER,
    HOME_SERVICE_MORNING_RULES,
    FAQS
  };
})();
