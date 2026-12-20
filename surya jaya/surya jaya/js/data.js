/* =========================================================
   Pangkas Rambut Surya Jaya - Data & Prototype Configuration
   ========================================================= */

window.SURYA_JAYA_DATA = (() => {
  const WHATSAPP_NUMBER = "6285717270276";
  const DISPLAY_PHONE = "0857-1727-0276";

  const BRAND_STORY = {
    tagline: "Pangkas Rambut Asgar (Asli Garut) • Sejak 2015",
    summary:
      "Berawal dari pengalaman merintis keterampilan cukur sejak 2015 saat ikut bekerja di tempat bos, pemilik memilih melangkah mandiri secara baik-baik ketika putra pemilik lama mulai ikut meneruskan usaha. Pada tahun 2022 lahirlah Pangkas Rambut Surya Jaya sebagai usaha sendiri, lalu di tahun 2024 berkembang membuka cabang kedua, Pangkas Rambut Surya Jaya Dua.",
    milestones: [
      {
        year: "2015",
        title: "Mulai Merintis Profesi Tukang Cukur",
        detail:
          "Menimba pengalaman bertahun-tahun ikut bekerja di pangkas rambut bos, mengasah teknik cukur Asgar yang rapi dan telaten."
      },
      {
        year: "2022",
        title: "Berdiri Mandiri — Pangkas Rambut Surya Jaya",
        detail:
          "Undur diri baik-baik saat anak bos mulai terjun di usaha lama, lalu membuka gerai mandiri pertama Pangkas Rambut Surya Jaya."
      },
      {
        year: "2024",
        title: "Buka Cabang 2 — Surya Jaya Dua",
        detail:
          "Berkat kepercayaan pelanggan, usaha berkembang dengan membuka cabang kedua dan tim 3 kapster yang saling bergiliran."
      }
    ],
    teamNote:
      "Total 3 kapster aktif di 2 cabang: Owner bersama 1 rekan kapster bertugas di Cabang 2 (Surya Jaya Dua), sementara tim kapster lainnya bergantian/shift di Cabang 1 (Surya Jaya) agar kedua gerai tetap terlayani."
  };

  const BRANCHES = [
    {
      id: "cabang-1",
      codePrefix: "A",
      tag: "Cabang 1 • Berdiri 2022",
      name: "Pangkas Rambut Surya Jaya",
      address: "[Alamat Cabang 1 — Placeholder Prototype, silakan lengkapi]",
      isPlaceholderAddress: true,
      openHour: 8,
      closeHour: 21,
      hoursLabel: "Setiap Hari • 08:00 – 21:00 WIB (Prototype)",
      chairs: 1,
      capsterSetup: "Sistem shift / bergantian antar kapster (1 kapster aktif per giliran)",
      busyNote: "Jam sibuk biasanya sore–malam sepulang kerja. Disarankan cek antrean via WhatsApp terlebih dahulu.",
      phone: DISPLAY_PHONE,
      waNumber: WHATSAPP_NUMBER,
      facilities: ["Cukur Asgar Rapi", "Ruang Nyaman", "Tanpa Slot Kaku", "Pembayaran Tunai / QR"],
      mapsUrl: "https://wa.me/6285717270276?text=" + encodeURIComponent("[INFO LOKASI] Halo Pangkas Rambut Surya Jaya, boleh share titik lokasi / shareloc Cabang 1?"),
      barbers: [
        { id: "c-shift", name: "Kapster Shift Cabang 1", specialty: "Rotasi Tim Surya Jaya" }
      ]
    },
    {
      id: "cabang-2",
      codePrefix: "B",
      tag: "Cabang 2 • Berdiri 2024",
      name: "Pangkas Rambut Surya Jaya Dua",
      address: "[Alamat Cabang 2 — Placeholder Prototype, silakan lengkapi]",
      isPlaceholderAddress: true,
      openHour: 8,
      closeHour: 22,
      hoursLabel: "Setiap Hari • 08:00 – 22:00 WIB (Prototype)",
      chairs: 1,
      capsterSetup: "Owner + 1 rekan kapster (pelayanan intensif & fleksibel)",
      busyNote: "Antrean cepat penuh saat jam pulang kerja & akhir pekan. Tanya posisi antrean lewat WA sebelum berangkat.",
      phone: DISPLAY_PHONE,
      waNumber: WHATSAPP_NUMBER,
      facilities: ["Dikelola Owner & Rekan", "Buka Lebih Malam", "Cukur Dewasa & Anak", "Home Service Pagi"],
      mapsUrl: "https://wa.me/6285717270276?text=" + encodeURIComponent("[INFO LOKASI] Halo Pangkas Rambut Surya Jaya Dua, boleh share titik lokasi / shareloc Cabang 2?"),
      barbers: [
        { id: "c-owner", name: "Owner Surya Jaya", specialty: "Pengalaman Sejak 2015 • Classic & Rapi" },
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

  function createInitialQueueState() {
    const now = Date.now();
    return {
      lastUpdated: now,
      branches: {
        "cabang-1": {
          nextSeq: 4,
          tickets: [
            {
              code: "A-01",
              branchId: "cabang-1",
              customerName: "Kang Dedi",
              customerPhone: "0857xxxx1101",
              serviceId: "svc-dewasa",
              barberId: "c-shift",
              notes: "Rapi samping, atas tipis saja",
              status: "serving",
              createdAt: now - 15 * 60000,
              startedAt: now - 10 * 60000
            },
            {
              code: "A-02",
              branchId: "cabang-1",
              customerName: "Pak Hendra",
              customerPhone: "0857xxxx2209",
              serviceId: "svc-ayah-anak",
              barberId: "c-shift",
              notes: "Sama anak",
              status: "waiting",
              createdAt: now - 9 * 60000
            },
            {
              code: "A-03",
              branchId: "cabang-1",
              customerName: "Riyan",
              customerPhone: "0857xxxx3340",
              serviceId: "svc-dewasa",
              barberId: "c-shift",
              notes: "",
              status: "waiting",
              createdAt: now - 4 * 60000
            }
          ]
        },
        "cabang-2": {
          nextSeq: 4,
          tickets: [
            {
              code: "B-01",
              branchId: "cabang-2",
              customerName: "Mas Wahyu",
              customerPhone: "0857xxxx4412",
              serviceId: "svc-dewasa",
              barberId: "c-owner",
              notes: "Model cepak rapi",
              status: "serving",
              createdAt: now - 14 * 60000,
              startedAt: now - 8 * 60000
            },
            {
              code: "B-02",
              branchId: "cabang-2",
              customerName: "Pak Agus",
              customerPhone: "0857xxxx5580",
              serviceId: "svc-jenggot",
              barberId: "c-rekan",
              notes: "Rapikan kumis & jenggot",
              status: "waiting",
              createdAt: now - 6 * 60000
            },
            {
              code: "B-03",
              branchId: "cabang-2",
              customerName: "Fajar",
              customerPhone: "0857xxxx6615",
              serviceId: "svc-semir",
              barberId: "c-owner",
              notes: "Semir hitam natural",
              status: "waiting",
              createdAt: now - 2 * 60000
            }
          ]
        }
      }
    };
  }

  return {
    WHATSAPP_NUMBER,
    DISPLAY_PHONE,
    BRAND_STORY,
    BRANCHES,
    CATEGORY_LABELS,
    SERVICES,
    HOME_SERVICE_MORNING_RULES,
    createInitialQueueState
  };
})();
