/* ============================================================================
   FILE: js/app.js
   FUNGSI UTAMA:
   Mengatur interaktivitas bersama untuk halaman utama (index.html) dan halaman
   terpisah Home Service (home-service.html) Pangkas Rambut Surya Jaya.

   FITUR DI DALAM FILE INI:
   1. Hidrasi tautan WhatsApp terpusat dari WA_TEMPLATES (js/data.js) & email resmi.
   2. Jam WIB real-time (Asia/Jakarta) & status buka/tutup kedua cabang.
   3. Render Linimasa Sejarah, 2 Kartu Cabang + Smart Redirect Rating (4-5 / 1-3).
   4. Render Daftar Harga cukur di tempat + tombol Pilih Layanan menuju #antrean.
   5. Validasi form inline, modal konfirmasi dengan focus trap & tombol Salin Pesan WA.
   6. Disclaimer respon kapster & prioritas walk-in pada section dan modal WA.
   7. Riwayat ringkasan Home Service aman privasi di localStorage (tanpa HP/alamat).
   ============================================================================ */

(() => {
  const {
    WHATSAPP_NUMBER,
    DISPLAY_PHONE,
    BRANCH_2_WHATSAPP_NUMBER,
    BRANCH_2_DISPLAY_PHONE,
    HOME_SERVICE_BRANCH_ID,
    OFFICIAL_EMAIL,
    BRAND_STORY,
    BRANCHES,
    CATEGORY_LABELS,
    SERVICES,
    MASSAGE_BONUS_NOTE,
    WALKIN_DISCLAIMER,
    HOME_SERVICE_MORNING_RULES,
    FAQS
  } = window.SURYA_JAYA_DATA;

  const JAKARTA_TZ = "Asia/Jakarta";
  const STORAGE_KEY_HS = "sj_hs_history_safe_v1";
  const MAX_HISTORY_ITEMS = 6;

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

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sanitizePhoneDigits(num) {
    return String(num ?? "").replace(/[^0-9]/g, "");
  }

  function isSafeHttpsUrl(url) {
    try {
      const parsed = new URL(String(url ?? ""));
      return parsed.protocol === "https:";
    } catch (_) {
      return false;
    }
  }

  function safeHref(url, fallback = "#") {
    return isSafeHttpsUrl(url) ? url : fallback;
  }

  function isValidIndoPhone(phone) {
    const cleaned = String(phone ?? "").replace(/[\s\-()]/g, "");
    return /^(\+62|62|0)8[1-9][0-9]{7,11}$/.test(cleaned);
  }

  function formatRupiah(amount) {
    return "Rp" + Number(amount || 0).toLocaleString("id-ID");
  }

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

  function getBranchById(id) {
    return BRANCHES.find((b) => b.id === id) || BRANCHES[0];
  }

  function getServiceById(id) {
    return SERVICES.find((s) => s.id === id) || SERVICES[0];
  }

  function getServicePrice(svc, branchId) {
    if (svc?.pricesByBranch && branchId && Object.prototype.hasOwnProperty.call(svc.pricesByBranch, branchId)) {
      return svc.pricesByBranch[branchId];
    }
    return svc?.price || 0;
  }

  function isServiceAvailableAtBranch(svc, branchId) {
    return !svc?.availableBranches || svc.availableBranches.includes(branchId);
  }

  function getServicesForBranch(branchId) {
    return SERVICES.filter((s) => isServiceAvailableAtBranch(s, branchId));
  }

  function isBranchOpen(branch, date = new Date()) {
    const hour = getJakartaHour(date);
    return hour >= branch.openHour && hour < branch.closeHour;
  }

  function formatBranchHoursRange(branch) {
    const open = String(branch.openHour).padStart(2, "0") + ":00";
    const close = String(branch.closeHour).padStart(2, "0") + ":00";
    return `${open} – ${close} WIB`;
  }

  function generateRefCode(prefix) {
    const suffix = String(Math.floor(100 + Math.random() * 900));
    return `${prefix}-${suffix}`;
  }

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

  async function copyTextToClipboard(text) {
    if (!text) return false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {
      // Lanjut ke fallback textarea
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

  function focusFirstInvalid(form) {
    const first = form?.querySelector(".is-invalid");
    if (first && typeof first.focus === "function") {
      first.focus();
    }
  }

  /* --------------------------------------------------------------------------
     BAGIAN 3: PENYIMPANAN LOKAL AMAN PRIVASI (HOME SERVICE)
     -------------------------------------------------------------------------- */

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

  function saveHomeServices() {
    try {
      localStorage.setItem(
        STORAGE_KEY_HS,
        JSON.stringify(state.homeServices.slice(0, MAX_HISTORY_ITEMS))
      );
    } catch (_) {
      // Abaikan jika browser memblokir storage
    }
  }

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
     BAGIAN 4: GENERATOR URL & TEMPLATE PESAN WHATSAPP TERPUSAT
     -------------------------------------------------------------------------- */

  function buildWaPayload(phoneNumber, lines) {
    const digits = sanitizePhoneDigits(phoneNumber) || sanitizePhoneDigits(WHATSAPP_NUMBER);
    const text = lines.join("\n");
    return {
      url: `https://wa.me/${digits}?text=${encodeURIComponent(text)}`,
      text
    };
  }

  const WA_TEMPLATES = {
    generalQueue() {
      return buildWaPayload(WHATSAPP_NUMBER, [
        "[CEK ANTREAN]",
        "Halo Pangkas Rambut Surya Jaya,",
        "Saya mau tanya kondisi antrean saat ini."
      ]);
    },
    homeServiceGeneral() {
      return buildWaPayload(BRANCH_2_WHATSAPP_NUMBER, [
        "[HOME SERVICE - CABANG 2]",
        "Halo Admin 2 (Pangkas Rambut Surya Jaya Dua),",
        "Saya ingin bertanya tentang layanan panggilan ke lokasi (Home Service / Borongan)."
      ]);
    },
    scheduleVerify(branch) {
      return buildWaPayload(branch.waNumber || WHATSAPP_NUMBER, [
        "[VERIFIKASI JADWAL]",
        `Halo ${branch.name},`,
        "Saya ingin menanyakan jadwal spesifik / jam pagi.",
        `• Cabang Tujuan: ${branch.name}`,
        `• Kode Sumber: ${branch.scheduleSourceCode || "WEB-SJ"}`,
        "Apakah kapster tersedia di jam yang saya tuju? Terima kasih."
      ]);
    },
    privateFeedback(branch, stars) {
      return buildWaPayload(branch.waNumber || WHATSAPP_NUMBER, [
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
      "Saya ingin menanyakan kondisi antrean saat ini:",
      `• Cabang: ${branch.name}`
    ];

    if (customerName) lines.push(`• Nama: ${customerName}`);
    if (customerPhone) lines.push(`• No. WA: ${customerPhone}`);
    if (svc) lines.push(`• Rencana Layanan: ${svc.name} (${formatRupiah(getServicePrice(svc, branch.id))})`);
    if (arrivalWindow) lines.push(`• Rencana Kedatangan: ${arrivalWindow}`);
    if (notes) lines.push(`• Catatan: ${notes}`);
    lines.push("Apakah sekarang sedang ramai atau masih longgar untuk datang? Terima kasih.");

    return buildWaPayload(branch.waNumber, lines);
  }

  function buildMorningHomeServiceWaPayload(order) {
    const branch = getBranchById(HOME_SERVICE_BRANCH_ID);
    const lines = [
      "[HOME SERVICE PAGI - CABANG 2]",
      `Halo ${branch.adminLabel || "Admin 2"} (${branch.name}),`,
      "Saya ingin mengajukan layanan Home Service Perorangan (Khusus Pagi Hari):",
      `• Kode Ref: ${order.code}`,
      `• Nama: ${order.name}`,
      `• No. WA: ${order.phone}`,
      `• Cabang Layanan: ${branch.name}`,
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
    return buildWaPayload(BRANCH_2_WHATSAPP_NUMBER, lines);
  }

  function buildBoronganHomeServiceWaPayload(order) {
    const branch = getBranchById(HOME_SERVICE_BRANCH_ID);
    const lines = [
      "[HOME SERVICE BORONGAN - CABANG 2]",
      `Halo ${branch.adminLabel || "Admin 2"} (${branch.name}),`,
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
    return buildWaPayload(BRANCH_2_WHATSAPP_NUMBER, lines);
  }

  /* --------------------------------------------------------------------------
     BAGIAN 5: HIDRASI LINK WHATSAPP/EMAIL & RENDER ANTARMUKA
     -------------------------------------------------------------------------- */

  // Mengisi link WA pendek di HTML agar seluruh template tetap terpusat di js/data.js
  function hydrateStaticLinks() {
    document.querySelectorAll("[data-wa-type]").forEach((el) => {
      const type = el.dataset.waType;
      const payload = type === "hs-general"
        ? WA_TEMPLATES.homeServiceGeneral()
        : WA_TEMPLATES.generalQueue();
      el.href = safeHref(payload.url);
    });

    document.querySelectorAll("[data-wa-schedule]").forEach((el) => {
      const branch = getBranchById(el.dataset.waSchedule);
      el.href = safeHref(WA_TEMPLATES.scheduleVerify(branch).url);
    });

    const footerEmail = document.getElementById("footerEmailLink");
    if (footerEmail && OFFICIAL_EMAIL) {
      footerEmail.textContent = OFFICIAL_EMAIL;
      footerEmail.href = `mailto:${OFFICIAL_EMAIL}`;
    }
  }

  function renderClock() {
    const el = document.getElementById("liveClock");
    if (el) el.textContent = formatTimeWib(new Date());
  }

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

  function renderHeroSummary() {
    const container = document.getElementById("heroBranchSummary");
    if (!container) return;

    container.innerHTML = BRANCHES.map((branch) => {
      const open = isBranchOpen(branch);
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
          </div>
        </div>
      `;
    }).join("");
  }

  function renderBranches() {
    const grid = document.getElementById("branchesGrid");
    if (grid) {
      grid.innerHTML = BRANCHES.map((branch) => {
        const open = isBranchOpen(branch);
        const scheduleVerifyPayload = WA_TEMPLATES.scheduleVerify(branch);
        const mapsHref = safeHref(branch.mapsUrl);
        const reviewHref = safeHref(branch.reviewUrl || branch.mapsUrl);
        const selectedStars = Number(state.branchRatings[branch.id] || 0);

        const starsHtml = [1, 2, 3, 4, 5].map((starVal) => `
          <button
            type="button"
            class="rating-star-btn ${selectedStars >= starVal ? "is-active" : ""}"
            data-rate-branch="${escapeHtml(branch.id)}"
            data-rate-value="${starVal}"
            aria-label="Beri ${starVal} bintang untuk ${escapeHtml(branch.name)}"
          >&#9733;</button>
        `).join("");

        let feedbackHtml = "";
        if (selectedStars >= 4) {
          feedbackHtml = `
            <div class="rating-feedback is-positive" role="status">
              <p>Terima kasih atas rating <strong>${selectedStars}/5 bintang</strong>! Silakan lanjutkan ulasan ke Google Maps ${escapeHtml(branch.shortLabel)}.</p>
              <a href="${escapeHtml(reviewHref)}" target="_blank" rel="noopener noreferrer" class="btn btn-crimson btn-xs">Buka Ulasan Google Maps</a>
            </div>
          `;
        } else if (selectedStars >= 1) {
          const privateWa = WA_TEMPLATES.privateFeedback(branch, selectedStars);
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
                <li><strong>Jam Operasional Standar:</strong> ${escapeHtml(branch.standardHoursLabel || branch.hoursLabel)}</li>
                <li><strong>Formasi Kapster:</strong> ${escapeHtml(branch.capsterSetup)}</li>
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
                <a href="${escapeHtml(safeHref(scheduleVerifyPayload.url))}" target="_blank" rel="noopener noreferrer" class="btn btn-navy btn-sm">
                  ${escapeHtml(branch.adminLabel || "Admin WA")} (${escapeHtml(branch.phone)})
                </a>
                <button type="button" class="btn btn-outline-dark btn-sm" data-select-branch="${escapeHtml(branch.id)}">
                  Panduan Kunjungan
                </button>
              </div>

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

  // Daftar harga murni layanan cukur di tempat (tanpa tombol Home Service)
  function renderPricing() {
    const grid = document.getElementById("pricingGrid");
    if (!grid) return;

    const filtered = state.activeCategory === "all"
      ? SERVICES
      : SERVICES.filter((s) => s.category === state.activeCategory);

    grid.innerHTML = filtered.map((svc) => {
      const hasBranchPrice = Boolean(svc.pricesByBranch);
      const priceLabel = hasBranchPrice
        ? `C1 ${formatRupiah(svc.pricesByBranch["cabang-1"])} • C2 ${formatRupiah(svc.pricesByBranch["cabang-2"])}`
        : formatRupiah(svc.price);
      const onlyBranch2 = Array.isArray(svc.availableBranches) && svc.availableBranches.length === 1 && svc.availableBranches[0] === "cabang-2";
      const badgeHtml = onlyBranch2
        ? `<span class="price-badge-pop">Khusus Cabang 2</span>`
        : svc.popular
          ? `<span class="price-badge-pop">Favorit</span>`
          : "";

      return `
      <article class="price-card">
        <div>
          <div class="price-card-top">
            <span class="price-cat">${escapeHtml(CATEGORY_LABELS[svc.category] || svc.category)}</span>
            ${badgeHtml}
          </div>
          <h3>${escapeHtml(svc.name)}</h3>
          <p>${escapeHtml(svc.description)}</p>
        </div>
        <div class="price-card-bottom">
          <div>
            <span class="price-amount">${escapeHtml(priceLabel)}</span>
            <span class="price-duration">Estimasi ±${svc.durationMin} menit</span>
          </div>
          <button type="button" class="btn btn-outline-dark btn-xs" data-pick-service="${escapeHtml(svc.id)}">
            Pilih Layanan
          </button>
        </div>
      </article>
      `;
    }).join("");
  }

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
  }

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

  function renderStaticNotes() {
    const massageEl = document.getElementById("massageBonusNote");
    if (massageEl && MASSAGE_BONUS_NOTE) {
      massageEl.innerHTML = `<strong>Catatan Bonus Pijat:</strong> ${escapeHtml(MASSAGE_BONUS_NOTE)}`;
    }
    ["queueWalkinDisclaimer", "hsWalkinDisclaimer"].forEach((id) => {
      const el = document.getElementById(id);
      if (el && WALKIN_DISCLAIMER) {
        el.innerHTML = `<strong>Catatan Respon &amp; Prioritas:</strong> ${escapeHtml(WALKIN_DISCLAIMER)}`;
      }
    });
  }

  function populateServiceSelectForBranch(branchId) {
    const bookingService = document.getElementById("bookingService");
    if (!bookingService) return;
    const prev = bookingService.value;
    const available = getServicesForBranch(branchId);
    bookingService.innerHTML = available.map(
      (s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)} — ${formatRupiah(getServicePrice(s, branchId))}</option>`
    ).join("");
    if (prev && available.some((s) => s.id === prev)) {
      bookingService.value = prev;
    }
  }

  function populateFormSelects() {
    const bookingBranch = document.getElementById("bookingBranch");
    if (bookingBranch) {
      const prev = bookingBranch.value;
      bookingBranch.innerHTML = BRANCHES.map(
        (b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.name)}</option>`
      ).join("");
      bookingBranch.value = prev || state.activeBranchId;
    }

    // Home Service & Borongan khusus Cabang 2 (Pangkas Rambut Surya Jaya Dua)
    const hsBranch = document.getElementById("hsMorningBranch");
    if (hsBranch) {
      const branch2 = getBranchById(HOME_SERVICE_BRANCH_ID);
      hsBranch.innerHTML = `<option value="${escapeHtml(branch2.id)}">${escapeHtml(branch2.name)} (${escapeHtml(branch2.adminLabel || "Admin 2")})</option>`;
      hsBranch.value = branch2.id;
    }

    populateServiceSelectForBranch(bookingBranch?.value || state.activeBranchId);
    updateBookingEstimate();
  }

  function updateBookingEstimate() {
    const branchId = document.getElementById("bookingBranch")?.value || state.activeBranchId;
    const serviceId = document.getElementById("bookingService")?.value || SERVICES[0].id;
    const branch = getBranchById(branchId);
    const svc = getServiceById(serviceId);

    const priceEl = document.getElementById("bookingEstPrice");
    const hoursEl = document.getElementById("bookingEstHours");
    if (priceEl) priceEl.textContent = formatRupiah(getServicePrice(svc, branch.id));
    if (hoursEl) hoursEl.textContent = formatBranchHoursRange(branch);
  }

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
     BAGIAN 6: MODAL KONFIRMASI (FOCUS TRAP TAB/SHIFT+TAB & SALIN PESAN WA)
     -------------------------------------------------------------------------- */

  function getModalFocusableElements(container) {
    if (!container) return [];
    const selector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.from(container.querySelectorAll(selector)).filter(
      (el) => el.offsetParent !== null
    );
  }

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
        <div class="receipt-row"><span>Estimasi Tarif</span><strong class="font-mono">${formatRupiah(getServicePrice(svc, branch.id))}</strong></div>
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
          Telepon ${escapeHtml(branch.phone || DISPLAY_PHONE)}
        </a>
        <button type="button" class="btn btn-ghost btn-sm" id="btnPrintSummary">Cetak</button>
      </div>
    `, waPayload.text);
  }

  function showMorningHomeServiceModal(order, waPayload) {
    const branch = getBranchById(HOME_SERVICE_BRANCH_ID);
    const telDigits = sanitizePhoneDigits(BRANCH_2_WHATSAPP_NUMBER);

    openModal(`
      <div class="ticket-receipt-head">
        <span class="eyebrow">Home Service Perorangan (Pagi) • Cabang 2</span>
        <div class="ticket-receipt-code" id="modalTitle">${escapeHtml(order.code)}</div>
        <span class="status-pill status-open">Menunggu Konfirmasi Admin 2 via WA</span>
      </div>
      <div class="ticket-receipt-details">
        <div class="receipt-row"><span>Pemesan</span><strong>${escapeHtml(order.name)}</strong></div>
        <div class="receipt-row"><span>Cabang Layanan</span><strong>${escapeHtml(branch.name)}</strong></div>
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
          Kirim via WA Admin 2 (${escapeHtml(BRANCH_2_DISPLAY_PHONE)})
        </a>
        <button type="button" class="btn btn-navy btn-sm" id="btnCopyWaMessage">Salin Pesan WA</button>
        <a href="tel:+${escapeHtml(telDigits)}" class="btn btn-outline-dark btn-sm">
          Telepon
        </a>
        <button type="button" class="btn btn-ghost btn-sm" id="btnPrintSummary">Cetak</button>
      </div>
    `, waPayload.text);
  }

  function showBoronganHomeServiceModal(order, waPayload) {
    const telDigits = sanitizePhoneDigits(BRANCH_2_WHATSAPP_NUMBER);

    openModal(`
      <div class="ticket-receipt-head">
        <span class="eyebrow">Home Service Borongan / Grup • Cabang 2</span>
        <div class="ticket-receipt-code" id="modalTitle">${escapeHtml(order.code)}</div>
        <span class="status-pill status-busy">Diskusi Jadwal &amp; Harga via WA Admin 2</span>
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
          Diskusikan di WA Admin 2 (${escapeHtml(BRANCH_2_DISPLAY_PHONE)})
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

  function bindEvents() {
    // 1. Toggle menu navigasi mobile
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

    // 2. Filter kategori layanan (index.html) menggunakan aria-pressed
    document.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeCategory = btn.dataset.category;
        document.querySelectorAll(".filter-btn").forEach((b) => {
          const active = b === btn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        renderPricing();
      });
    });

    // 3. Switcher tab Home Service (home-service.html)
    document.querySelectorAll("[data-hs-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchHomeServiceMode(btn.dataset.hsMode);
      });
    });

    // 4. Hapus riwayat catatan Home Service
    document.getElementById("btnClearHsHistory")?.addEventListener("click", clearHomeServices);

    // 5. Delegasi klik lintas elemen dinamis
    document.addEventListener("click", (e) => {
      const branchBtn = e.target.closest("[data-select-branch]");
      if (branchBtn) {
        const bId = branchBtn.dataset.selectBranch;
        state.activeBranchId = bId;
        const bookingBranch = document.getElementById("bookingBranch");
        if (bookingBranch) bookingBranch.value = bId;
        populateServiceSelectForBranch(bId);
        updateBookingEstimate();
        renderBranchGuide();
        document.getElementById("antrean")?.scrollIntoView({ behavior: "smooth" });
        return;
      }

      const pickSvcBtn = e.target.closest("[data-pick-service]");
      if (pickSvcBtn) {
        const svcId = pickSvcBtn.dataset.pickService;
        const svc = getServiceById(svcId);
        const bookingBranch = document.getElementById("bookingBranch");
        // Jika layanan hanya tersedia di Cabang 2 (mis. Paket Hemat), arahkan cabang otomatis
        if (!isServiceAvailableAtBranch(svc, state.activeBranchId) && Array.isArray(svc.availableBranches)) {
          state.activeBranchId = svc.availableBranches[0];
          if (bookingBranch) bookingBranch.value = state.activeBranchId;
          renderBranchGuide();
        }
        populateServiceSelectForBranch(bookingBranch?.value || state.activeBranchId);
        const bookingSvc = document.getElementById("bookingService");
        if (bookingSvc) bookingSvc.value = svcId;
        updateBookingEstimate();
        showToast(`"${svc.name}" dipilih (${getBranchById(state.activeBranchId).shortLabel}). Silakan lanjut konfirmasi antrean.`, "success");
        document.getElementById("antrean")?.scrollIntoView({ behavior: "smooth" });
        return;
      }

      const queueTab = e.target.closest("[data-queue-tab]");
      if (queueTab) {
        state.activeBranchId = queueTab.dataset.queueTab;
        const bookingBranch = document.getElementById("bookingBranch");
        if (bookingBranch) bookingBranch.value = state.activeBranchId;
        populateServiceSelectForBranch(state.activeBranchId);
        updateBookingEstimate();
        renderBranchGuide();
        return;
      }

      // Smart Redirect Rating per cabang (4-5 -> Google Maps ulasan, 1-3 -> WA privat)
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
          const privatePayload = WA_TEMPLATES.privateFeedback(branch, stars);
          showToast("Status: Menunggu konfirmasi kapster / pemilik. Membuka WhatsApp privat...", "info");
          window.open(safeHref(privatePayload.url), "_blank", "noopener,noreferrer");
        }
      }
    });

    document.getElementById("bookingBranch")?.addEventListener("change", (e) => {
      state.activeBranchId = e.target.value;
      populateServiceSelectForBranch(state.activeBranchId);
      updateBookingEstimate();
      renderBranchGuide();
    });

    document.getElementById("bookingService")?.addEventListener("change", updateBookingEstimate);

    // 6. Tombol chat cepat cek antrean tanpa mengisi form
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

    // 7. Submit Formulir Konfirmasi Antrean (index.html)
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

    // Hapus penanda merah error saat pengguna mulai memperbaiki input
    document.addEventListener("input", (e) => {
      const target = e.target;
      if (target && target.classList?.contains("is-invalid")) {
        target.classList.remove("is-invalid");
        target.removeAttribute("aria-invalid");
        const errEl = document.getElementById(`err-${target.id}`);
        if (errEl) errEl.textContent = "";
      }
    });

    // 8. Submit Formulir Home Service Pagi (home-service.html)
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

    // 9. Submit Formulir Home Service Borongan / Grup (home-service.html)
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
     BAGIAN 8: INISIALISASI APLIKASI
     -------------------------------------------------------------------------- */

  function setDefaultHomeServiceDates() {
    const formatted = getTodayWibDateString();
    ["hsMorningDate", "hsGroupDate"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.min = formatted;
      if (!el.value || el.value < formatted) el.value = formatted;
    });
  }

  function renderAll() {
    hydrateStaticLinks();
    renderBrandStory();
    renderHeroSummary();
    renderBranches();
    renderPricing();
    renderBranchGuide();
    renderHomeServiceHistory();
    renderFaqs();
    renderStaticNotes();
  }

  function init() {
    const yearEl = document.getElementById("footerYear");
    if (yearEl) {
      yearEl.textContent = getTodayWibDateString().slice(0, 4);
    }

    populateFormSelects();
    setDefaultHomeServiceDates();
    switchHomeServiceMode("morning");
    bindEvents();
    renderAll();

    if (document.getElementById("liveClock")) {
      renderClock();
      setInterval(renderClock, 1000);
    }
    if (document.getElementById("branchesGrid") || document.getElementById("heroBranchSummary")) {
      setInterval(() => {
        renderHeroSummary();
        renderBranches();
        renderBranchGuide();
      }, 60000);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
