/* ============================================================================
   FILE: js/app.js
   FUNGSI UTAMA:
   Mengatur seluruh interaktivitas website Pangkas Rambut Surya Jaya pada sisi
   pengunjung (client-side) secara aman tanpa menyimpan data sensitif ke server.

   FITUR DI DALAM FILE INI:
   1. Jam waktu Indonesia Barat (WIB / Asia/Jakarta) & status buka/tutup real-time.
   2. Render dinamis Linimasa Sejarah, 2 Kartu Cabang + Maps, Daftar Harga + Filter,
      Panduan Kunjungan Cabang, & 5 Pertanyaan Umum (FAQ).
   3. Pilihan fleksibel dari kartu harga: arahkan ke Cek Antrean atau Home Service Pagi.
   4. Validasi formulir inline berbahasa Indonesia (nama, no HP Indonesia, tanggal WIB).
   5. Penyusun 3 template pesan WhatsApp otomatis + tombol "Salin Pesan WA" cadangan.
   6. Modal konfirmasi aksesibel lengkap dengan focus trap (Tab/Shift+Tab) & cetak.
   7. Penyimpanan riwayat ringkas yang aman privasi di localStorage (tanpa alamat/HP).
   ============================================================================ */

(() => {
  // Mengambil data konfigurasi dari window.SURYA_JAYA_DATA (didefinisikan di js/data.js)
  const {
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
  } = window.SURYA_JAYA_DATA;

  // Konstanta zona waktu & kunci penyimpanan lokal aman di browser pengunjung
  const JAKARTA_TZ = "Asia/Jakarta";
  const STORAGE_KEY_HS = "sj_hs_history_safe_v1";
  const MAX_HISTORY_ITEMS = 6;

  // State global aplikasi untuk melacak pilihan tab aktif, rating cabang, riwayat lokal, & fokus modal
  const state = {
    activeBranchId: BRANCHES[0].id,
    activeCategory: "all",
    activeHsMode: "morning",
    branchRatings: {},
    homeServices: loadHomeServices(),
    lastFocusedElement: null,
    activeModalWaText: ""
  };

  /* --------------------------------------------------------------------------
     BAGIAN 1: FUNGSI UTILITAS KEAMANAN, FORMAT & WAKTU WIB
     -------------------------------------------------------------------------- */

  /**
   * Mengamankan string sebelum dimasukkan ke innerHTML untuk mencegah XSS.
   * Input : str (string/nilai apa saja)
   * Output: string aman dengan karakter HTML (&, <, >, ", ') yang sudah di-escape.
   */
  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * Membersihkan nomor telepon sehingga hanya menyisakan angka (dipakai untuk URL wa.me/tel).
   * Input : num (string nomor telepon)
   * Output: string digit 0-9 saja.
   */
  function sanitizePhoneDigits(num) {
    return String(num ?? "").replace(/[^0-9]/g, "");
  }

  /**
   * Memvalidasi bahwa URL eksternal menggunakan protokol HTTPS yang aman.
   * Kenapa dipakai: Mencegah injeksi URL berbahaya seperti javascript: atau data:.
   * Input : url (string URL)
   * Output: boolean (true jika valid dan berprotokol https:)
   */
  function isSafeHttpsUrl(url) {
    try {
      const parsed = new URL(String(url ?? ""));
      return parsed.protocol === "https:";
    } catch (_) {
      return false;
    }
  }

  /**
   * Mengembalikan URL aman atau fallback "#" jika protokol tidak valid.
   * Input : url (string), fallback (string default "#")
   * Output: string URL tervalidasi.
   */
  function safeHref(url, fallback = "#") {
    return isSafeHttpsUrl(url) ? url : fallback;
  }

  /**
   * Memeriksa format nomor WhatsApp seluler Indonesia (awalan 08, 628, atau +628).
   * Input : phone (string input pengguna)
   * Output: boolean (true jika sesuai panjang 10-14 digit nomor seluler Indonesia)
   */
  function isValidIndoPhone(phone) {
    const cleaned = String(phone ?? "").replace(/[\s\-()]/g, "");
    return /^(\+62|62|0)8[1-9][0-9]{7,11}$/.test(cleaned);
  }

  /**
   * Memformat angka ke tampilan mata uang Rupiah Indonesia.
   * Input : amount (number)
   * Output: string contoh "Rp25.000".
   */
  function formatRupiah(amount) {
    return "Rp" + Number(amount || 0).toLocaleString("id-ID");
  }

  /**
   * Mengubah objek Date menjadi jam lokal WIB (Asia/Jakarta) lengkap dengan detik.
   * Kenapa dipakai: Pengunjung dari zona WITA/WIT tetap melihat jam buka cabang dalam WIB.
   * Input : dateInput (Date/timestamp)
   * Output: string format "HH:MM:SS WIB".
   */
  function formatTimeWib(dateInput) {
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    const formatted = new Intl.DateTimeFormat("id-ID", {
      timeZone: JAKARTA_TZ,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }).format(d);
    return formatted.replace(/\./g, ":") + " WIB";
  }

  /**
   * Mengambil angka jam saat ini (0-23) berdasarkan zona waktu Jakarta (WIB).
   * Input : date (Date, default waktu sekarang)
   * Output: number jam (0 sampai 23).
   */
  function getJakartaHour(date = new Date()) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: JAKARTA_TZ,
      hour: "numeric",
      hour12: false
    }).formatToParts(date);
    const hourPart = parts.find((p) => p.type === "hour");
    const h = Number(hourPart?.value ?? 0);
    return h === 24 ? 0 : h;
  }

  /**
   * Mengambil tanggal hari ini dalam format YYYY-MM-DD sesuai zona waktu WIB.
   * Kenapa dipakai: Untuk nilai atribut min="" pada input tanggal Home Service.
   * Input : date (Date)
   * Output: string "YYYY-MM-DD".
   */
  function getTodayWibDateString(date = new Date()) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: JAKARTA_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(date);
    const y = parts.find((p) => p.type === "year")?.value || "2026";
    const m = parts.find((p) => p.type === "month")?.value || "01";
    const d = parts.find((p) => p.type === "day")?.value || "01";
    return `${y}-${m}-${d}`;
  }

  /**
   * Mencari objek cabang berdasarkan ID cabang.
   * Input : id (string, contoh "cabang-1")
   * Output: objek cabang (fallback ke cabang pertama jika tidak ditemukan).
   */
  function getBranchById(id) {
    return BRANCHES.find((b) => b.id === id) || BRANCHES[0];
  }

  /**
   * Mencari objek layanan berdasarkan ID layanan.
   * Input : id (string, contoh "svc-dewasa")
   * Output: objek layanan (fallback ke layanan pertama jika tidak ditemukan).
   */
  function getServiceById(id) {
    return SERVICES.find((s) => s.id === id) || SERVICES[0];
  }

  /**
   * Menentukan apakah suatu cabang sedang buka berdasarkan jam WIB saat ini.
   * Input : branch (objek cabang), date (Date)
   * Output: boolean (true jika buka).
   */
  function isBranchOpen(branch, date = new Date()) {
    const hour = getJakartaHour(date);
    return hour >= branch.openHour && hour < branch.closeHour;
  }

  /**
   * Memformat rentang jam operasional cabang menjadi teks ringkas.
   * Input : branch (objek cabang)
   * Output: string contoh "07:00 – 22:00 WIB".
   */
  function formatBranchHoursRange(branch) {
    const open = String(branch.openHour).padStart(2, "0") + ":00";
    const close = String(branch.closeHour).padStart(2, "0") + ":00";
    return `${open} – ${close} WIB`;
  }

  /**
   * Membuat kode referensi acak pendek untuk ringkasan pesan Home Service.
   * Input : prefix (string, misal "HSP" atau "HSB")
   * Output: string contoh "HSP-482".
   */
  function generateRefCode(prefix) {
    const suffix = String(Math.floor(100 + Math.random() * 900));
    return `${prefix}-${suffix}`;
  }

  /**
   * Menampilkan notifikasi mengambang (toast) sementara selama 3,8 detik.
   * Input : message (string), type ("info" | "success" | "error")
   * Output: tidak ada (memperbarui DOM #toastContainer).
   */
  function showToast(message, type = "info") {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = `toast ${type === "success" ? "toast-success" : type === "error" ? "toast-error" : ""}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3800);
  }

  /**
   * Menyalin teks ke clipboard dengan fallback textarea untuk browser lama/terbatas.
   * Kenapa dipakai: Cadangan jika tombol wa.me diblokir in-app browser (IG/TikTok) atau desktop.
   * Input : text (string yang akan disalin)
   * Output: Promise<boolean> (true jika berhasil menyalin).
   */
  async function copyTextToClipboard(text) {
    if (!text) return false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {
      // Lanjut ke fallback execCommand di bawah
    }

    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      document.body.removeChild(textarea);
      return copied;
    } catch (_) {
      return false;
    }
  }

  /* --------------------------------------------------------------------------
     BAGIAN 2: VALIDASI FORMULIR INLINE
     -------------------------------------------------------------------------- */

  /**
   * Menghapus seluruh pesan dan tanda merah error pada suatu formulir.
   * Input : form (HTMLFormElement)
   * Output: tidak ada.
   */
  function clearFormErrors(form) {
    if (!form) return;
    form.querySelectorAll(".field-error").forEach((el) => {
      el.textContent = "";
    });
    form.querySelectorAll(".is-invalid").forEach((el) => {
      el.classList.remove("is-invalid");
      el.removeAttribute("aria-invalid");
    });
  }

  /**
   * Menandai satu input sebagai tidak valid dan menampilkan pesan error di bawahnya.
   * Input : inputId (string ID elemen input), message (string pesan kesalahan)
   * Output: tidak ada.
   */
  function setFieldError(inputId, message) {
    const input = document.getElementById(inputId);
    const errEl = document.getElementById(`err-${inputId}`);
    if (input) {
      input.classList.add("is-invalid");
      input.setAttribute("aria-invalid", "true");
    }
    if (errEl) {
      errEl.textContent = message;
    }
  }

  /**
   * Memindahkan fokus kursor ke kolom pertama yang error agar pengguna langsung memperbaikinya.
   * Input : form (HTMLFormElement)
   * Output: tidak ada.
   */
  function focusFirstInvalid(form) {
    const first = form?.querySelector(".is-invalid");
    if (first && typeof first.focus === "function") {
      first.focus();
    }
  }

  /* --------------------------------------------------------------------------
     BAGIAN 3: PENYIMPANAN LOKAL AMAN PRIVASI (LOCALSTORAGE)
     Catatan: Tidak menyimpan nomor HP maupun alamat rumah lengkap pelanggan.
     -------------------------------------------------------------------------- */

  /**
   * Membaca riwayat ringkasan catatan Home Service dari localStorage browser.
   * Input : tidak ada
   * Output: Array objek ringkasan (maksimal MAX_HISTORY_ITEMS item).
   */
  function loadHomeServices() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_HS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY_ITEMS) : [];
    } catch (_) {
      return [];
    }
  }

  /**
   * Menyimpan ringkasan catatan Home Service ke localStorage dengan aman.
   * Input : tidak ada (membaca state.homeServices)
   * Output: tidak ada.
   */
  function saveHomeServices() {
    try {
      localStorage.setItem(
        STORAGE_KEY_HS,
        JSON.stringify(state.homeServices.slice(0, MAX_HISTORY_ITEMS))
      );
    } catch (_) {
      // Abaikan jika browser memblokir localStorage (misal mode private ketat)
    }
  }

  /**
   * Menghapus seluruh riwayat catatan Home Service dari perangkat pengguna.
   * Input : tidak ada
   * Output: tidak ada (memperbarui tampilan daftar riwayat dan menampilkan toast).
   */
  function clearHomeServices() {
    state.homeServices = [];
    try {
      localStorage.removeItem(STORAGE_KEY_HS);
    } catch (_) {
      // Abaikan error storage
    }
    renderHomeServiceHistory();
    showToast("Riwayat catatan di perangkat ini telah dihapus.", "info");
  }

  /* --------------------------------------------------------------------------
     BAGIAN 4: PENYUSUN 3 TEMPLATE PESAN WHATSAPP (URL + TEKS MENTAH)
     -------------------------------------------------------------------------- */

  /**
   * Menggabungkan nomor WA dan baris teks menjadi URL https://wa.me/... serta teks mentahnya.
   * Input : phoneNumber (string), lines (Array<string>)
   * Output: objek { url: string, text: string }.
   */
  function buildWaPayload(phoneNumber, lines) {
    const digits = sanitizePhoneDigits(phoneNumber) || sanitizePhoneDigits(WHATSAPP_NUMBER);
    const text = lines.join("\n");
    return {
      url: `https://wa.me/${digits}?text=${encodeURIComponent(text)}`,
      text
    };
  }

  /**
   * Template WA #1: Menyusun pesan tanya kondisi antrean fleksibel (tanpa slot jam kaku).
   * Input : objek { branchId, serviceId, arrivalWindow, customerName, customerPhone, notes }
   * Output: objek { url: string, text: string }.
   */
  function buildQueueInquiryWaPayload({
    branchId,
    serviceId = null,
    arrivalWindow = "",
    customerName = "",
    customerPhone = "",
    notes = ""
  }) {
    const branch = getBranchById(branchId);
    const svc = serviceId ? getServiceById(serviceId) : null;
    const lines = [
      "[CEK ANTREAN]",
      `Halo ${branch.name},`,
      "Saya ingin menanyakan kondisi antrean saat ini:"
    ];

    lines.push(`• Cabang: ${branch.name}`);
    if (customerName) lines.push(`• Nama: ${customerName}`);
    if (customerPhone) lines.push(`• No. WA: ${customerPhone}`);
    if (svc) lines.push(`• Rencana Layanan: ${svc.name} (${formatRupiah(svc.price)})`);
    if (arrivalWindow) lines.push(`• Rencana Kedatangan: ${arrivalWindow}`);
    if (notes) lines.push(`• Catatan: ${notes}`);
    lines.push("Apakah sekarang sedang ramai atau masih longgar untuk datang? Terima kasih.");

    return buildWaPayload(branch.waNumber, lines);
  }

  /**
   * Template WA #2: Menyusun pesan pengajuan Home Service Perorangan (Khusus Pagi Hari).
   * Input : order (objek pesanan pagi dari form #homeServiceMorningForm)
   * Output: objek { url: string, text: string }.
   */
  function buildMorningHomeServiceWaPayload(order) {
    const branch = getBranchById(order.branchId);
    const lines = [
      "[HOME SERVICE PAGI]",
      `Halo ${branch.name},`,
      "Saya ingin mengajukan layanan Home Service Perorangan (Khusus Pagi Hari):",
      `• Kode Ref: ${order.code}`,
      `• Nama: ${order.name}`,
      `• No. WA: ${order.phone}`,
      `• Cabang Terdekat: ${branch.name}`,
      `• Tanggal & Jam Pagi: ${order.date} pukul ${order.time} WIB`,
      `• Perkiraan Jarak: ${order.distanceNote || "Mohon dicek dari alamat"}`
    ];
    if (order.serviceNote) {
      lines.push(`• Kebutuhan Layanan: ${order.serviceNote}`);
    }
    lines.push(
      `• Alamat Lengkap: ${order.address}`,
      `• Ketentuan Tarif: Potong rambut mulai ${formatRupiah(HOME_SERVICE_MORNING_RULES.basePrice)} + ongkos jarak sesuai kesepakatan.`,
      "Mohon konfirmasi ketersediaan jadwal pagi dan kesepakatan ongkos jaraknya. Terima kasih."
    );
    return buildWaPayload(branch.waNumber, lines);
  }

  /**
   * Template WA #3: Menyusun pesan diskusi Home Service Borongan / Grup / Hotel / Acara.
   * Input : order (objek pesanan borongan dari form #homeServiceBoronganForm)
   * Output: objek { url: string, text: string }.
   */
  function buildBoronganHomeServiceWaPayload(order) {
    const lines = [
      "[HOME SERVICE BORONGAN]",
      "Halo Pangkas Rambut Surya Jaya,",
      "Saya ingin berdiskusi untuk layanan Home Service Borongan / Grup:",
      `• Kode Ref: ${order.code}`,
      `• Penanggung Jawab / Instansi: ${order.name}`,
      `• No. WA: ${order.phone}`,
      `• Jenis Kebutuhan: ${order.groupType}`,
      `• Perkiraan Jumlah Orang: ${order.people} orang`,
      `• Rencana Tanggal & Waktu (Fleksibel): ${order.date} (${order.flexibleTime})`,
      `• Alamat / Lokasi: ${order.address}`,
      "Mohon informasi ketersediaan waktu fleksibel dan diskusi harga borongannya. Terima kasih."
    ];
    return buildWaPayload(WHATSAPP_NUMBER, lines);
  }

  /**
   * Template WA Verifikasi Jadwal Spesifik / Pagi: terpisah dari jam operasional standar.
   * Menyertakan cabang tujuan dan kode sumber web agar kapster mudah mengidentifikasi asal pesan.
   * Input : branchId (string ID cabang)
   * Output: objek { url: string, text: string }.
   */
  function buildScheduleVerifyWaPayload(branchId) {
    const branch = getBranchById(branchId);
    const lines = [
      "[VERIFIKASI JADWAL]",
      `Halo ${branch.name},`,
      "Saya ingin menanyakan jadwal spesifik / jam pagi.",
      `• Cabang Tujuan: ${branch.name}`,
      `• Kode Sumber: ${branch.scheduleSourceCode || "WEB-SJ"}`,
      "Apakah kapster tersedia di jam yang saya tuju? Terima kasih."
    ];
    return buildWaPayload(branch.waNumber, lines);
  }

  /**
   * Template WA Penanganan Keluhan Privat (untuk rating 1-3 bintang).
   * Input : branchId (string ID cabang), stars (number 1..3)
   * Output: objek { url: string, text: string }.
   */
  function buildPrivateFeedbackWaPayload(branchId, stars) {
    const branch = getBranchById(branchId);
    const lines = [
      "[MASUKAN PRIVAT]",
      `Halo ${branch.name},`,
      `Saya memberikan penilaian ${stars}/5 bintang dan ingin menyampaikan masukan/keluhan secara privat.`,
      `• Cabang Tujuan: ${branch.name}`,
      `• Kode Sumber: ${branch.scheduleSourceCode || "WEB-SJ"}`,
      "• Status: Menunggu konfirmasi kapster / pemilik.",
      "Catatan keluhan/saran saya:"
    ];
    return buildWaPayload(branch.waNumber, lines);
  }

  /* --------------------------------------------------------------------------
     BAGIAN 5: FUNGSI RENDER ANTARMUKA DINAMIS
     -------------------------------------------------------------------------- */

  /**
   * Memperbarui teks jam digital real-time WIB di kartu Hero.
   * Input / Output: tidak ada.
   */
  function renderClock() {
    const el = document.getElementById("liveClock");
    if (el) el.textContent = formatTimeWib(new Date());
  }

  /**
   * Merender profil & 4 milestone sejarah bisnis (2005, 2022, 2024, Sekarang) ke section #tentang.
   * Input / Output: tidak ada.
   */
  function renderBrandStory() {
    const summaryEl = document.getElementById("brandStorySummary");
    const teamNoteEl = document.getElementById("teamCoverageNote");
    const listEl = document.getElementById("storyMilestones");

    if (summaryEl) summaryEl.textContent = BRAND_STORY.summary;
    if (teamNoteEl) teamNoteEl.textContent = BRAND_STORY.teamNote;
    if (listEl) {
      listEl.innerHTML = BRAND_STORY.milestones.map((m) => `
        <li class="timeline-item">
          <div class="timeline-marker" aria-hidden="true"></div>
          <article class="story-card">
            <div class="story-card-head">
              <span class="story-year">${escapeHtml(m.year)}</span>
              ${m.badge ? `<span class="story-badge">${escapeHtml(m.badge)}</span>` : ""}
            </div>
            <h3>${escapeHtml(m.title)}</h3>
            <p>${escapeHtml(m.detail)}</p>
          </article>
        </li>
      `).join("");
    }
  }

  /**
   * Merender ringkasan status buka/tutup & tautan Maps/WA cepat 2 cabang di kartu Hero.
   * Input / Output: tidak ada.
   */
  function renderHeroSummary() {
    const container = document.getElementById("heroBranchSummary");
    if (!container) return;

    container.innerHTML = BRANCHES.map((branch) => {
      const open = isBranchOpen(branch);
      const waPayload = buildQueueInquiryWaPayload({ branchId: branch.id });
      const mapsHref = safeHref(branch.mapsUrl);

      return `
        <div class="branch-mini-item">
          <div class="branch-mini-info">
            <div class="branch-mini-name">${escapeHtml(branch.name)}</div>
            <div class="branch-mini-meta">
              <span class="status-pill ${open ? "status-open" : "status-closed"}">
                ${open ? "Buka" : "Tutup"}
              </span>
              <span>${escapeHtml(formatBranchHoursRange(branch))}</span>
            </div>
          </div>
          <div class="branch-mini-actions">
            <a href="${escapeHtml(mapsHref)}" target="_blank" rel="noopener noreferrer" class="mini-link">Maps</a>
            <a href="${escapeHtml(safeHref(waPayload.url))}" target="_blank" rel="noopener noreferrer" class="mini-link mini-link-wa">WA</a>
          </div>
        </div>
      `;
    }).join("");
  }

  /**
   * Merender kartu lengkap 2 lokasi cabang di section #cabang serta daftar cabang di footer.
   * Input / Output: tidak ada.
   */
  function renderBranches() {
    const grid = document.getElementById("branchesGrid");
    if (grid) {
      grid.innerHTML = BRANCHES.map((branch) => {
        const open = isBranchOpen(branch);
        const waCheckPayload = buildQueueInquiryWaPayload({ branchId: branch.id });
        const scheduleVerifyPayload = buildScheduleVerifyWaPayload(branch.id);
        const mapsHref = safeHref(branch.mapsUrl);
        const reviewHref = safeHref(branch.reviewUrl || branch.mapsUrl);
        const sharelocHref = safeHref(branch.sharelocWaUrl);
        const waDigits = sanitizePhoneDigits(branch.waNumber || WHATSAPP_NUMBER);
        const selectedStars = Number(state.branchRatings[branch.id] || 0);

        // Bangun tombol 1-5 bintang rating per cabang
        const starsHtml = [1, 2, 3, 4, 5].map((starVal) => `
          <button
            type="button"
            class="rating-star-btn ${selectedStars >= starVal ? "is-active" : ""}"
            data-rate-branch="${escapeHtml(branch.id)}"
            data-rate-value="${starVal}"
            aria-label="Beri ${starVal} bintang untuk ${escapeHtml(branch.name)}"
          >&#9733;</button>
        `).join("");

        // Tampilkan ringkasan feedback jika user sudah memilih rating pada cabang ini
        let feedbackHtml = "";
        if (selectedStars >= 4) {
          feedbackHtml = `
            <div class="rating-feedback is-positive" role="status">
              <p>Terima kasih atas rating <strong>${selectedStars}/5 bintang</strong>! Silakan lanjutkan ulasan ke Google Maps ${escapeHtml(branch.shortLabel)}.</p>
              <a href="${escapeHtml(reviewHref)}" target="_blank" rel="noopener noreferrer" class="btn btn-crimson btn-xs">Buka Ulasan Google Maps</a>
            </div>
          `;
        } else if (selectedStars >= 1) {
          const privateWa = buildPrivateFeedbackWaPayload(branch.id, selectedStars);
          feedbackHtml = `
            <div class="rating-feedback is-private" role="status">
              <p>Terima kasih atas masukan Anda (${selectedStars}/5 bintang). <strong>Status: Menunggu konfirmasi kapster / pemilik</strong> — silakan sampaikan keluhan secara privat melalui WhatsApp resmi cabang.</p>
              <a href="${escapeHtml(safeHref(privateWa.url))}" target="_blank" rel="noopener noreferrer" class="btn btn-navy btn-xs">Kirim Masukan Privat (WA)</a>
            </div>
          `;
        }

        return `
          <article class="branch-card">
            <div class="branch-card-top">
              <div>
                <span class="branch-tag">${escapeHtml(branch.tag)}</span>
                <h3>${escapeHtml(branch.name)}</h3>
              </div>
              <span class="status-pill ${open ? "status-open" : "status-closed"}">
                ${open ? "Buka Sekarang" : "Tutup Sekarang"}
              </span>
            </div>
            <div class="branch-card-body">
              <ul class="branch-info-list">
                <li><strong>Lokasi:</strong> ${escapeHtml(branch.address)}</li>
                <li>
                  <strong>Jam Operasional Standar:</strong> ${escapeHtml(branch.standardHoursLabel || branch.hoursLabel)}
                  <span class="branch-schedule-verify">
                    <a href="${escapeHtml(safeHref(scheduleVerifyPayload.url))}" target="_blank" rel="noopener noreferrer">Jadwal Spesifik / Pagi?</a>
                  </span>
                </li>
                <li><strong>Formasi Kapster:</strong> ${escapeHtml(branch.capsterSetup)}</li>
                <li>
                  <strong>WhatsApp / Telp:</strong>
                  <a href="https://wa.me/${escapeHtml(waDigits)}" target="_blank" rel="noopener noreferrer">${escapeHtml(branch.phone)}</a>
                </li>
              </ul>

              <div class="branch-facilities">
                ${branch.facilities.map((f) => `<span class="facility-chip">${escapeHtml(f)}</span>`).join("")}
              </div>

              <div class="branch-busy-box">
                ${escapeHtml(branch.busyNote)}
              </div>

              <div class="branch-card-actions">
                <a href="${escapeHtml(mapsHref)}" target="_blank" rel="noopener noreferrer" class="btn btn-crimson btn-sm">
                  Buka di Google Maps
                </a>
                <a href="${escapeHtml(safeHref(waCheckPayload.url))}" target="_blank" rel="noopener noreferrer" class="btn btn-navy btn-sm">
                  Tanya Antrean via WA
                </a>
                <button type="button" class="btn btn-outline-dark btn-sm" data-select-branch="${escapeHtml(branch.id)}">
                  Panduan Kunjungan
                </button>
              </div>
              <p class="branch-shareloc-link">
                Butuh panduan tambahan? <a href="${escapeHtml(sharelocHref)}" target="_blank" rel="noopener noreferrer">Minta shareloc via WA</a>
              </p>

              <!-- Komponen Rating Pintar per Cabang (4-5 -> Google Maps, 1-3 -> WA Privat) -->
              <div class="branch-rating-box" aria-label="Beri penilaian ${escapeHtml(branch.name)}">
                <span class="rating-label">Sudah pernah cukur di sini? Beri rating:</span>
                <div class="rating-stars">${starsHtml}</div>
                ${feedbackHtml}
              </div>
            </div>
          </article>
        `;
      }).join("");
    }

    const footerBranches = document.getElementById("footerBranches");
    if (footerBranches) {
      footerBranches.innerHTML = BRANCHES.map((b) => {
        const mapsHref = safeHref(b.mapsUrl);
        return `
          <li>
            <strong>${escapeHtml(b.name)}</strong><br />
            <span>${escapeHtml(b.hoursLabel)}</span><br />
            <a href="${escapeHtml(mapsHref)}" target="_blank" rel="noopener noreferrer">Buka Google Maps ${escapeHtml(b.shortLabel)}</a>
          </li>
        `;
      }).join("");
    }
  }

  /**
   * Merender daftar harga layanan sesuai kategori aktif dan menyediakan 2 tombol aksi
   * agar pengunjung bisa memilih layanan untuk Cek Antrean di toko atau Home Service Pagi.
   * Input / Output: tidak ada.
   */
  function renderPricing() {
    const grid = document.getElementById("pricingGrid");
    if (!grid) return;

    const filtered = state.activeCategory === "all"
      ? SERVICES
      : SERVICES.filter((s) => s.category === state.activeCategory);

    grid.innerHTML = filtered.map((svc) => `
      <article class="price-card">
        <div>
          <div class="price-card-top">
            <span class="price-cat">${escapeHtml(CATEGORY_LABELS[svc.category] || svc.category)}</span>
            ${svc.popular ? `<span class="price-badge-pop">Favorit</span>` : ""}
          </div>
          <h3>${escapeHtml(svc.name)}</h3>
          <p>${escapeHtml(svc.description)}</p>
        </div>
        <div class="price-card-bottom">
          <div>
            <span class="price-amount">${formatRupiah(svc.price)}</span>
            <span class="price-duration">Estimasi ±${svc.durationMin} menit</span>
          </div>
          <div class="price-card-actions">
            <button type="button" class="btn btn-outline-dark btn-xs" data-pick-service="${escapeHtml(svc.id)}">
              Cek Antrean
            </button>
            <button type="button" class="btn btn-ghost btn-xs" data-pick-hs="${escapeHtml(svc.id)}">
              Home Service
            </button>
          </div>
        </div>
      </article>
    `).join("");
  }

  /**
   * Merender tab cabang dan isi panel Panduan Kunjungan di section #antrean.
   * Input / Output: tidak ada.
   */
  function renderBranchGuide() {
    const tabsEl = document.getElementById("queueBranchTabs");
    if (tabsEl) {
      tabsEl.innerHTML = BRANCHES.map((branch) => {
        const open = isBranchOpen(branch);
        const isActive = branch.id === state.activeBranchId;
        return `
          <button type="button" class="queue-tab-btn ${isActive ? "active" : ""}" data-queue-tab="${escapeHtml(branch.id)}" role="tab" aria-selected="${isActive}">
            <span>${escapeHtml(branch.name)}</span>
            <span class="queue-tab-status ${open ? "is-open" : "is-closed"}">${open ? "Buka" : "Tutup"}</span>
          </button>
        `;
      }).join("");
    }

    const branch = getBranchById(state.activeBranchId);
    const open = isBranchOpen(branch);

    const tagEl = document.getElementById("guideBranchTag");
    if (tagEl) tagEl.textContent = branch.tag;

    const nameEl = document.getElementById("guideBranchName");
    if (nameEl) nameEl.textContent = branch.name;

    const statusEl = document.getElementById("guideBranchStatus");
    if (statusEl) {
      statusEl.textContent = open ? "Buka Sekarang" : "Tutup Sekarang";
      statusEl.className = `status-pill ${open ? "status-open" : "status-closed"}`;
    }

    const hoursEl = document.getElementById("guideHoursLabel");
    if (hoursEl) hoursEl.textContent = "Jam Operasional Standar: " + (branch.standardHoursLabel || branch.hoursLabel);

    const scheduleVerifyBtn = document.getElementById("guideScheduleVerifyBtn");
    if (scheduleVerifyBtn) {
      scheduleVerifyBtn.href = safeHref(buildScheduleVerifyWaPayload(branch.id).url);
    }

    const capsterEl = document.getElementById("guideCapsterSetup");
    if (capsterEl) capsterEl.textContent = branch.capsterSetup;

    const quietEl = document.getElementById("guideQuietNote");
    if (quietEl) quietEl.textContent = branch.quietNote;

    const busyEl = document.getElementById("guideBusyNote");
    if (busyEl) busyEl.textContent = branch.busyNote;

    const barberStrip = document.getElementById("guideBarberStrip");
    if (barberStrip) {
      barberStrip.innerHTML = branch.barbers.map((barber) => `
        <div class="barber-chip">
          <div class="barber-chip-head">
            <span>${escapeHtml(barber.name)}</span>
            <span class="status-pill ${open ? "status-open" : "status-closed"}">
              ${open ? "Aktif" : "Tutup"}
            </span>
          </div>
          <div class="barber-chip-sub">${escapeHtml(barber.specialty)}</div>
        </div>
      `).join("");
    }

    const mapsBtn = document.getElementById("guideMapsBtn");
    if (mapsBtn) mapsBtn.href = safeHref(branch.mapsUrl);

    const sharelocLink = document.getElementById("guideSharelocLink");
    if (sharelocLink) sharelocLink.href = safeHref(branch.sharelocWaUrl);
  }

  /**
   * Merender 5 Pertanyaan Umum (FAQ) dari data.js agar selalu sinkron dengan fallback HTML.
   * Input / Output: tidak ada.
   */
  function renderFaqs() {
    const listEl = document.getElementById("faqList");
    if (!listEl || !Array.isArray(FAQS)) return;
    listEl.innerHTML = FAQS.map((item, idx) => `
      <details class="faq-item"${idx === 0 ? " open" : ""}>
        <summary>${escapeHtml(item.question)}</summary>
        <p>${escapeHtml(item.answer)}</p>
      </details>
    `).join("");
  }

  /**
   * Mengisi opsi pilihan cabang dan layanan pada elemen <select> di formulir.
   * Input / Output: tidak ada.
   */
  function populateFormSelects() {
    const branchSelects = [
      document.getElementById("bookingBranch"),
      document.getElementById("hsMorningBranch")
    ];
    branchSelects.forEach((sel) => {
      if (!sel) return;
      const prev = sel.value;
      sel.innerHTML = BRANCHES.map(
        (b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.name)}</option>`
      ).join("");
      sel.value = prev || state.activeBranchId;
    });

    const bookingService = document.getElementById("bookingService");
    if (bookingService) {
      const prev = bookingService.value;
      bookingService.innerHTML = SERVICES.map(
        (s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)} — ${formatRupiah(s.price)}</option>`
      ).join("");
      if (prev) bookingService.value = prev;
    }

    updateBookingEstimate();
  }

  /**
   * Memperbarui kotak estimasi tarif & jam operasional cabang saat pilihan berubah.
   * Input / Output: tidak ada.
   */
  function updateBookingEstimate() {
    const branchId = document.getElementById("bookingBranch")?.value || state.activeBranchId;
    const serviceId = document.getElementById("bookingService")?.value || SERVICES[0].id;
    const branch = getBranchById(branchId);
    const svc = getServiceById(serviceId);

    const priceEl = document.getElementById("bookingEstPrice");
    const hoursEl = document.getElementById("bookingEstHours");
    if (priceEl) priceEl.textContent = formatRupiah(svc.price);
    if (hoursEl) hoursEl.textContent = formatBranchHoursRange(branch);
  }

  /**
   * Merender daftar ringkasan catatan Home Service terakhir di perangkat pengguna.
   * Input / Output: tidak ada.
   */
  function renderHomeServiceHistory() {
    const listEl = document.getElementById("hsHistoryList");
    const badgeEl = document.getElementById("hsCountBadge");
    const clearBtn = document.getElementById("btnClearHsHistory");

    if (badgeEl) badgeEl.textContent = `${state.homeServices.length} catatan`;
    if (clearBtn) clearBtn.classList.toggle("hidden", state.homeServices.length === 0);
    if (!listEl) return;

    if (state.homeServices.length === 0) {
      listEl.innerHTML = `<p class="empty-muted">Belum ada permintaan Home Service yang dibuat dari perangkat ini.</p>`;
      return;
    }

    listEl.innerHTML = state.homeServices.slice(0, 4).map((item) => `
      <div class="hs-history-item">
        <div class="hs-history-item-top">
          <span>${escapeHtml(item.code)} &bull; ${escapeHtml(item.name)}</span>
          <span class="font-mono">${escapeHtml(item.typeLabel)}</span>
        </div>
        <div class="hs-history-item-meta">
          ${escapeHtml(item.summary)} &bull; ${escapeHtml(item.date)}
        </div>
      </div>
    `).join("");
  }

  /**
   * Mengganti tab formulir Home Service antara mode Perorangan Pagi dan Borongan/Grup.
   * Input : mode ("morning" | "borongan")
   * Output: tidak ada.
   */
  function switchHomeServiceMode(mode) {
    state.activeHsMode = mode === "borongan" ? "borongan" : "morning";
    document.querySelectorAll("[data-hs-mode]").forEach((btn) => {
      const isMatch = btn.dataset.hsMode === state.activeHsMode;
      btn.classList.toggle("active", isMatch);
      btn.setAttribute("aria-selected", String(isMatch));
    });

    const morningForm = document.getElementById("homeServiceMorningForm");
    const boronganForm = document.getElementById("homeServiceBoronganForm");
    if (morningForm) morningForm.classList.toggle("hidden", state.activeHsMode !== "morning");
    if (boronganForm) boronganForm.classList.toggle("hidden", state.activeHsMode !== "borongan");
  }

  /* --------------------------------------------------------------------------
     BAGIAN 6: MODAL KONFIRMASI (AMAN CSP, FOCUS TRAP TAB/SHIFT+TAB, & SALIN WA)
     -------------------------------------------------------------------------- */

  /**
   * Mengambil daftar elemen fokusabel yang sedang terlihat di dalam kartu modal.
   * Input : container (HTMLElement)
   * Output: Array<HTMLElement>.
   */
  function getModalFocusableElements(container) {
    if (!container) return [];
    const selector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.from(container.querySelectorAll(selector)).filter(
      (el) => el.offsetParent !== null
    );
  }

  /**
   * Membuka modal konfirmasi, menyimpan teks pesan WA aktif untuk tombol Salin,
   * memasang event tombol Cetak & Salin Pesan WA, dan memindahkan fokus ke dalam modal.
   * Input : htmlContent (string HTML isi modal), waPlainText (string teks WA untuk disalin)
   * Output: tidak ada.
   */
  function openModal(htmlContent, waPlainText = "") {
    const backdrop = document.getElementById("ticketModal");
    const body = document.getElementById("modalBody");
    const closeBtn = document.getElementById("modalCloseBtn");
    if (!backdrop || !body) return;

    state.lastFocusedElement = document.activeElement;
    state.activeModalWaText = waPlainText;

    body.innerHTML = htmlContent;
    backdrop.classList.remove("hidden");

    const printBtn = document.getElementById("btnPrintSummary");
    if (printBtn) {
      printBtn.addEventListener("click", () => window.print());
    }

    const copyBtn = document.getElementById("btnCopyWaMessage");
    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        const ok = await copyTextToClipboard(state.activeModalWaText);
        if (ok) {
          copyBtn.textContent = "Tersalin!";
          showToast("Teks pesan WhatsApp berhasil disalin.", "success");
          setTimeout(() => {
            copyBtn.textContent = "Salin Pesan WA";
          }, 2200);
        } else {
          showToast("Gagal menyalin otomatis. Silakan gunakan tombol Kirim WhatsApp.", "error");
        }
      });
    }

    if (closeBtn && typeof closeBtn.focus === "function") {
      closeBtn.focus();
    }
  }

  /**
   * Menutup modal konfirmasi dan mengembalikan fokus keyboard ke tombol pemicu awal.
   * Input / Output: tidak ada.
   */
  function closeModal() {
    const backdrop = document.getElementById("ticketModal");
    if (backdrop && !backdrop.classList.contains("hidden")) {
      backdrop.classList.add("hidden");
      state.activeModalWaText = "";
      if (state.lastFocusedElement && typeof state.lastFocusedElement.focus === "function") {
        state.lastFocusedElement.focus();
      }
    }
  }

  /**
   * Menampilkan modal ringkasan pertanyaan antrean (Template WA #1).
   * Input : inquiry (objek data formulir antrean), waPayload ({ url, text })
   * Output: tidak ada.
   */
  function showQueueInquiryModal(inquiry, waPayload) {
    const branch = getBranchById(inquiry.branchId);
    const svc = getServiceById(inquiry.serviceId);
    const telDigits = sanitizePhoneDigits(branch.waNumber || WHATSAPP_NUMBER);

    openModal(`
      <div class="ticket-receipt-head">
        <span class="eyebrow">Ringkasan Cek Antrean</span>
        <div class="ticket-receipt-title" id="modalTitle">${escapeHtml(branch.name)}</div>
        <span class="status-pill status-open">Siap Dikirim ke WhatsApp</span>
      </div>
      <div class="ticket-receipt-details">
        <div class="receipt-row"><span>Nama</span><strong>${escapeHtml(inquiry.customerName)}</strong></div>
        <div class="receipt-row"><span>No. WhatsApp</span><strong class="font-mono">${escapeHtml(inquiry.customerPhone)}</strong></div>
        <div class="receipt-row"><span>Layanan</span><strong>${escapeHtml(svc.name)}</strong></div>
        <div class="receipt-row"><span>Estimasi Tarif</span><strong class="font-mono">${formatRupiah(svc.price)}</strong></div>
        <div class="receipt-row"><span>Rencana Datang</span><strong>${escapeHtml(inquiry.arrivalWindow)}</strong></div>
        ${inquiry.notes ? `<div class="receipt-row"><span>Catatan</span><strong>${escapeHtml(inquiry.notes)}</strong></div>` : ""}
      </div>
      <div class="kapster-disclaimer" role="note">
        <strong>Catatan Respon &amp; Prioritas:</strong> ${escapeHtml(WALKIN_DISCLAIMER)}
      </div>
      <div class="modal-actions">
        <a href="${escapeHtml(safeHref(waPayload.url))}" target="_blank" rel="noopener noreferrer" class="btn btn-crimson btn-sm">
          Kirim via WhatsApp Sekarang
        </a>
        <button type="button" class="btn btn-navy btn-sm" id="btnCopyWaMessage">Salin Pesan WA</button>
        <a href="tel:+${escapeHtml(telDigits)}" class="btn btn-outline-dark btn-sm">
          Telepon ${escapeHtml(DISPLAY_PHONE)}
        </a>
        <button type="button" class="btn btn-ghost btn-sm" id="btnPrintSummary">Cetak</button>
      </div>
    `, waPayload.text);
  }

  /**
   * Menampilkan modal ringkasan pengajuan Home Service Pagi (Template WA #2).
   * Input : order (objek pesanan pagi), waPayload ({ url, text })
   * Output: tidak ada.
   */
  function showMorningHomeServiceModal(order, waPayload) {
    const branch = getBranchById(order.branchId);
    const telDigits = sanitizePhoneDigits(branch.waNumber || WHATSAPP_NUMBER);

    openModal(`
      <div class="ticket-receipt-head">
        <span class="eyebrow">Home Service Perorangan (Pagi)</span>
        <div class="ticket-receipt-code" id="modalTitle">${escapeHtml(order.code)}</div>
        <span class="status-pill status-open">Menunggu Konfirmasi via WA</span>
      </div>
      <div class="ticket-receipt-details">
        <div class="receipt-row"><span>Pemesan</span><strong>${escapeHtml(order.name)}</strong></div>
        <div class="receipt-row"><span>Cabang Terdekat</span><strong>${escapeHtml(branch.name)}</strong></div>
        <div class="receipt-row"><span>Jadwal Pagi</span><strong>${escapeHtml(order.date)} &bull; ${escapeHtml(order.time)} WIB</strong></div>
        <div class="receipt-row"><span>Perkiraan Jarak</span><strong>${escapeHtml(order.distanceNote || "-")}</strong></div>
        ${order.serviceNote ? `<div class="receipt-row"><span>Kebutuhan Layanan</span><strong>${escapeHtml(order.serviceNote)}</strong></div>` : ""}
        <div class="receipt-row"><span>Alamat</span><strong>${escapeHtml(order.address)}</strong></div>
        <div class="receipt-row"><span>Ketentuan Tarif</span><strong class="font-mono">Mulai Rp35.000 + ongkos jarak</strong></div>
      </div>
      <div class="kapster-disclaimer" role="note">
        <strong>Catatan Respon &amp; Prioritas:</strong> ${escapeHtml(WALKIN_DISCLAIMER)}
      </div>
      <div class="modal-actions">
        <a href="${escapeHtml(safeHref(waPayload.url))}" target="_blank" rel="noopener noreferrer" class="btn btn-crimson btn-sm">
          Kirim via WhatsApp (${escapeHtml(DISPLAY_PHONE)})
        </a>
        <button type="button" class="btn btn-navy btn-sm" id="btnCopyWaMessage">Salin Pesan WA</button>
        <a href="tel:+${escapeHtml(telDigits)}" class="btn btn-outline-dark btn-sm">
          Telepon
        </a>
        <button type="button" class="btn btn-ghost btn-sm" id="btnPrintSummary">Cetak</button>
      </div>
    `, waPayload.text);
  }

  /**
   * Menampilkan modal ringkasan diskusi Home Service Borongan (Template WA #3).
   * Input : order (objek pesanan borongan), waPayload ({ url, text })
   * Output: tidak ada.
   */
  function showBoronganHomeServiceModal(order, waPayload) {
    const telDigits = sanitizePhoneDigits(WHATSAPP_NUMBER);

    openModal(`
      <div class="ticket-receipt-head">
        <span class="eyebrow">Home Service Borongan / Grup</span>
        <div class="ticket-receipt-code" id="modalTitle">${escapeHtml(order.code)}</div>
        <span class="status-pill status-busy">Diskusi Jadwal &amp; Harga via WA</span>
      </div>
      <div class="ticket-receipt-details">
        <div class="receipt-row"><span>Penanggung Jawab</span><strong>${escapeHtml(order.name)}</strong></div>
        <div class="receipt-row"><span>Kebutuhan</span><strong>${escapeHtml(order.groupType)}</strong></div>
        <div class="receipt-row"><span>Jumlah Orang</span><strong>${escapeHtml(order.people)} orang</strong></div>
        <div class="receipt-row"><span>Waktu Fleksibel</span><strong>${escapeHtml(order.date)} (${escapeHtml(order.flexibleTime)})</strong></div>
        <div class="receipt-row"><span>Alamat / Lokasi</span><strong>${escapeHtml(order.address)}</strong></div>
      </div>
      <div class="kapster-disclaimer" role="note">
        <strong>Catatan Respon &amp; Prioritas:</strong> ${escapeHtml(WALKIN_DISCLAIMER)}
      </div>
      <div class="modal-actions">
        <a href="${escapeHtml(safeHref(waPayload.url))}" target="_blank" rel="noopener noreferrer" class="btn btn-navy btn-sm">
          Diskusikan di WhatsApp (${escapeHtml(DISPLAY_PHONE)})
        </a>
        <button type="button" class="btn btn-crimson btn-sm" id="btnCopyWaMessage">Salin Pesan WA</button>
        <a href="tel:+${escapeHtml(telDigits)}" class="btn btn-outline-dark btn-sm">
          Telepon
        </a>
        <button type="button" class="btn btn-ghost btn-sm" id="btnPrintSummary">Cetak</button>
      </div>
    `, waPayload.text);
  }

  /* --------------------------------------------------------------------------
     BAGIAN 7: EVENT LISTENERS & INTERAKSI PENGGUNA
     -------------------------------------------------------------------------- */

  /**
   * Mendaftarkan seluruh event listener UI (navigasi, filter, form, modal, & keyboard).
   * Input / Output: tidak ada.
   */
  function bindEvents() {
    // 1. Toggle menu navigasi mobile (HP)
    const navToggle = document.getElementById("navToggle");
    const mainNav = document.getElementById("mainNav");
    if (navToggle && mainNav) {
      navToggle.addEventListener("click", () => {
        const isOpen = mainNav.classList.toggle("open");
        navToggle.setAttribute("aria-expanded", String(isOpen));
      });
      mainNav.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => {
          mainNav.classList.remove("open");
          navToggle.setAttribute("aria-expanded", "false");
        });
      });
    }

    // 2. Filter kategori pada section Daftar Harga
    document.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeCategory = btn.dataset.category;
        document.querySelectorAll(".filter-btn").forEach((b) => {
          const active = b === btn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-selected", String(active));
        });
        renderPricing();
      });
    });

    // 3. Pengalih tab Home Service (Perorangan Pagi vs Borongan/Grup)
    document.querySelectorAll("[data-hs-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchHomeServiceMode(btn.dataset.hsMode);
      });
    });

    // 4. Tombol hapus riwayat catatan lokal
    document.getElementById("btnClearHsHistory")?.addEventListener("click", clearHomeServices);

    // 5. Delegasi klik untuk pemilihan cabang, pilih layanan ke Antrean, dan pilih layanan ke Home Service
    document.addEventListener("click", (e) => {
      // Tombol "Panduan Kunjungan" di kartu cabang
      const branchBtn = e.target.closest("[data-select-branch]");
      if (branchBtn) {
        const bId = branchBtn.dataset.selectBranch;
        state.activeBranchId = bId;
        const bookingBranch = document.getElementById("bookingBranch");
        if (bookingBranch) bookingBranch.value = bId;
        updateBookingEstimate();
        renderBranchGuide();
        document.getElementById("antrean")?.scrollIntoView({ behavior: "smooth" });
        return;
      }

      // Tombol "Cek Antrean" pada kartu daftar harga
      const pickSvcBtn = e.target.closest("[data-pick-service]");
      if (pickSvcBtn) {
        const svcId = pickSvcBtn.dataset.pickService;
        const bookingSvc = document.getElementById("bookingService");
        if (bookingSvc) bookingSvc.value = svcId;
        updateBookingEstimate();
        showToast(`"${getServiceById(svcId).name}" dipilih ke formulir Cek Antrean.`, "success");
        document.getElementById("antrean")?.scrollIntoView({ behavior: "smooth" });
        return;
      }

      // Tombol "Home Service" pada kartu daftar harga (mengarahkan ke formulir Home Service Pagi)
      const pickHsBtn = e.target.closest("[data-pick-hs]");
      if (pickHsBtn) {
        const svc = getServiceById(pickHsBtn.dataset.pickHs);
        switchHomeServiceMode("morning");
        const hsNoteInput = document.getElementById("hsMorningServiceNote");
        if (hsNoteInput) {
          hsNoteInput.value = `${svc.name} (Home Service Pagi mulai Rp35.000 + ongkos jarak)`;
        }
        showToast(`"${svc.name}" ditambahkan ke catatan Home Service Pagi.`, "success");
        document.getElementById("home-service")?.scrollIntoView({ behavior: "smooth" });
        return;
      }

      // Tab cabang pada section Panduan Kunjungan
      const queueTab = e.target.closest("[data-queue-tab]");
      if (queueTab) {
        state.activeBranchId = queueTab.dataset.queueTab;
        const bookingBranch = document.getElementById("bookingBranch");
        if (bookingBranch) bookingBranch.value = state.activeBranchId;
        updateBookingEstimate();
        renderBranchGuide();
        return;
      }

      // Smart Redirect Rating per cabang (4-5 -> Google Maps ulasan, 1-3 -> WA keluhan privat)
      const rateBtn = e.target.closest("[data-rate-branch][data-rate-value]");
      if (rateBtn) {
        const branchId = rateBtn.dataset.rateBranch;
        const stars = Number(rateBtn.dataset.rateValue || 0);
        if (!branchId || stars < 1 || stars > 5) return;

        const branch = getBranchById(branchId);
        state.branchRatings[branchId] = stars;
        renderBranches();

        if (stars >= 4) {
          const targetUrl = safeHref(branch.reviewUrl || branch.mapsUrl);
          showToast(`Terima kasih (${stars}/5)! Membuka halaman ulasan Google Maps ${branch.shortLabel}...`, "success");
          window.open(targetUrl, "_blank", "noopener,noreferrer");
        } else {
          const privatePayload = buildPrivateFeedbackWaPayload(branchId, stars);
          showToast(`Status: Menunggu konfirmasi kapster / pemilik. Membuka WhatsApp privat...`, "info");
          window.open(safeHref(privatePayload.url), "_blank", "noopener,noreferrer");
        }
      }
    });

    document.getElementById("bookingBranch")?.addEventListener("change", (e) => {
      state.activeBranchId = e.target.value;
      updateBookingEstimate();
      renderBranchGuide();
    });

    document.getElementById("bookingService")?.addEventListener("change", updateBookingEstimate);

    // 6. Tombol chat cepat WhatsApp tanpa mengisi form (untuk tanya ramai/sepi secara instan)
    function openQuickQueueWa() {
      const branchId = document.getElementById("bookingBranch")?.value || state.activeBranchId;
      const serviceId = document.getElementById("bookingService")?.value || null;
      const arrivalWindow = document.getElementById("bookingArrival")?.value || "";
      const customerName = document.getElementById("bookingName")?.value.trim() || "";
      const notes = document.getElementById("bookingNotes")?.value.trim() || "";

      const waPayload = buildQueueInquiryWaPayload({
        branchId,
        serviceId,
        arrivalWindow,
        customerName,
        notes
      });
      window.open(waPayload.url, "_blank", "noopener,noreferrer");
    }

    document.getElementById("btnQuickQueueWa")?.addEventListener("click", openQuickQueueWa);
    document.getElementById("guideQuickWaBtn")?.addEventListener("click", openQuickQueueWa);

    // 7. Submit Formulir Cek Antrean Fleksibel (Template WA #1)
    document.getElementById("queueInquiryForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      clearFormErrors(form);

      const branchId = document.getElementById("bookingBranch").value;
      const serviceId = document.getElementById("bookingService").value;
      const arrivalWindow = document.getElementById("bookingArrival").value;
      const customerName = document.getElementById("bookingName").value.trim();
      const customerPhone = document.getElementById("bookingPhone").value.trim();
      const notes = document.getElementById("bookingNotes").value.trim();

      let valid = true;
      if (customerName.length < 2) {
        setFieldError("bookingName", "Masukkan nama Anda (minimal 2 karakter).");
        valid = false;
      }
      if (!isValidIndoPhone(customerPhone)) {
        setFieldError("bookingPhone", "Masukkan nomor WhatsApp Indonesia yang valid (contoh: 085712345678).");
        valid = false;
      }
      if (!valid) {
        focusFirstInvalid(form);
        showToast("Mohon periksa kolom yang ditandai merah.", "error");
        return;
      }

      const inquiry = { branchId, serviceId, arrivalWindow, customerName, customerPhone, notes };
      const waPayload = buildQueueInquiryWaPayload(inquiry);

      showToast("Ringkasan pesan siap! Klik tombol WhatsApp atau Salin Pesan pada jendela konfirmasi.", "success");
      showQueueInquiryModal(inquiry, waPayload);
    });

    // Menghapus tanda error merah seketika saat pengguna mengetik ulang
    document.addEventListener("input", (e) => {
      const target = e.target;
      if (target && target.classList?.contains("is-invalid")) {
        target.classList.remove("is-invalid");
        target.removeAttribute("aria-invalid");
        const errEl = document.getElementById(`err-${target.id}`);
        if (errEl) errEl.textContent = "";
      }
    });

    // 8. Submit Formulir Home Service Perorangan Pagi (Template WA #2)
    document.getElementById("homeServiceMorningForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      clearFormErrors(form);

      const name = document.getElementById("hsMorningName").value.trim();
      const phone = document.getElementById("hsMorningPhone").value.trim();
      const date = document.getElementById("hsMorningDate").value;
      const time = document.getElementById("hsMorningTime").value;
      const branchId = document.getElementById("hsMorningBranch").value;
      const distanceNote = document.getElementById("hsMorningDistance").value.trim();
      const serviceNote = document.getElementById("hsMorningServiceNote")?.value.trim() || "";
      const address = document.getElementById("hsMorningAddress").value.trim();
      const todayWib = getTodayWibDateString();

      let valid = true;
      if (name.length < 2) {
        setFieldError("hsMorningName", "Mohon isi nama pemesan (minimal 2 karakter).");
        valid = false;
      }
      if (!isValidIndoPhone(phone)) {
        setFieldError("hsMorningPhone", "Masukkan nomor WhatsApp Indonesia yang valid (contoh: 085712345678).");
        valid = false;
      }
      if (!date || date < todayWib) {
        setFieldError("hsMorningDate", "Pilih tanggal hari ini atau tanggal mendatang.");
        valid = false;
      }
      if (address.length < 8) {
        setFieldError("hsMorningAddress", "Mohon lengkapi alamat dan patokan rumah Anda.");
        valid = false;
      }
      if (!valid) {
        focusFirstInvalid(form);
        showToast("Mohon periksa kolom yang ditandai merah.", "error");
        return;
      }

      const branch = getBranchById(branchId);
      const order = {
        code: generateRefCode("HSP"),
        name,
        phone,
        branchId,
        date,
        time,
        distanceNote,
        serviceNote,
        address
      };

      // Simpan ringkasan aman privasi ke localStorage (TANPA nomor HP & TANPA alamat rumah)
      state.homeServices.unshift({
        code: order.code,
        typeLabel: "Pagi (35k+)",
        name: order.name,
        date: order.date,
        summary: `${branch.shortLabel} • Pukul ${time} WIB`,
        createdAt: Date.now()
      });
      state.homeServices = state.homeServices.slice(0, MAX_HISTORY_ITEMS);
      saveHomeServices();
      renderHomeServiceHistory();

      form.reset();
      setDefaultHomeServiceDates();
      document.getElementById("hsMorningBranch").value = branchId;

      const waPayload = buildMorningHomeServiceWaPayload(order);
      showToast(`Ringkasan ${order.code} siap dikirim! Klik tombol WhatsApp atau Salin Pesan.`, "success");
      showMorningHomeServiceModal(order, waPayload);
    });

    // 9. Submit Formulir Home Service Borongan / Grup (Template WA #3)
    document.getElementById("homeServiceBoronganForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      clearFormErrors(form);

      const name = document.getElementById("hsGroupName").value.trim();
      const phone = document.getElementById("hsGroupPhone").value.trim();
      const groupType = document.getElementById("hsGroupType").value;
      const peopleRaw = parseInt(document.getElementById("hsGroupPeople").value, 10);
      const date = document.getElementById("hsGroupDate").value;
      const flexibleTime = document.getElementById("hsGroupTime").value.trim();
      const address = document.getElementById("hsGroupAddress").value.trim();
      const todayWib = getTodayWibDateString();

      let valid = true;
      if (name.length < 2) {
        setFieldError("hsGroupName", "Mohon isi nama penanggung jawab atau instansi.");
        valid = false;
      }
      if (!isValidIndoPhone(phone)) {
        setFieldError("hsGroupPhone", "Masukkan nomor WhatsApp Indonesia yang valid (contoh: 085712345678).");
        valid = false;
      }
      if (Number.isNaN(peopleRaw) || peopleRaw < 2 || peopleRaw > 100) {
        setFieldError("hsGroupPeople", "Masukkan jumlah antara 2 hingga 100 orang.");
        valid = false;
      }
      if (!date || date < todayWib) {
        setFieldError("hsGroupDate", "Pilih tanggal hari ini atau tanggal mendatang.");
        valid = false;
      }
      if (flexibleTime.length < 2) {
        setFieldError("hsGroupTime", "Tuliskan perkiraan waktu yang diharapkan.");
        valid = false;
      }
      if (address.length < 8) {
        setFieldError("hsGroupAddress", "Mohon lengkapi alamat lokasi dan catatan kebutuhan.");
        valid = false;
      }
      if (!valid) {
        focusFirstInvalid(form);
        showToast("Mohon periksa kolom yang ditandai merah.", "error");
        return;
      }

      const order = {
        code: generateRefCode("HSB"),
        name,
        phone,
        groupType,
        people: peopleRaw,
        date,
        flexibleTime,
        address
      };

      // Simpan ringkasan aman privasi ke localStorage (TANPA nomor HP & TANPA alamat lokasi)
      state.homeServices.unshift({
        code: order.code,
        typeLabel: `Borongan (${peopleRaw} org)`,
        name: order.name,
        date: order.date,
        summary: `${groupType} • ${flexibleTime}`,
        createdAt: Date.now()
      });
      state.homeServices = state.homeServices.slice(0, MAX_HISTORY_ITEMS);
      saveHomeServices();
      renderHomeServiceHistory();

      form.reset();
      setDefaultHomeServiceDates();

      const waPayload = buildBoronganHomeServiceWaPayload(order);
      showToast(`Ringkasan Borongan ${order.code} siap! Klik tombol WhatsApp atau Salin Pesan.`, "success");
      showBoronganHomeServiceModal(order, waPayload);
    });

    // 10. Kontrol tutup modal & focus trap aksesibilitas (Escape, backdrop click, Tab/Shift+Tab)
    document.getElementById("modalCloseBtn")?.addEventListener("click", closeModal);
    document.getElementById("ticketModal")?.addEventListener("click", (e) => {
      if (e.target.id === "ticketModal") closeModal();
    });
    document.addEventListener("keydown", (e) => {
      const backdrop = document.getElementById("ticketModal");
      if (!backdrop || backdrop.classList.contains("hidden")) return;

      if (e.key === "Escape") {
        e.preventDefault();
        closeModal();
        return;
      }

      // Focus trap: menahan fokus Tab / Shift+Tab tetap di dalam .modal-card saat modal terbuka
      if (e.key === "Tab") {
        const modalCard = backdrop.querySelector(".modal-card");
        const focusables = getModalFocusableElements(modalCard);
        if (focusables.length === 0) return;

        const firstEl = focusables[0];
        const lastEl = focusables[focusables.length - 1];

        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    });
  }

  /* --------------------------------------------------------------------------
     BAGIAN 8: INISIALISASI APLIKASI SAAT HALAMAN SELESAI DIMUAT
     -------------------------------------------------------------------------- */

  /**
   * Mengatur nilai awal dan batas minimal tanggal input Home Service ke hari ini (WIB).
   * Input / Output: tidak ada.
   */
  function setDefaultHomeServiceDates() {
    const formatted = getTodayWibDateString();
    ["hsMorningDate", "hsGroupDate"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.min = formatted;
      if (!el.value || el.value < formatted) el.value = formatted;
    });
  }

  /**
   * Menyinkronkan catatan bonus pijat dan disclaimer respon kapster dari data.js ke DOM.
   * Input / Output: tidak ada.
   */
  function renderStaticNotes() {
    const massageEl = document.getElementById("massageBonusNote");
    if (massageEl && MASSAGE_BONUS_NOTE) {
      massageEl.innerHTML = `<strong>Catatan Bonus Pijat:</strong> ${escapeHtml(MASSAGE_BONUS_NOTE.replace(/^Catatan Bonus Pijat:\s*/i, ""))}`;
    }
    const disclaimerEl = document.getElementById("queueWalkinDisclaimer");
    if (disclaimerEl && WALKIN_DISCLAIMER) {
      disclaimerEl.innerHTML = `<strong>Catatan Respon &amp; Prioritas:</strong> ${escapeHtml(WALKIN_DISCLAIMER.replace(/^Perlu diketahui:\s*/i, ""))}`;
    }
  }

  /**
   * Menjalankan seluruh fungsi render awal UI secara terpusat.
   * Input / Output: tidak ada.
   */
  function renderAll() {
    renderBrandStory();
    renderHeroSummary();
    renderBranches();
    renderPricing();
    renderBranchGuide();
    renderHomeServiceHistory();
    renderFaqs();
    renderStaticNotes();
  }

  /**
   * Titik masuk utama aplikasi saat DOMContentLoaded.
   * Mengisi tahun footer (WIB), opsi dropdown, state awal, event listener, dan interval jam.
   * Input / Output: tidak ada.
   */
  function init() {
    const yearEl = document.getElementById("footerYear");
    if (yearEl) {
      const wibYear = getTodayWibDateString().slice(0, 4);
      yearEl.textContent = wibYear;
    }

    populateFormSelects();
    setDefaultHomeServiceDates();
    switchHomeServiceMode("morning");
    bindEvents();
    renderAll();
    renderClock();

    // Perbarui jam WIB setiap 1 detik & status buka/tutup cabang setiap 1 menit
    setInterval(renderClock, 1000);
    setInterval(() => {
      renderHeroSummary();
      renderBranches();
      renderBranchGuide();
    }, 60000);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
