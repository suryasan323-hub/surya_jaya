/* =========================================================
   Pangkas Rambut Surya Jaya - Application Logic
   ========================================================= */

(() => {
  const {
    WHATSAPP_NUMBER,
    DISPLAY_PHONE,
    BRAND_STORY,
    BRANCHES,
    CATEGORY_LABELS,
    SERVICES,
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
    homeServices: loadHomeServices(),
    lastFocusedElement: null
  };

  /* ---------------- Utilities ---------------- */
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

  /* ---------------- Inline Form Validation Helpers ---------------- */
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

  /* ---------------- Privacy-Safe Local Storage ---------------- */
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
      // Storage may be blocked in strict private browsing; ignore gracefully.
    }
  }

  function clearHomeServices() {
    state.homeServices = [];
    try {
      localStorage.removeItem(STORAGE_KEY_HS);
    } catch (_) {
      // Ignore storage errors.
    }
    renderHomeServiceHistory();
    showToast("Riwayat catatan di perangkat ini telah dihapus.", "info");
  }

  /* ---------------- WhatsApp Message Builders ---------------- */
  function buildWaLink(phoneNumber, lines) {
    const digits = sanitizePhoneDigits(phoneNumber) || sanitizePhoneDigits(WHATSAPP_NUMBER);
    return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  function buildQueueInquiryWaUrl({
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

    return buildWaLink(branch.waNumber, lines);
  }

  function buildMorningHomeServiceWaUrl(order) {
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
      `• Perkiraan Jarak: ${order.distanceNote || "Mohon dicek dari alamat"}`,
      `• Alamat Lengkap: ${order.address}`,
      `• Ketentuan Tarif: Potong rambut mulai ${formatRupiah(HOME_SERVICE_MORNING_RULES.basePrice)} + ongkos jarak sesuai kesepakatan.`,
      "Mohon konfirmasi ketersediaan jadwal pagi dan kesepakatan ongkos jaraknya. Terima kasih."
    ];
    return buildWaLink(branch.waNumber, lines);
  }

  function buildBoronganHomeServiceWaUrl(order) {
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
    return buildWaLink(WHATSAPP_NUMBER, lines);
  }

  /* ---------------- Rendering ---------------- */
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
      const waUrl = buildQueueInquiryWaUrl({ branchId: branch.id });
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
            <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="mini-link mini-link-wa">WA</a>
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
        const waCheckUrl = buildQueueInquiryWaUrl({ branchId: branch.id });
        const mapsHref = safeHref(branch.mapsUrl);
        const sharelocHref = safeHref(branch.sharelocWaUrl);
        const waDigits = sanitizePhoneDigits(branch.waNumber || WHATSAPP_NUMBER);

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
                <li><strong>Jam Buka:</strong> ${escapeHtml(branch.hoursLabel)}</li>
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
                <a href="${escapeHtml(waCheckUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-navy btn-sm">
                  Tanya Antrean via WA
                </a>
                <button type="button" class="btn btn-outline-dark btn-sm" data-select-branch="${escapeHtml(branch.id)}">
                  Panduan Kunjungan
                </button>
              </div>
              <p class="branch-shareloc-link">
                Butuh panduan tambahan? <a href="${escapeHtml(sharelocHref)}" target="_blank" rel="noopener noreferrer">Minta shareloc via WA</a>
              </p>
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
          <button type="button" class="btn btn-outline-dark btn-xs" data-pick-service="${escapeHtml(svc.id)}">
            Pilih Layanan
          </button>
        </div>
      </article>
    `).join("");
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
    if (hoursEl) hoursEl.textContent = branch.hoursLabel;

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

  /* ---------------- Modals (CSP-Safe, Accessible) ---------------- */
  function openModal(htmlContent) {
    const backdrop = document.getElementById("ticketModal");
    const body = document.getElementById("modalBody");
    const closeBtn = document.getElementById("modalCloseBtn");
    if (!backdrop || !body) return;

    state.lastFocusedElement = document.activeElement;
    body.innerHTML = htmlContent;
    backdrop.classList.remove("hidden");

    const printBtn = document.getElementById("btnPrintSummary");
    if (printBtn) {
      printBtn.addEventListener("click", () => window.print());
    }

    if (closeBtn && typeof closeBtn.focus === "function") {
      closeBtn.focus();
    }
  }

  function closeModal() {
    const backdrop = document.getElementById("ticketModal");
    if (backdrop && !backdrop.classList.contains("hidden")) {
      backdrop.classList.add("hidden");
      if (state.lastFocusedElement && typeof state.lastFocusedElement.focus === "function") {
        state.lastFocusedElement.focus();
      }
    }
  }

  function showQueueInquiryModal(inquiry, waUrl) {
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
      <div class="modal-actions">
        <a href="${escapeHtml(safeHref(waUrl))}" target="_blank" rel="noopener noreferrer" class="btn btn-crimson btn-sm">
          Kirim via WhatsApp Sekarang
        </a>
        <a href="tel:+${escapeHtml(telDigits)}" class="btn btn-outline-dark btn-sm">
          Telepon ${escapeHtml(DISPLAY_PHONE)}
        </a>
        <button type="button" class="btn btn-ghost btn-sm" id="btnPrintSummary">Cetak</button>
      </div>
    `);
  }

  function showMorningHomeServiceModal(order, waUrl) {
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
        <div class="receipt-row"><span>Alamat</span><strong>${escapeHtml(order.address)}</strong></div>
        <div class="receipt-row"><span>Ketentuan Tarif</span><strong class="font-mono">Mulai Rp35.000 + ongkos jarak</strong></div>
      </div>
      <div class="modal-actions">
        <a href="${escapeHtml(safeHref(waUrl))}" target="_blank" rel="noopener noreferrer" class="btn btn-crimson btn-sm">
          Kirim via WhatsApp (${escapeHtml(DISPLAY_PHONE)})
        </a>
        <a href="tel:+${escapeHtml(telDigits)}" class="btn btn-outline-dark btn-sm">
          Telepon
        </a>
        <button type="button" class="btn btn-ghost btn-sm" id="btnPrintSummary">Cetak</button>
      </div>
    `);
  }

  function showBoronganHomeServiceModal(order, waUrl) {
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
      <div class="modal-actions">
        <a href="${escapeHtml(safeHref(waUrl))}" target="_blank" rel="noopener noreferrer" class="btn btn-navy btn-sm">
          Diskusikan di WhatsApp (${escapeHtml(DISPLAY_PHONE)})
        </a>
        <a href="tel:+${escapeHtml(telDigits)}" class="btn btn-outline-dark btn-sm">
          Telepon
        </a>
        <button type="button" class="btn btn-ghost btn-sm" id="btnPrintSummary">Cetak</button>
      </div>
    `);
  }

  /* ---------------- Event Listeners ---------------- */
  function bindEvents() {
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

    // Pricing category tabs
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

    // Home service mode switcher
    document.querySelectorAll("[data-hs-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchHomeServiceMode(btn.dataset.hsMode);
      });
    });

    // Clear local HS history
    document.getElementById("btnClearHsHistory")?.addEventListener("click", clearHomeServices);

    // Delegated clicks
    document.addEventListener("click", (e) => {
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

      const pickSvcBtn = e.target.closest("[data-pick-service]");
      if (pickSvcBtn) {
        const svcId = pickSvcBtn.dataset.pickService;
        const bookingSvc = document.getElementById("bookingService");
        if (bookingSvc) bookingSvc.value = svcId;
        updateBookingEstimate();
        showToast(`Layanan "${getServiceById(svcId).name}" dipilih untuk tanya antrean.`, "success");
        document.getElementById("antrean")?.scrollIntoView({ behavior: "smooth" });
        return;
      }

      const queueTab = e.target.closest("[data-queue-tab]");
      if (queueTab) {
        state.activeBranchId = queueTab.dataset.queueTab;
        const bookingBranch = document.getElementById("bookingBranch");
        if (bookingBranch) bookingBranch.value = state.activeBranchId;
        updateBookingEstimate();
        renderBranchGuide();
      }
    });

    document.getElementById("bookingBranch")?.addEventListener("change", (e) => {
      state.activeBranchId = e.target.value;
      updateBookingEstimate();
      renderBranchGuide();
    });

    document.getElementById("bookingService")?.addEventListener("change", updateBookingEstimate);

    // Quick direct queue WA check buttons
    function openQuickQueueWa() {
      const branchId = document.getElementById("bookingBranch")?.value || state.activeBranchId;
      const serviceId = document.getElementById("bookingService")?.value || null;
      const arrivalWindow = document.getElementById("bookingArrival")?.value || "";
      const customerName = document.getElementById("bookingName")?.value.trim() || "";
      const notes = document.getElementById("bookingNotes")?.value.trim() || "";

      const waUrl = buildQueueInquiryWaUrl({
        branchId,
        serviceId,
        arrivalWindow,
        customerName,
        notes
      });
      window.open(waUrl, "_blank", "noopener,noreferrer");
    }

    document.getElementById("btnQuickQueueWa")?.addEventListener("click", openQuickQueueWa);
    document.getElementById("guideQuickWaBtn")?.addEventListener("click", openQuickQueueWa);

    // Queue inquiry submit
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
      const waUrl = buildQueueInquiryWaUrl(inquiry);

      showToast("Pesan siap! Klik tombol WhatsApp pada jendela konfirmasi bila tidak terbuka otomatis.", "success");
      showQueueInquiryModal(inquiry, waUrl);
    });

    // Clear inline error as user types
    document.addEventListener("input", (e) => {
      const target = e.target;
      if (target && target.classList?.contains("is-invalid")) {
        target.classList.remove("is-invalid");
        target.removeAttribute("aria-invalid");
        const errEl = document.getElementById(`err-${target.id}`);
        if (errEl) errEl.textContent = "";
      }
    });

    // Mode A: Individual Morning Home Service submit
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
        address
      };

      // Privacy-safe history: store only reference summary (NO phone & NO full address)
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

      const waUrl = buildMorningHomeServiceWaUrl(order);
      showToast(`Ringkasan ${order.code} siap dikirim ke WhatsApp!`, "success");
      showMorningHomeServiceModal(order, waUrl);
    });

    // Mode B: Group / Borongan Home Service submit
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

      // Privacy-safe history: store only reference summary (NO phone & NO full address)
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

      const waUrl = buildBoronganHomeServiceWaUrl(order);
      showToast(`Ringkasan Borongan ${order.code} siap dikirim ke WhatsApp!`, "success");
      showBoronganHomeServiceModal(order, waUrl);
    });

    // Modal close handlers
    document.getElementById("modalCloseBtn")?.addEventListener("click", closeModal);
    document.getElementById("ticketModal")?.addEventListener("click", (e) => {
      if (e.target.id === "ticketModal") closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeModal();
    });
  }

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
    renderBrandStory();
    renderHeroSummary();
    renderBranches();
    renderPricing();
    renderBranchGuide();
    renderHomeServiceHistory();
    renderFaqs();
  }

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

    setInterval(renderClock, 1000);
    setInterval(() => {
      renderHeroSummary();
      renderBranches();
      renderBranchGuide();
    }, 60000);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
