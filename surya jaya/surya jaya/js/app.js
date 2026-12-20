/* =========================================================
   Pangkas Rambut Surya Jaya - Application Logic (Prototype)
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
    createInitialQueueState
  } = window.SURYA_JAYA_DATA;

  const STORAGE_KEYS = {
    QUEUE: "sj_queue_state_v2",
    MY_TICKET: "sj_my_ticket_v2",
    HOME_SERVICE: "sj_hs_history_v2"
  };

  const broadcast = typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel("surya_jaya_queue_v2")
    : null;

  const state = {
    activeBranchId: BRANCHES[0].id,
    activeCategory: "all",
    activeHsMode: "morning",
    queue: loadQueueState(),
    myTicketCode: localStorage.getItem(STORAGE_KEYS.MY_TICKET) || null,
    homeServices: loadHomeServices(),
    autoSim: true
  };

  let simTimer = null;

  /* ---------------- Utilities ---------------- */
  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatRupiah(amount) {
    return "Rp" + Number(amount || 0).toLocaleString("id-ID");
  }

  function formatTime(dateInput) {
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    return d.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    });
  }

  function formatShortTime(ts) {
    return new Date(ts).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    });
  }

  function getBranchById(id) {
    return BRANCHES.find((b) => b.id === id) || BRANCHES[0];
  }

  function getServiceById(id) {
    return SERVICES.find((s) => s.id === id) || SERVICES[0];
  }

  function getBarberName(branchId, barberId) {
    if (!barberId || barberId === "any") return "Kapster Bertugas";
    const branch = getBranchById(branchId);
    const barber = branch.barbers.find((b) => b.id === barberId);
    return barber ? barber.name : "Kapster Bertugas";
  }

  function isBranchOpen(branch, date = new Date()) {
    const hour = date.getHours();
    return hour >= branch.openHour && hour < branch.closeHour;
  }

  function padSeq(num) {
    return String(num).padStart(2, "0");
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

  /* ---------------- Persistence & Sync ---------------- */
  function loadQueueState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.QUEUE);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.branches && parsed.branches["cabang-1"] && parsed.branches["cabang-2"]) {
          return parsed;
        }
      }
    } catch (_) {
      // fallback to initial seed
    }
    const seed = createInitialQueueState();
    localStorage.setItem(STORAGE_KEYS.QUEUE, JSON.stringify(seed));
    return seed;
  }

  function saveQueueState(notifyBroadcast = true) {
    state.queue.lastUpdated = Date.now();
    localStorage.setItem(STORAGE_KEYS.QUEUE, JSON.stringify(state.queue));
    if (notifyBroadcast && broadcast) {
      broadcast.postMessage({ type: "QUEUE_UPDATED", payload: state.queue });
    }
  }

  function loadHomeServices() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.HOME_SERVICE);
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  }

  function saveHomeServices() {
    localStorage.setItem(STORAGE_KEYS.HOME_SERVICE, JSON.stringify(state.homeServices));
  }

  function syncMyTicketFromStorage() {
    state.myTicketCode = localStorage.getItem(STORAGE_KEYS.MY_TICKET) || null;
  }

  /* ---------------- Queue Calculations ---------------- */
  function getBranchTickets(branchId) {
    return state.queue.branches[branchId]?.tickets || [];
  }

  function getBranchStats(branchId) {
    const branch = getBranchById(branchId);
    const tickets = getBranchTickets(branchId);
    const serving = tickets.filter((t) => t.status === "serving");
    const waiting = tickets.filter((t) => t.status === "waiting");

    const waitingMinutesTotal = waiting.reduce((sum, t) => {
      return sum + getServiceById(t.serviceId).durationMin;
    }, 0);

    const estimatedWaitMin = waiting.length === 0 && serving.length < branch.chairs
      ? 0
      : Math.max(10, Math.round((waitingMinutesTotal + serving.length * 12) / Math.max(1, branch.chairs)));

    return {
      serving,
      waiting,
      nextWaiting: waiting[0] || null,
      estimatedWaitMin
    };
  }

  function estimateWaitForTicket(branchId, ticketCode) {
    const branch = getBranchById(branchId);
    const tickets = getBranchTickets(branchId);
    const target = tickets.find((t) => t.code === ticketCode);
    if (!target || target.status !== "waiting") return 0;

    const waitingAhead = [];
    for (const t of tickets) {
      if (t.status === "waiting") {
        if (t.code === ticketCode) break;
        waitingAhead.push(t);
      }
    }
    const aheadDuration = waitingAhead.reduce((sum, t) => sum + getServiceById(t.serviceId).durationMin, 0);
    const servingCount = tickets.filter((t) => t.status === "serving").length;
    if (waitingAhead.length === 0 && servingCount < branch.chairs) return 0;
    return Math.max(10, Math.round((aheadDuration + 12) / Math.max(1, branch.chairs)));
  }

  function findTicketAnywhere(code) {
    const normalized = code.trim().toUpperCase();
    for (const branch of BRANCHES) {
      const match = getBranchTickets(branch.id).find((t) => t.code.toUpperCase() === normalized);
      if (match) return match;
    }
    return null;
  }

  /* ---------------- Queue Operations ---------------- */
  function advanceQueue(branchId, silent = false) {
    const branch = getBranchById(branchId);
    const bState = state.queue.branches[branchId];
    if (!bState) return false;

    const servingList = bState.tickets.filter((t) => t.status === "serving");
    const waitingList = bState.tickets.filter((t) => t.status === "waiting");

    if (servingList.length === 0 && waitingList.length === 0) {
      if (!silent) showToast(`Belum ada antrean aktif di ${branch.name}.`);
      return false;
    }

    if (servingList.length > 0) {
      servingList[0].status = "done";
      servingList[0].finishedAt = Date.now();
    }

    let currentlyServing = bState.tickets.filter((t) => t.status === "serving").length;
    for (const ticket of bState.tickets) {
      if (currentlyServing >= branch.chairs) break;
      if (ticket.status === "waiting") {
        ticket.status = "serving";
        ticket.startedAt = Date.now();
        currentlyServing += 1;

        if (ticket.code === state.myTicketCode) {
          showToast(`Giliran Anda! Nomor ${ticket.code} dipanggil di ${branch.name}.`, "success");
        }
      }
    }

    const active = bState.tickets.filter((t) => t.status === "serving" || t.status === "waiting");
    const recentDone = bState.tickets.filter((t) => t.status === "done").slice(-4);
    bState.tickets = [...recentDone, ...active];

    saveQueueState();
    renderAll();

    if (!silent) {
      const nextNow = bState.tickets.find((t) => t.status === "serving");
      showToast(
        nextNow
          ? `Antrean diperbarui: ${nextNow.code} sedang dilayani di ${branch.name}.`
          : `Semua antrean di ${branch.name} selesai dilayani.`,
        "success"
      );
    }
    return true;
  }

  function simulateBackgroundActivity() {
    if (!state.autoSim) return;
    const randomBranch = BRANCHES[Math.floor(Math.random() * BRANCHES.length)];
    const stats = getBranchStats(randomBranch.id);

    if (stats.waiting.length < 2) {
      const sampleNames = ["Kang Ridwan", "Pak Slamet", "Asep", "Mas Yogi", "Bagus", "Dadan"];
      const sampleName = sampleNames[Math.floor(Math.random() * sampleNames.length)];
      const sampleSvc = SERVICES[Math.floor(Math.random() * SERVICES.length)];
      const bState = state.queue.branches[randomBranch.id];
      const code = `${randomBranch.codePrefix}-${padSeq(bState.nextSeq++)}`;
      bState.tickets.push({
        code,
        branchId: randomBranch.id,
        customerName: `${sampleName} (Walk-in)`,
        customerPhone: "0857xxxx0000",
        serviceId: sampleSvc.id,
        barberId: randomBranch.barbers[0].id,
        arrivalWindow: "Datang langsung",
        notes: "Datang langsung",
        status: stats.serving.length < randomBranch.chairs ? "serving" : "waiting",
        createdAt: Date.now(),
        startedAt: stats.serving.length < randomBranch.chairs ? Date.now() : null
      });
      saveQueueState();
      renderAll();
    } else {
      advanceQueue(randomBranch.id, true);
    }
  }

  function startSimulationTicker() {
    if (simTimer) clearInterval(simTimer);
    simTimer = setInterval(simulateBackgroundActivity, 20000);
  }

  /* ---------------- WhatsApp Templates (3 Distinct Flows) ---------------- */

  // Template #1: Queue Check / In-Shop Visit Inquiry (Flexible, no strict time-slot lock)
  function buildQueueInquiryWaUrl({ branchId, ticket = null, serviceId = null, arrivalWindow = null, customerName = "", notes = "" }) {
    const branch = getBranchById(branchId);
    const svc = serviceId ? getServiceById(serviceId) : (ticket ? getServiceById(ticket.serviceId) : null);
    const lines = [
      "[CEK ANTREAN]",
      `Halo ${branch.name},`,
      "Saya ingin menanyakan kondisi antrean / posisi giliran saat ini (fleksibel):"
    ];

    lines.push(`• Cabang: ${branch.name}`);
    if (ticket) {
      lines.push(`• Kode Catatan Prototype: ${ticket.code}`);
      lines.push(`• Nama: ${ticket.customerName}`);
      lines.push(`• No. WA: ${ticket.customerPhone}`);
    } else if (customerName) {
      lines.push(`• Nama: ${customerName}`);
    }

    if (svc) {
      lines.push(`• Rencana Layanan: ${svc.name} (${formatRupiah(svc.price)})`);
    }
    if (arrivalWindow) {
      lines.push(`• Perkiraan Kedatangan: ${arrivalWindow}`);
    }
    if (notes) {
      lines.push(`• Catatan: ${notes}`);
    }

    lines.push("Apakah saat ini sedang ramai atau masih ada ruang untuk merapat? Terima kasih.");
    return `https://wa.me/${branch.waNumber || WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  // Template #2: Individual Morning Home Service Request (35k+ + distance fee to be agreed)
  function buildMorningHomeServiceWaUrl(order) {
    const branch = getBranchById(order.branchId);
    const lines = [
      "[HOME SERVICE PAGI]",
      `Halo ${branch.name},`,
      "Saya ingin mengajukan layanan Home Service Perorangan (Khusus Pagi Hari):",
      `• Kode Catatan: ${order.code}`,
      `• Nama: ${order.name}`,
      `• No. WA: ${order.phone}`,
      `• Cabang Terdekat: ${branch.name}`,
      `• Tanggal & Jam Pagi: ${order.date} pukul ${order.time} WIB`,
      `• Perkiraan Jarak: ${order.distanceNote || "Mohon dicek dari alamat"}`,
      `• Alamat Lengkap: ${order.address}`,
      `• Ketentuan Tarif: Potong rambut mulai ${formatRupiah(HOME_SERVICE_MORNING_RULES.basePrice)} + ongkos jarak sesuai kesepakatan.`,
      "Mohon konfirmasi ketersediaan jadwal pagi dan kesepakatan ongkos jaraknya. Terima kasih."
    ];
    return `https://wa.me/${branch.waNumber || WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  // Template #3: Group / Bulk ("Borongan") Home Service Inquiry (Flexible schedule & custom discussion)
  function buildBoronganHomeServiceWaUrl(order) {
    const lines = [
      "[HOME SERVICE BORONGAN]",
      "Halo Pangkas Rambut Surya Jaya,",
      "Saya ingin berdiskusi untuk layanan Home Service Borongan / Grup:",
      `• Kode Catatan: ${order.code}`,
      `• Penanggung Jawab / Instansi: ${order.name}`,
      `• No. WA: ${order.phone}`,
      `• Jenis Kebutuhan: ${order.groupType}`,
      `• Perkiraan Jumlah Orang: ${order.people} orang`,
      `• Rencana Tanggal & Waktu (Fleksibel): ${order.date} (${order.flexibleTime})`,
      `• Alamat / Lokasi: ${order.address}`,
      "Mohon informasi ketersediaan waktu fleksibel dan diskusi harga borongannya. Terima kasih."
    ];
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  /* ---------------- Rendering ---------------- */
  function renderClock() {
    const el = document.getElementById("liveClock");
    if (el) el.textContent = formatTime(new Date()) + " WIB";
  }

  function renderBrandStory() {
    const summaryEl = document.getElementById("brandStorySummary");
    const teamNoteEl = document.getElementById("teamCoverageNote");
    const gridEl = document.getElementById("storyMilestones");

    if (summaryEl) summaryEl.textContent = BRAND_STORY.summary;
    if (teamNoteEl) teamNoteEl.textContent = BRAND_STORY.teamNote;
    if (gridEl) {
      gridEl.innerHTML = BRAND_STORY.milestones.map((m) => `
        <article class="story-card">
          <span class="story-year">${escapeHtml(m.year)}</span>
          <h3>${escapeHtml(m.title)}</h3>
          <p>${escapeHtml(m.detail)}</p>
        </article>
      `).join("");
    }
  }

  function renderHeroSummary() {
    const container = document.getElementById("heroBranchSummary");
    if (!container) return;

    container.innerHTML = BRANCHES.map((branch) => {
      const stats = getBranchStats(branch.id);
      const open = isBranchOpen(branch);
      const currentCode = stats.serving[0]?.code || "-";

      return `
        <div class="branch-mini-item">
          <div>
            <div class="branch-mini-name">${escapeHtml(branch.name)}</div>
            <div class="branch-mini-meta">
              <span class="status-pill ${open ? "status-open" : "status-closed"}">
                ${open ? "Buka" : "Tutup"}
              </span>
              &bull; ${stats.waiting.length} tunggu &bull; ~${stats.estimatedWaitMin} mnt
            </div>
          </div>
          <div class="branch-mini-ticket">
            <span class="ticket-code">${escapeHtml(currentCode)}</span>
            <span>Dilayani</span>
          </div>
        </div>
      `;
    }).join("");
  }

  function renderBranches() {
    const grid = document.getElementById("branchesGrid");
    if (!grid) return;

    grid.innerHTML = BRANCHES.map((branch) => {
      const stats = getBranchStats(branch.id);
      const open = isBranchOpen(branch);
      const currentCode = stats.serving[0]?.code || "-";
      const waCheckUrl = buildQueueInquiryWaUrl({ branchId: branch.id });

      return `
        <article class="branch-card">
          <div class="branch-card-top">
            <div>
              <span class="branch-tag">${escapeHtml(branch.tag)}</span>
              <h3>${escapeHtml(branch.name)}</h3>
            </div>
            <span class="status-pill ${open ? "status-open" : "status-closed"}">
              ${open ? "Buka Sekarang" : "Jam Tutup"}
            </span>
          </div>
          <div class="branch-card-body">
            <ul class="branch-info-list">
              <li>
                <strong>Alamat:</strong> ${escapeHtml(branch.address)}
                ${branch.isPlaceholderAddress ? `<span class="placeholder-pill">Prototype</span>` : ""}
              </li>
              <li><strong>Jam Buka:</strong> ${escapeHtml(branch.hoursLabel)}</li>
              <li><strong>Formasi Kapster:</strong> ${escapeHtml(branch.capsterSetup)}</li>
              <li>
                <strong>WhatsApp / Telp:</strong>
                <a href="https://wa.me/${escapeHtml(branch.waNumber || WHATSAPP_NUMBER)}" target="_blank" rel="noopener noreferrer">${escapeHtml(branch.phone)}</a>
              </li>
            </ul>

            <div class="branch-facilities">
              ${branch.facilities.map((f) => `<span class="facility-chip">${escapeHtml(f)}</span>`).join("")}
            </div>

            <div class="branch-busy-box">
              ${escapeHtml(branch.busyNote)}
            </div>

            <div class="branch-live-strip">
              <div>
                <span>Dilayani</span>
                <strong>${escapeHtml(currentCode)}</strong>
              </div>
              <div>
                <span>Menunggu</span>
                <strong>${stats.waiting.length} org</strong>
              </div>
              <div>
                <span>Est. Tunggu</span>
                <strong>~${stats.estimatedWaitMin} mnt</strong>
              </div>
            </div>

            <div class="branch-card-actions">
              <button type="button" class="btn btn-crimson btn-sm" data-select-branch="${escapeHtml(branch.id)}">
                Lihat Antrean Cabang
              </button>
              <a href="${escapeHtml(waCheckUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-navy btn-sm">
                Tanya Antrean via WA
              </a>
              <a href="${escapeHtml(branch.mapsUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline-dark btn-sm">
                Minta Shareloc WA
              </a>
            </div>
          </div>
        </article>
      `;
    }).join("");

    const footerBranches = document.getElementById("footerBranches");
    if (footerBranches) {
      footerBranches.innerHTML = BRANCHES.map((b) => `
        <li>
          <strong>${escapeHtml(b.name)}</strong><br />
          <span>${escapeHtml(b.hoursLabel)}</span><br />
          <a href="https://wa.me/${escapeHtml(b.waNumber || WHATSAPP_NUMBER)}" target="_blank" rel="noopener noreferrer">WA: ${escapeHtml(b.phone)}</a>
        </li>
      `).join("");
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

  function renderQueueBoard() {
    const tabsEl = document.getElementById("queueBranchTabs");
    if (tabsEl) {
      tabsEl.innerHTML = BRANCHES.map((branch) => {
        const waitingLen = getBranchStats(branch.id).waiting.length;
        const isActive = branch.id === state.activeBranchId;
        return `
          <button type="button" class="queue-tab-btn ${isActive ? "active" : ""}" data-queue-tab="${escapeHtml(branch.id)}" role="tab" aria-selected="${isActive}">
            <span>${escapeHtml(branch.name)}</span>
            <span class="queue-tab-count">${waitingLen} tunggu</span>
          </button>
        `;
      }).join("");
    }

    const branch = getBranchById(state.activeBranchId);
    const stats = getBranchStats(branch.id);
    const open = isBranchOpen(branch);

    const branchNameEl = document.getElementById("boardBranchName");
    if (branchNameEl) branchNameEl.textContent = branch.name;

    const statusEl = document.getElementById("boardBranchStatus");
    if (statusEl) {
      statusEl.textContent = open ? "Buka" : "Mode Prototype";
      statusEl.className = `status-pill ${open ? "status-open" : "status-busy"}`;
    }

    const chairsEl = document.getElementById("boardChairsMeta");
    if (chairsEl) chairsEl.textContent = branch.capsterSetup;

    const busyNoteEl = document.getElementById("boardBusyNote");
    if (busyNoteEl) busyNoteEl.textContent = branch.busyNote;

    const servingNumberEl = document.getElementById("servingNumber");
    const servingDetailEl = document.getElementById("servingDetail");
    if (servingNumberEl && servingDetailEl) {
      if (stats.serving.length > 0) {
        servingNumberEl.textContent = stats.serving.map((t) => t.code).join(" • ");
        servingDetailEl.textContent = stats.serving
          .map((t) => `${t.customerName} (${getBarberName(branch.id, t.barberId)})`)
          .join(" | ");
      } else {
        servingNumberEl.textContent = "-";
        servingDetailEl.textContent = "Kursi kosong — siap melayani Anda";
      }
    }

    const waitingCountEl = document.getElementById("waitingCount");
    const estWaitEl = document.getElementById("estimatedWait");
    const nextTicketEl = document.getElementById("nextTicketNumber");
    if (waitingCountEl) waitingCountEl.textContent = String(stats.waiting.length);
    if (estWaitEl) estWaitEl.textContent = `${stats.estimatedWaitMin} mnt`;
    if (nextTicketEl) nextTicketEl.textContent = stats.nextWaiting ? stats.nextWaiting.code : "-";

    const barberStrip = document.getElementById("barberStatusStrip");
    if (barberStrip) {
      barberStrip.innerHTML = branch.barbers.map((barber) => {
        const isBusy = stats.serving.length > 0;
        return `
          <div class="barber-chip">
            <div class="barber-chip-head">
              <span>${escapeHtml(barber.name)}</span>
              <span class="status-pill ${isBusy ? "status-busy" : "status-open"}">
                ${isBusy ? "Bertugas" : "Siap"}
              </span>
            </div>
            <div class="barber-chip-sub">${escapeHtml(barber.specialty)}</div>
          </div>
        `;
      }).join("");
    }

    const listEl = document.getElementById("queueList");
    if (listEl) {
      const tickets = getBranchTickets(branch.id).filter(
        (t) => t.status === "serving" || t.status === "waiting"
      );

      if (tickets.length === 0) {
        listEl.innerHTML = `<p class="empty-muted">Belum ada antrean saat ini. Silakan tanya atau datang langsung.</p>`;
      } else {
        listEl.innerHTML = tickets.map((ticket) => {
          const svc = getServiceById(ticket.serviceId);
          const isServing = ticket.status === "serving";
          const isMine = ticket.code === state.myTicketCode;
          const waitMin = isServing ? 0 : estimateWaitForTicket(branch.id, ticket.code);

          return `
            <div class="queue-item ${isServing ? "is-serving" : ""} ${isMine ? "is-mine" : ""}">
              <div class="queue-item-left">
                <span class="queue-code-pill">${escapeHtml(ticket.code)}</span>
                <div>
                  <div class="queue-item-title">
                    ${escapeHtml(ticket.customerName)} ${isMine ? "(Anda)" : ""}
                  </div>
                  <div class="queue-item-sub">
                    ${escapeHtml(svc.name)} &bull; ${escapeHtml(ticket.arrivalWindow || "Fleksibel")}
                  </div>
                </div>
              </div>
              <div class="queue-item-right">
                <span class="status-pill ${isServing ? "status-open" : "status-busy"}">
                  ${isServing ? "Sedang Dilayani" : `Est. ~${waitMin} mnt`}
                </span>
              </div>
            </div>
          `;
        }).join("");
      }
    }

    const syncEl = document.getElementById("lastSyncText");
    if (syncEl) {
      syncEl.textContent = `Update ${formatShortTime(state.queue.lastUpdated)}`;
    }

    const banner = document.getElementById("myTicketBanner");
    if (banner) {
      const myTicket = state.myTicketCode ? findTicketAnywhere(state.myTicketCode) : null;
      if (myTicket && (myTicket.status === "waiting" || myTicket.status === "serving")) {
        const myBranch = getBranchById(myTicket.branchId);
        const mySvc = getServiceById(myTicket.serviceId);
        const waitMin = estimateWaitForTicket(myTicket.branchId, myTicket.code);
        document.getElementById("myTicketCode").textContent = myTicket.code;
        document.getElementById("myTicketSummary").textContent =
          myTicket.status === "serving"
            ? `${myBranch.name} • Giliran Anda sekarang!`
            : `${myBranch.name} • ${mySvc.name} • Est. ~${waitMin} mnt`;
        banner.classList.remove("hidden");
      } else {
        banner.classList.add("hidden");
      }
    }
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
    const svc = getServiceById(serviceId);
    const stats = getBranchStats(branchId);

    const priceEl = document.getElementById("bookingEstPrice");
    const waitEl = document.getElementById("bookingEstWait");
    if (priceEl) priceEl.textContent = formatRupiah(svc.price);
    if (waitEl) waitEl.textContent = stats.estimatedWaitMin === 0 ? "Langsung bisa dilayani" : `~${stats.estimatedWaitMin} mnt`;
  }

  function renderHomeServiceHistory() {
    const listEl = document.getElementById("hsHistoryList");
    const badgeEl = document.getElementById("hsCountBadge");
    if (badgeEl) badgeEl.textContent = `${state.homeServices.length} catatan`;
    if (!listEl) return;

    if (state.homeServices.length === 0) {
      listEl.innerHTML = `<p class="empty-muted">Belum ada permintaan home service yang dikirim.</p>`;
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

  /* ---------------- Modals ---------------- */
  function openModal(htmlContent) {
    const backdrop = document.getElementById("ticketModal");
    const body = document.getElementById("modalBody");
    if (!backdrop || !body) return;
    body.innerHTML = htmlContent;
    backdrop.classList.remove("hidden");
  }

  function closeModal() {
    const backdrop = document.getElementById("ticketModal");
    if (backdrop) backdrop.classList.add("hidden");
  }

  function showTicketModal(ticket) {
    const branch = getBranchById(ticket.branchId);
    const svc = getServiceById(ticket.serviceId);
    const waitMin = estimateWaitForTicket(ticket.branchId, ticket.code);
    const waUrl = buildQueueInquiryWaUrl({
      branchId: ticket.branchId,
      ticket,
      serviceId: ticket.serviceId,
      arrivalWindow: ticket.arrivalWindow,
      notes: ticket.notes
    });

    openModal(`
      <div class="ticket-receipt-head">
        <span class="eyebrow">Catatan Antrean Prototype</span>
        <div class="ticket-receipt-code" id="modalTitle">${escapeHtml(ticket.code)}</div>
        <span class="status-pill ${ticket.status === "serving" ? "status-open" : "status-busy"}">
          ${ticket.status === "serving" ? "Sedang Dilayani" : "Menunggu Konfirmasi WA"}
        </span>
      </div>
      <div class="ticket-receipt-details">
        <div class="receipt-row"><span>Cabang</span><strong>${escapeHtml(branch.name)}</strong></div>
        <div class="receipt-row"><span>Nama</span><strong>${escapeHtml(ticket.customerName)}</strong></div>
        <div class="receipt-row"><span>Layanan</span><strong>${escapeHtml(svc.name)}</strong></div>
        <div class="receipt-row"><span>Rencana Datang</span><strong>${escapeHtml(ticket.arrivalWindow || "Fleksibel")}</strong></div>
        <div class="receipt-row"><span>Tarif Layanan</span><strong class="font-mono">${formatRupiah(svc.price)}</strong></div>
        <div class="receipt-row"><span>Est. Antrean</span><strong class="font-mono">${waitMin === 0 ? "Sekarang" : `~${waitMin} menit`}</strong></div>
        ${ticket.notes ? `<div class="receipt-row"><span>Catatan</span><strong>${escapeHtml(ticket.notes)}</strong></div>` : ""}
      </div>
      <div class="modal-actions">
        <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-crimson btn-sm">
          Tanya Posisi Antrean via WA
        </a>
        <button type="button" class="btn btn-outline-dark btn-sm" onclick="window.print()">Cetak</button>
      </div>
    `);
  }

  function showMorningHomeServiceModal(order) {
    const branch = getBranchById(order.branchId);
    const waUrl = buildMorningHomeServiceWaUrl(order);

    openModal(`
      <div class="ticket-receipt-head">
        <span class="eyebrow">Home Service Perorangan (Pagi)</span>
        <div class="ticket-receipt-code" id="modalTitle">${escapeHtml(order.code)}</div>
        <span class="status-pill status-open">Menunggu Kesepakatan Ongkos di WA</span>
      </div>
      <div class="ticket-receipt-details">
        <div class="receipt-row"><span>Pemesan</span><strong>${escapeHtml(order.name)}</strong></div>
        <div class="receipt-row"><span>Cabang Terdekat</span><strong>${escapeHtml(branch.name)}</strong></div>
        <div class="receipt-row"><span>Jadwal Pagi</span><strong>${escapeHtml(order.date)} • ${escapeHtml(order.time)} WIB</strong></div>
        <div class="receipt-row"><span>Perkiraan Jarak</span><strong>${escapeHtml(order.distanceNote || "-")}</strong></div>
        <div class="receipt-row"><span>Alamat</span><strong>${escapeHtml(order.address)}</strong></div>
        <div class="receipt-row"><span>Ketentuan Tarif</span><strong class="font-mono">Mulai Rp35.000 + ongkos jarak</strong></div>
      </div>
      <div class="modal-actions">
        <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-crimson btn-sm">
          Buka WhatsApp (0857-1727-0276)
        </a>
        <a href="tel:+${escapeHtml(WHATSAPP_NUMBER)}" class="btn btn-outline-dark btn-sm">
          Telepon ${escapeHtml(DISPLAY_PHONE)}
        </a>
      </div>
    `);
  }

  function showBoronganHomeServiceModal(order) {
    const waUrl = buildBoronganHomeServiceWaUrl(order);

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
        <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-navy btn-sm">
          Diskusikan di WhatsApp (0857-1727-0276)
        </a>
        <a href="tel:+${escapeHtml(WHATSAPP_NUMBER)}" class="btn btn-outline-dark btn-sm">
          Telepon ${escapeHtml(DISPLAY_PHONE)}
        </a>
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

    // Delegated clicks
    document.addEventListener("click", (e) => {
      const branchBtn = e.target.closest("[data-select-branch]");
      if (branchBtn) {
        const bId = branchBtn.dataset.selectBranch;
        state.activeBranchId = bId;
        const bookingBranch = document.getElementById("bookingBranch");
        if (bookingBranch) bookingBranch.value = bId;
        updateBookingEstimate();
        renderQueueBoard();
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
        renderQueueBoard();
      }
    });

    document.getElementById("bookingBranch")?.addEventListener("change", (e) => {
      state.activeBranchId = e.target.value;
      updateBookingEstimate();
      renderQueueBoard();
    });

    document.getElementById("bookingService")?.addEventListener("change", updateBookingEstimate);

    // Quick direct queue WA check button
    document.getElementById("btnQuickQueueWa")?.addEventListener("click", () => {
      const branchId = document.getElementById("bookingBranch")?.value || state.activeBranchId;
      const serviceId = document.getElementById("bookingService")?.value || null;
      const arrivalWindow = document.getElementById("bookingArrival")?.value || "Fleksibel — tanya slot kosong dulu";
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
    });

    // Queue booking submit (WA Template #1)
    document.getElementById("queueBookingForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const branchId = document.getElementById("bookingBranch").value;
      const serviceId = document.getElementById("bookingService").value;
      const arrivalWindow = document.getElementById("bookingArrival").value;
      const customerName = document.getElementById("bookingName").value.trim();
      const customerPhone = document.getElementById("bookingPhone").value.trim();
      const notes = document.getElementById("bookingNotes").value.trim();

      if (customerName.length < 2) {
        showToast("Masukkan nama Anda (minimal 2 karakter).", "error");
        return;
      }
      if (!/^[0-9+\-\s]{8,20}$/.test(customerPhone)) {
        showToast("Masukkan nomor WhatsApp yang valid.", "error");
        return;
      }

      const branch = getBranchById(branchId);
      const bState = state.queue.branches[branchId];
      const code = `${branch.codePrefix}-${padSeq(bState.nextSeq++)}`;
      const stats = getBranchStats(branchId);
      const canServeImmediately = stats.serving.length < branch.chairs && stats.waiting.length === 0;

      const newTicket = {
        code,
        branchId,
        customerName,
        customerPhone,
        serviceId,
        barberId: branch.barbers[0].id,
        arrivalWindow,
        notes,
        status: canServeImmediately ? "serving" : "waiting",
        createdAt: Date.now(),
        startedAt: canServeImmediately ? Date.now() : null
      };

      bState.tickets.push(newTicket);
      state.myTicketCode = code;
      state.activeBranchId = branchId;
      localStorage.setItem(STORAGE_KEYS.MY_TICKET, code);
      saveQueueState();

      e.target.reset();
      document.getElementById("bookingBranch").value = branchId;
      updateBookingEstimate();
      renderAll();

      showToast(`Catatan antrean ${code} dibuat! Membuka WhatsApp...`, "success");
      showTicketModal(newTicket);
      window.open(
        buildQueueInquiryWaUrl({
          branchId,
          ticket: newTicket,
          serviceId,
          arrivalWindow,
          notes
        }),
        "_blank",
        "noopener,noreferrer"
      );
    });

    document.getElementById("btnNextQueue")?.addEventListener("click", () => {
      advanceQueue(state.activeBranchId, false);
    });

    document.getElementById("btnResetDemo")?.addEventListener("click", () => {
      state.queue = createInitialQueueState();
      state.myTicketCode = null;
      localStorage.removeItem(STORAGE_KEYS.MY_TICKET);
      saveQueueState();
      renderAll();
      showToast("Data antrean prototype direset.", "info");
    });

    document.getElementById("autoSimToggle")?.addEventListener("change", (e) => {
      state.autoSim = e.target.checked;
      showToast(
        state.autoSim ? "Simulasi antrean prototype aktif." : "Simulasi otomatis dijeda.",
        "info"
      );
    });

    document.getElementById("btnViewMyTicket")?.addEventListener("click", () => {
      if (!state.myTicketCode) return;
      const ticket = findTicketAnywhere(state.myTicketCode);
      if (ticket) showTicketModal(ticket);
    });

    document.getElementById("btnCancelMyTicket")?.addEventListener("click", () => {
      if (!state.myTicketCode) return;
      const ticket = findTicketAnywhere(state.myTicketCode);
      if (ticket) {
        const bState = state.queue.branches[ticket.branchId];
        bState.tickets = bState.tickets.filter((t) => t.code !== ticket.code);
      }
      state.myTicketCode = null;
      localStorage.removeItem(STORAGE_KEYS.MY_TICKET);
      saveQueueState();
      renderAll();
      showToast("Catatan antrean dibatalkan.", "info");
    });

    document.getElementById("btnLookupTicket")?.addEventListener("click", () => {
      const input = document.getElementById("lookupCodeInput");
      const resultEl = document.getElementById("lookupResult");
      if (!input || !resultEl) return;

      const code = input.value.trim().toUpperCase();
      if (!code) {
        resultEl.classList.add("hidden");
        return;
      }

      const ticket = findTicketAnywhere(code);
      resultEl.classList.remove("hidden");
      if (!ticket) {
        resultEl.innerHTML = `Kode <strong>${escapeHtml(code)}</strong> tidak ditemukan dalam daftar antrean aktif.`;
        return;
      }

      const branch = getBranchById(ticket.branchId);
      const svc = getServiceById(ticket.serviceId);
      const waitMin = estimateWaitForTicket(ticket.branchId, ticket.code);
      const statusText =
        ticket.status === "serving"
          ? "Sedang Dilayani"
          : ticket.status === "done"
            ? "Sudah Selesai"
            : `Menunggu (est. ~${waitMin} mnt)`;

      resultEl.innerHTML = `
        <strong>${escapeHtml(ticket.code)}</strong> &bull; ${escapeHtml(ticket.customerName)}<br />
        ${escapeHtml(branch.name)} &bull; ${escapeHtml(svc.name)}<br />
        Status: <strong>${escapeHtml(statusText)}</strong>
      `;
    });

    // Mode A: Individual Morning Home Service submit (WA Template #2)
    document.getElementById("homeServiceMorningForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("hsMorningName").value.trim();
      const phone = document.getElementById("hsMorningPhone").value.trim();
      const date = document.getElementById("hsMorningDate").value;
      const time = document.getElementById("hsMorningTime").value;
      const branchId = document.getElementById("hsMorningBranch").value;
      const distanceNote = document.getElementById("hsMorningDistance").value.trim();
      const address = document.getElementById("hsMorningAddress").value.trim();

      if (name.length < 2) {
        showToast("Mohon isi nama pemesan.", "error");
        return;
      }
      if (!/^[0-9+\-\s]{8,20}$/.test(phone)) {
        showToast("Mohon isi nomor WhatsApp yang valid.", "error");
        return;
      }
      if (!date) {
        showToast("Pilih tanggal kunjungan pagi.", "error");
        return;
      }
      if (address.length < 8) {
        showToast("Mohon lengkapi alamat dan patokan rumah Anda.", "error");
        return;
      }

      const branch = getBranchById(branchId);
      const order = {
        code: `HSP-${String(Math.floor(100 + Math.random() * 900))}`,
        typeLabel: "Pagi (35k+)",
        name,
        phone,
        branchId,
        date,
        time,
        distanceNote,
        address,
        summary: `${branch.name} • Pukul ${time} WIB`,
        createdAt: Date.now()
      };

      state.homeServices.unshift(order);
      saveHomeServices();
      renderHomeServiceHistory();

      e.target.reset();
      setDefaultHomeServiceDates();
      document.getElementById("hsMorningBranch").value = branchId;

      showToast(`Pengajuan Home Service Pagi ${order.code} siap dikirim ke WhatsApp!`, "success");
      showMorningHomeServiceModal(order);
      window.open(buildMorningHomeServiceWaUrl(order), "_blank", "noopener,noreferrer");
    });

    // Mode B: Group / Borongan Home Service submit (WA Template #3)
    document.getElementById("homeServiceBoronganForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("hsGroupName").value.trim();
      const phone = document.getElementById("hsGroupPhone").value.trim();
      const groupType = document.getElementById("hsGroupType").value;
      const people = Math.max(2, Math.min(100, parseInt(document.getElementById("hsGroupPeople").value || "2", 10) || 2));
      const date = document.getElementById("hsGroupDate").value;
      const flexibleTime = document.getElementById("hsGroupTime").value.trim();
      const address = document.getElementById("hsGroupAddress").value.trim();

      if (name.length < 2) {
        showToast("Mohon isi nama penanggung jawab atau instansi.", "error");
        return;
      }
      if (!/^[0-9+\-\s]{8,20}$/.test(phone)) {
        showToast("Mohon isi nomor WhatsApp yang valid.", "error");
        return;
      }
      if (!date) {
        showToast("Pilih rencana tanggal acara/kunjungan.", "error");
        return;
      }
      if (flexibleTime.length < 2) {
        showToast("Tuliskan perkiraan waktu yang diharapkan.", "error");
        return;
      }
      if (address.length < 8) {
        showToast("Mohon lengkapi alamat lokasi dan catatan kebutuhan.", "error");
        return;
      }

      const order = {
        code: `HSB-${String(Math.floor(100 + Math.random() * 900))}`,
        typeLabel: `Borongan (${people} org)`,
        name,
        phone,
        groupType,
        people,
        date,
        flexibleTime,
        address,
        summary: `${groupType} • ${flexibleTime}`,
        createdAt: Date.now()
      };

      state.homeServices.unshift(order);
      saveHomeServices();
      renderHomeServiceHistory();

      e.target.reset();
      setDefaultHomeServiceDates();

      showToast(`Diskusi Borongan ${order.code} siap dikirim ke WhatsApp!`, "success");
      showBoronganHomeServiceModal(order);
      window.open(buildBoronganHomeServiceWaUrl(order), "_blank", "noopener,noreferrer");
    });

    // Modal close handlers
    document.getElementById("modalCloseBtn")?.addEventListener("click", closeModal);
    document.getElementById("ticketModal")?.addEventListener("click", (e) => {
      if (e.target.id === "ticketModal") closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeModal();
    });

    // Cross-tab sync
    if (broadcast) {
      broadcast.addEventListener("message", (event) => {
        if (event.data?.type === "QUEUE_UPDATED" && event.data.payload) {
          state.queue = event.data.payload;
          syncMyTicketFromStorage();
          renderAll();
        }
      });
    }

    window.addEventListener("storage", (e) => {
      if (e.key === STORAGE_KEYS.QUEUE && e.newValue) {
        try {
          state.queue = JSON.parse(e.newValue);
          syncMyTicketFromStorage();
          renderAll();
        } catch (_) {
          // ignore parse errors
        }
      }
    });
  }

  function setDefaultHomeServiceDates() {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, "0");
    const dd = String(today.getDate()).padStart(2, "0");
    const formatted = `${yyyy}-${mm}-${dd}`;

    ["hsMorningDate", "hsGroupDate"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.min = formatted;
      if (!el.value) el.value = formatted;
    });
  }

  function renderAll() {
    renderBrandStory();
    renderHeroSummary();
    renderBranches();
    renderPricing();
    renderQueueBoard();
    renderHomeServiceHistory();
  }

  function init() {
    const yearEl = document.getElementById("footerYear");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    populateFormSelects();
    setDefaultHomeServiceDates();
    switchHomeServiceMode("morning");
    bindEvents();
    renderAll();
    renderClock();
    setInterval(renderClock, 1000);
    startSimulationTicker();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
