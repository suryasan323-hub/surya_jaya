/* ============================================================================
   FILE: js/data.js
   FUNGSI UTAMA:
   Menyimpan seluruh data statis, kontak resmi, dan pembuat URL WhatsApp terpusat
   untuk website Pangkas Rambut Surya Jaya (index.html & home-service.html).

   FITUR DI DALAM FILE INI:
   1. Nomor WhatsApp resmi (WHATSAPP_NUMBER, DISPLAY_PHONE) & email resmi (OFFICIAL_EMAIL).
   2. Helper buildWaUrl() sebagai satu-satunya pusat pembuatan template URL wa.me.
   3. Data profil & linimasa sejarah bisnis dari 2005 sampai sekarang (BRAND_STORY).
   4. Data 2 cabang resmi termasuk link Google Maps & kode sumber jadwal (BRANCHES).
   5. Kategori dan daftar harga 5 layanan cukur di tempat (CATEGORY_LABELS, SERVICES).
   6. Catatan bonus pijat kondisional & disclaimer prioritas walk-in.
   7. Aturan tarif & jam layanan Home Service Pagi (HOME_SERVICE_MORNING_RULES).
   8. Daftar 5 pertanyaan umum pelanggan (FAQS).
   ============================================================================ */

window.SURYA_JAYA_DATA = (() => {
  // Nomor WhatsApp internasional (format wajib untuk tautan https://wa.me/...)
  const WHATSAPP_NUMBER = "6285717270276";

  // Nomor telepon/WhatsApp format baca untuk ditampilkan di antarmuka pengguna
  const DISPLAY_PHONE = "0857-1727-0276";

  // Email resmi bisnis sebagai satu sumber data (dipakai di footer & Schema.org)
  const OFFICIAL_EMAIL = "pangkassuryajaya@gmail.com";

  // Helper terpusat untuk merakit URL wa.me dan teks pesan mentahnya
  // Input : phoneNumber (string), lines (Array<string>)
  // Output: objek { url: string, text: string }
  function buildWaPayload(phoneNumber, lines) {
    const digits = String(phoneNumber || WHATSAPP_NUMBER).replace(/[^0-9]/g, "") || WHATSAPP_NUMBER;
    const text = lines.join("\n");
    return {
      url: `https://wa.me/${digits}?text=${encodeURIComponent(text)}`,
      text
    };
  }

  // Profil sejarah perjalanan usaha (2005 -> 2022 -> 2024 -> Sekarang)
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
        title: "2 Cabang Aktif",
        detail:
          "Melayani cukur dewasa, anak, jenggot/kumis, dan semir rambut setiap hari di kedua cabang. Untuk panggilan ke lokasi tersedia halaman Home Service terpisah."
      }
    ],
    teamNote:
      "Total 3 kapster aktif di 2 cabang: Owner bersama 1 rekan kapster bertugas di Cabang 2 (Surya Jaya Dua), sementara tim kapster lainnya bergantian/shift di Cabang 1 (Surya Jaya) agar kedua gerai tetap terlayani dengan baik."
  };

  // Daftar cabang resmi yang dipakai di kedua halaman
  const BRANCHES = [
    {
      id: "cabang-1",
      shortLabel: "Cabang 1",
      tag: "Cabang 1 • Berdiri 2022",
      name: "Pangkas Rambut Surya Jaya",
      // Alamat Cabang 1 dipertahankan sesuai data saat ini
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
      reviewUrl: "https://maps.app.goo.gl/ihmycAkdtp5WSxha7?g_st=aw",
      barbers: [
        { id: "c-shift", name: "Kapster Shift Cabang 1", specialty: "Rotasi Tim Surya Jaya" }
      ]
    },
    {
      id: "cabang-2",
      shortLabel: "Cabang 2",
      tag: "Cabang 2 • Berdiri 2024",
      name: "Pangkas Rambut Surya Jaya Dua",
      address: "Titik lokasi lengkap tersedia di Google Maps Cabang 2",
      openHour: 7,
      closeHour: 22,
      standardHoursLabel: "Setiap Hari • 07:00 – 22:00 WIB",
      hoursLabel: "Setiap Hari • 07:00 – 22:00 WIB",
      scheduleSourceCode: "WEB-SJ-C2",
      capsterSetup: "Owner + 1 rekan kapster (pelayanan intensif & fleksibel)",
      busyNote:
        "Antrean cenderung ramai saat jam pulang kerja & akhir pekan. Tanya posisi antrean via WhatsApp sebelum berangkat.",
      quietNote: "Waktu paling nyaman tanpa menunggu lama biasanya pagi hingga awal sore (07:00 – 14:00 WIB).",
      phone: DISPLAY_PHONE,
      waNumber: WHATSAPP_NUMBER,
      facilities: ["Dikelola Owner & Rekan", "Buka 07:00–22:00", "Cukur Dewasa & Anak", "Rapi & Telaten"],
      mapsUrl: "https://maps.app.goo.gl/DGaEtYwbMiGwcUV58",
      reviewUrl: "https://maps.app.goo.gl/DGaEtYwbMiGwcUV58",
      barbers: [
        { id: "c-owner", name: "Owner Surya Jaya", specialty: "Pengalaman Sejak 2005 • Classic & Rapi" },
        { id: "c-rekan", name: "Rekan Kapster Cabang 2", specialty: "Fade, Anak & Semir" }
      ]
    }
  ];

  // Pemetaan kode kategori layanan ke label Bahasa Indonesia untuk filter dan badge
  const CATEGORY_LABELS = {
    haircut: "Potong Rambut",
    grooming: "Jenggot & Kumis",
    treatment: "Semir Rambut",
    package: "Paket Hemat"
  };

  // Daftar 5 layanan resmi cukur di tempat (terpisah dari tarif Home Service)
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
    "Fasilitas pijat ringan bersifat bonus kondisional, tergantung kondisi kapster dan kepadatan antrean di lokasi (bukan layanan wajib atau jaminan).";

  // Disclaimer respon WhatsApp & prioritas pelanggan walk-in di lokasi
  const WALKIN_DISCLAIMER =
    "Kapster merangkap langsung di kursi cukur (bukan admin khusus). Jika balasan WhatsApp tertunda, berarti kapster sedang fokus mencukur. Prioritas utama diberikan kepada pelanggan walk-in yang sudah duduk/hadir di lokasi; pesan WhatsApp akan dibalas setelah selesai mencukur.";

  // Aturan tarif dasar & rentang jam khusus halaman home-service.html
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
        "Tentu bisa! Anda bebas datang langsung ke Cabang 1 maupun Cabang 2. Pelanggan walk-in di lokasi bahkan menjadi prioritas utama kami. Namun saat sore–malam dan akhir pekan, disarankan cek antrean via WhatsApp terlebih dahulu."
    },
    {
      question: "Berapa rentang harga layanan cukur di tempat?",
      answer:
        "Tarif layanan di tempat mulai dari Rp10.000 (Cukur Jenggot / Kumis), Rp20.000 (Potong Rambut Anak), Rp25.000 (Potong Rambut Dewasa), Rp40.000 (Paket Hemat Ayah & Anak), hingga Rp75.000 (Semir Rambut)."
    },
    {
      question: "Apakah setiap potong rambut pasti mendapatkan pijat?",
      answer:
        "Fasilitas pijat ringan bersifat bonus kondisional, tergantung kondisi kapster dan kepadatan antrean di lokasi (bukan layanan wajib atau jaminan)."
    },
    {
      question: "Bagaimana cara memesan layanan panggilan Home Service?",
      answer:
        "Seluruh ketentuan dan formulir Home Service (Perorangan Pagi maupun Borongan/Grup) tersedia di halaman terpisah melalui menu Home Service agar tidak tercampur dengan tarif cukur di tempat."
    },
    {
      question: "Apakah data yang saya isi di formulir website disimpan di server?",
      answer:
        "Tidak. Formulir hanya membantu menyusun pesan WhatsApp ke nomor resmi kami (0857-1727-0276). Kami juga tidak menyimpan alamat rumah lengkap maupun nomor HP Anda di penyimpanan browser."
    }
  ];

  // Kumpulan pembuat template tautan WhatsApp terpusat (menghindari duplikasi di HTML)
  const WA_TEMPLATES = {
    generalQueue() {
      return buildWaPayload(WHATSAPP_NUMBER, [
        "[CEK ANTREAN]",
        "Halo Pangkas Rambut Surya Jaya,",
        "Saya mau tanya kondisi antrean saat ini."
      ]);
    },
    homeServiceGeneral() {
      return buildWaPayload(WHATSAPP_NUMBER, [
        "[HOME SERVICE]",
        "Halo Pangkas Rambut Surya Jaya,",
        "Saya ingin bertanya tentang layanan panggilan ke lokasi."
      ]);
    },
    shareloc(branch) {
      return buildWaPayload(branch.waNumber, [
        "[INFO LOKASI]",
        `Halo ${branch.name}, boleh share titik lokasi (shareloc) ${branch.shortLabel}?`
      ]);
    },
    scheduleVerify(branch) {
      return buildWaPayload(branch.waNumber, [
        "[VERIFIKASI JADWAL]",
        `Halo ${branch.name},`,
        "Saya ingin menanyakan jadwal spesifik / jam pagi.",
        `• Cabang Tujuan: ${branch.name}`,
        `• Kode Sumber: ${branch.scheduleSourceCode || "WEB-SJ"}`,
        "Apakah kapster tersedia di jam yang saya tuju? Terima kasih."
      ]);
    },
    privateFeedback(branch, stars) {
      return buildWaPayload(branch.waNumber, [
        "[MASUKAN PRIVAT]",
        `Halo ${branch.name},`,
        `Saya memberikan penilaian ${stars}/5 bintang dan ingin menyampaikan masukan/keluhan secara privat.`,
        `• Cabang Tujuan: ${branch.name}`,
        `• Kode Sumber: ${branch.scheduleSourceCode || "WEB-SJ"}`,
        "• Status: Menunggu konfirmasi kapster / pemilik.",
        "Catatan keluhan/saran saya:"
      ]);
    }
  };

  return {
    WHATSAPP_NUMBER,
    DISPLAY_PHONE,
    OFFICIAL_EMAIL,
    BRAND_STORY,
    BRANCHES,
    CATEGORY_LABELS,
    SERVICES,
    MASSAGE_BONUS_NOTE,
    WALKIN_DISCLAIMER,
    HOME_SERVICE_MORNING_RULES,
    FAQS,
    buildWaPayload,
    WA_TEMPLATES
  };
})();
