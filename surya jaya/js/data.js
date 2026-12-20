/* =========================================================
   Pangkas Rambut Surya Jaya - Data & Konfigurasi Bisnis
   ========================================================= */

window.SURYA_JAYA_DATA = (() => {
  const WHATSAPP_NUMBER = "6285717270276";
  const DISPLAY_PHONE = "0857-1727-0276";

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
          "Melayani cukur dewasa, anak, jenggot/kumis, semir rambut di kedua cabang, serta Home Service Perorangan (pagi hari) dan Borongan (hotel/acara)."
      }
    ],
    teamNote:
      "Total 3 kapster aktif di 2 cabang: Owner bersama 1 rekan kapster bertugas di Cabang 2 (Surya Jaya Dua), sementara tim kapster lainnya bergantian/shift di Cabang 1 (Surya Jaya) agar kedua gerai tetap terlayani dengan baik."
  };

  const BRANCHES = [
    {
      id: "cabang-1",
      shortLabel: "Cabang 1",
      tag: "Cabang 1 • Berdiri 2022",
      name: "Pangkas Rambut Surya Jaya",
      // Ganti baris di bawah dengan alamat teks lengkap (nama jalan, kelurahan, kecamatan, kota)
      address: "Titik lokasi lengkap tersedia di Google Maps Cabang 1",
      openHour: 7,
      closeHour: 22,
      // Jam operasional resmi Cabang 1
      hoursLabel: "Setiap Hari • 07:00 – 22:00 WIB",
      capsterSetup: "Sistem shift / bergantian antar kapster (1 kapster aktif per giliran)",
      busyNote:
        "Jam sibuk biasanya sore–malam sepulang kerja. Disarankan cek kondisi antrean via WhatsApp sebelum berangkat.",
      quietNote: "Waktu paling lengang biasanya pagi hingga siang hari (07:00 – 14:00 WIB).",
      phone: DISPLAY_PHONE,
      waNumber: WHATSAPP_NUMBER,
      facilities: ["Cukur Asgar Rapi", "Dewasa & Anak", "Cek Antrean WA", "Buka 07:00–22:00"],
      mapsUrl: "https://maps.app.goo.gl/ihmycAkdtp5WSxha7?g_st=aw",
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
      // Ganti baris di bawah dengan alamat teks lengkap (nama jalan, kelurahan, kecamatan, kota)
      address: "Titik lokasi lengkap tersedia di Google Maps Cabang 2",
      openHour: 7,
      closeHour: 22,
      // Jam operasional resmi Cabang 2
      hoursLabel: "Setiap Hari • 07:00 – 22:00 WIB",
      capsterSetup: "Owner + 1 rekan kapster (pelayanan intensif & fleksibel)",
      busyNote:
        "Antrean cenderung ramai saat jam pulang kerja & akhir pekan. Tanya posisi antrean via WhatsApp sebelum berangkat.",
      quietNote: "Waktu paling nyaman tanpa menunggu lama biasanya pagi hingga awal sore (07:00 – 14:00 WIB).",
      phone: DISPLAY_PHONE,
      waNumber: WHATSAPP_NUMBER,
      facilities: ["Dikelola Owner & Rekan", "Buka 07:00–22:00", "Cukur Dewasa & Anak", "Home Service Pagi"],
      mapsUrl: "https://share.google/CyjnJR6HgEh6d7YIn",
      sharelocWaUrl:
        "https://wa.me/6285717270276?text=" +
        encodeURIComponent("[INFO LOKASI] Halo Pangkas Rambut Surya Jaya Dua, boleh share titik lokasi (shareloc) Cabang 2?"),
      barbers: [
        { id: "c-owner", name: "Owner Surya Jaya", specialty: "Pengalaman Sejak 2005 • Classic & Rapi" },
        { id: "c-rekan", name: "Rekan Kapster Cabang 2", specialty: "Fade, Anak & Semir" }
      ]
    }
  ];

  const CATEGORY_LABELS = {
    haircut: "Potong Rambut",
    grooming: "Jenggot & Kumis",
    treatment: "Semir Rambut",
    package: "Paket Hemat"
  };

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

  const HOME_SERVICE_MORNING_RULES = {
    basePrice: 35000,
    windowLabel: "Khusus Pagi Hari (07:00 – 11:00 WIB)",
    note: "Tarif potong rambut panggilan mulai Rp35.000 + ongkos jarak yang disepakati bersama via WhatsApp."
  };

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
        "Tidak. Formulir di website ini hanya membantu menyusun pesan WhatsApp yang rapi agar langsung terkirim ke admin kami (0857-1727-0276). Kami juga tidak menyimpan alamat rumah lengkap Anda di penyimpanan browser."
    }
  ];

  return {
    WHATSAPP_NUMBER,
    DISPLAY_PHONE,
    BRAND_STORY,
    BRANCHES,
    CATEGORY_LABELS,
    SERVICES,
    HOME_SERVICE_MORNING_RULES,
    FAQS
  };
})();
