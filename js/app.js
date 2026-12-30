/* ============================================================================
   Royal Stay — Application Controller
   Clean, readable vanilla JavaScript with:
   - Real date-overlap double-booking prevention
   - Dynamic GST (12%) & total calculation
   - Customer auth & Admin Panel (Room CRUD, Bookings, Inquiries, CSV export)
   - Printable invoice receipts & responsive navigation
   ============================================================================ */

const GST_RATE = 0.12;
const SESSION_KEY = "royal_stay_session_v1";

let db = loadStore();
let currentUser = null;
let authMode = "login";
let dateFilter = { checkIn: "", checkOut: "", guests: 2 };

const $ = (id) => document.getElementById(id);

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = String(text ?? "");
  return div.innerHTML;
}

function inr(amount) {
  return "₹" + Number(amount || 0).toLocaleString("en-IN");
}

function toast(message, type = "ok") {
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = message;
  $("toasts").appendChild(el);
  setTimeout(() => el.remove(), 3800);
}

function calcNights(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(checkIn + "T00:00:00");
  const end = new Date(checkOut + "T00:00:00");
  const diff = Math.round((end - start) / 86400000);
  return diff > 0 ? diff : 0;
}

// Interval overlap check: two stays conflict if A.start < B.end AND A.end > B.start
function hasBookingConflict(roomId, checkIn, checkOut, ignoreBookingId = null) {
  return db.bookings.some((b) => {
    if (b.roomId !== Number(roomId)) return false;
    if (b.id === ignoreBookingId) return false;
    if (b.status === "Cancelled" || b.status === "Completed") return false;
    return b.checkIn < checkOut && b.checkOut > checkIn;
  });
}

function openModal(id) { $(id).classList.remove("hidden"); }
function closeModal(id) { $(id).classList.add("hidden"); }

// ── Simple Salted Hash Helper (Demo Auth) ─────────────────────────────────────
async function hashPassword(raw) {
  const data = new TextEncoder().encode("royal-stay-salt::" + raw);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function ensureSeededPasswords() {
  let changed = false;
  for (const u of db.users) {
    if (u.passwordHash === "seeded:admin") {
      u.passwordHash = await hashPassword("Admin123!");
      changed = true;
    } else if (u.passwordHash === "seeded:guest") {
      u.passwordHash = await hashPassword("Guest123!");
      changed = true;
    }
  }
  if (changed) saveStore(db);
}

// ── Navigation ────────────────────────────────────────────────────────────────
function showView(viewName) {
  if (viewName === "admin" && (!currentUser || currentUser.role !== "admin")) {
    toast("Please sign in as Admin to access the Admin Panel.", "err");
    openModal("modal-auth");
    return;
  }
  if (viewName === "bookings" && !currentUser) {
    toast("Please sign in to view your reservations.", "err");
    openModal("modal-auth");
    return;
  }

  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${viewName}`));
  document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.nav === viewName));
  $("nav-links").classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });

  if (viewName === "home") renderFeaturedRooms();
  if (viewName === "rooms") renderRoomsGrid();
  if (viewName === "bookings") renderMyBookings();
  if (viewName === "admin") renderAdminPanel();
}

function updateAuthUI() {
  const signedIn = Boolean(currentUser);
  $("btn-open-auth").classList.toggle("hidden", signedIn);
  $("user-pill").classList.toggle("hidden", !signedIn);
  $("nav-bookings").classList.toggle("hidden", !signedIn);
  $("nav-admin").classList.toggle("hidden", !(signedIn && currentUser.role === "admin"));
  if (signedIn) {
    $("user-name").textContent = currentUser.name + (currentUser.role === "admin" ? " (Admin)" : "");
  }
}

// ── Room Card Template ────────────────────────────────────────────────────────
function roomCardHtml(room) {
  const isAvailable = room.status === "Available";
  const conflict = dateFilter.checkIn && dateFilter.checkOut
    ? hasBookingConflict(room.id, dateFilter.checkIn, dateFilter.checkOut)
    : false;
  const bookable = isAvailable && !conflict;
  const badgeClass = !isAvailable ? "pill-bad" : conflict ? "pill-warn" : "pill-ok";
  const badgeText = !isAvailable ? "Maintenance" : conflict ? "Booked" : "Available";

  return `
    <article class="room-card">
      <div class="room-media">
        <img src="${escapeHtml(room.image)}" alt="${escapeHtml(room.name)}" loading="lazy">
        <span class="room-badge">${escapeHtml(room.category)}</span>
        <span class="room-status pill ${badgeClass}">${badgeText}</span>
      </div>
      <div class="room-body">
        <div class="room-title-row">
          <h3 class="serif">${escapeHtml(room.name)}</h3>
          <span class="room-price">${inr(room.price)}<small>/night</small></span>
        </div>
        <div class="room-meta">
          <span>#${escapeHtml(room.number)}</span>
          <span>${escapeHtml(room.bedType)}</span>
          <span>Up to ${room.maxGuests} guests</span>
          <span>${room.areaSqft} sq.ft</span>
        </div>
        <p class="muted small">${escapeHtml(room.description)}</p>
        <div class="chips">
          ${(room.amenities || []).slice(0, 4).map((a) => `<span class="chip">${escapeHtml(a)}</span>`).join("")}
        </div>
        <div class="room-foot">
          <button class="btn btn-gold btn-full btn-sm" data-book="${room.id}" ${bookable ? "" : "disabled"}>
            ${bookable ? "Book Now" : badgeText}
          </button>
        </div>
      </div>
    </article>`;
}

function wireBookButtons(container) {
  container.querySelectorAll("[data-book]").forEach((btn) => {
    btn.addEventListener("click", () => openBookingModal(Number(btn.dataset.book)));
  });
}

function renderFeaturedRooms() {
  const box = $("home-featured-rooms");
  box.innerHTML = db.rooms.slice(0, 3).map(roomCardHtml).join("");
  wireBookButtons(box);
}

function renderRoomsGrid() {
  const query = $("rf-search").value.trim().toLowerCase();
  const cat = $("rf-category").value;
  const maxPrice = Number($("rf-price").value);
  const minGuests = Number($("rf-guests").value);

  const filtered = db.rooms.filter((r) => {
    if (cat !== "All" && r.category !== cat) return false;
    if (r.price > maxPrice) return false;
    if (r.maxGuests < minGuests) return false;
    if (query) {
      const hay = `${r.name} ${r.category} ${r.bedType} ${(r.amenities || []).join(" ")}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  const banner = $("active-date-banner");
  if (dateFilter.checkIn && dateFilter.checkOut) {
    banner.classList.remove("hidden");
    const nights = calcNights(dateFilter.checkIn, dateFilter.checkOut);
    $("active-date-text").textContent = `Checking live availability for ${dateFilter.checkIn} → ${dateFilter.checkOut} (${nights} night${nights === 1 ? "" : "s"}, ${dateFilter.guests}+ guests)`;
  } else {
    banner.classList.add("hidden");
  }

  $("rooms-result-label").textContent = `Showing ${filtered.length} of ${db.rooms.length} rooms.`;
  const grid = $("rooms-grid");
  if (!filtered.length) {
    grid.innerHTML = `<div class="card center" style="grid-column:1/-1;"><p class="muted">No rooms match your filters. Try adjusting price or category.</p></div>`;
    return;
  }
  grid.innerHTML = filtered.map(roomCardHtml).join("");
  wireBookButtons(grid);
}

// ── Booking Flow ──────────────────────────────────────────────────────────────
function openBookingModal(roomId) {
  const room = db.rooms.find((r) => r.id === roomId);
  if (!room) return;

  $("bk-room-id").value = room.id;
  $("bk-room-title").textContent = room.name;
  $("bk-room-meta").textContent = `Room #${room.number} · ${room.category} · ${inr(room.price)}/night · Max ${room.maxGuests} guests`;

  $("bk-checkin").value = dateFilter.checkIn || offsetDate(1);
  $("bk-checkout").value = dateFilter.checkOut || offsetDate(3);
  $("bk-checkin").min = offsetDate(0);
  $("bk-checkout").min = offsetDate(1);

  const gSelect = $("bk-guests");
  gSelect.innerHTML = "";
  for (let i = 1; i <= room.maxGuests; i++) {
    const opt = document.createElement("option");
    opt.value = i;
    opt.textContent = `${i} Guest${i > 1 ? "s" : ""}`;
    if (i === Math.min(2, room.maxGuests)) opt.selected = true;
    gSelect.appendChild(opt);
  }

  if (currentUser) {
    $("bk-name").value = currentUser.name;
    $("bk-email").value = currentUser.email;
    $("bk-phone").value = currentUser.phone || "";
  }
  $("bk-request").value = "";
  $("bk-error").classList.add("hidden");
  updateBookingSummary();
  openModal("modal-booking");
}

function updateBookingSummary() {
  const room = db.rooms.find((r) => r.id === Number($("bk-room-id").value));
  const checkIn = $("bk-checkin").value;
  const checkOut = $("bk-checkout").value;
  const nights = calcNights(checkIn, checkOut);
  if (!room || nights <= 0) {
    $("bk-sum-rate").textContent = "Select valid dates";
    $("bk-sum-tax").textContent = "—";
    $("bk-sum-total").textContent = "—";
    return;
  }
  const subtotal = room.price * nights;
  const tax = Math.round(subtotal * GST_RATE);
  const total = subtotal + tax;
  $("bk-sum-rate").textContent = `${inr(room.price)} × ${nights} night${nights > 1 ? "s" : ""} = ${inr(subtotal)}`;
  $("bk-sum-tax").textContent = inr(tax);
  $("bk-sum-total").textContent = inr(total);
}

function handleBookingSubmit(e) {
  e.preventDefault();
  const roomId = Number($("bk-room-id").value);
  const room = db.rooms.find((r) => r.id === roomId);
  const checkIn = $("bk-checkin").value;
  const checkOut = $("bk-checkout").value;
  const nights = calcNights(checkIn, checkOut);
  const errEl = $("bk-error");
  errEl.classList.add("hidden");

  if (!room || room.status !== "Available") {
    errEl.textContent = "This room is currently unavailable for booking.";
    errEl.classList.remove("hidden");
    return;
  }
  if (nights <= 0) {
    errEl.textContent = "Check-out date must be after check-in date.";
    errEl.classList.remove("hidden");
    return;
  }
  if (hasBookingConflict(roomId, checkIn, checkOut)) {
    errEl.textContent = "Double-booking prevented: this room is already reserved for overlapping dates.";
    errEl.classList.remove("hidden");
    return;
  }

  const subtotal = room.price * nights;
  const tax = Math.round(subtotal * GST_RATE);
  const booking = {
    id: `RS-2026-${db.nextBookingSeq++}`,
    roomId: room.id,
    roomName: room.name,
    roomNumber: room.number,
    guestName: $("bk-name").value.trim(),
    guestEmail: $("bk-email").value.trim().toLowerCase(),
    guestPhone: $("bk-phone").value.trim(),
    checkIn,
    checkOut,
    guests: Number($("bk-guests").value),
    nights,
    subtotal,
    tax,
    total: subtotal + tax,
    paymentMethod: $("bk-payment").value,
    specialRequest: $("bk-request").value.trim(),
    status: "Confirmed",
    createdAt: new Date().toISOString(),
  };

  db.bookings.unshift(booking);
  saveStore(db);
  closeModal("modal-booking");
  renderFeaturedRooms();
  renderRoomsGrid();
  toast(`Reservation confirmed! Booking ID: ${booking.id}`, "ok");
  showInvoice(booking.id);
}

// ── Invoice Modal ─────────────────────────────────────────────────────────────
function showInvoice(bookingId) {
  const b = db.bookings.find((item) => item.id === bookingId);
  if (!b) return;
  $("invoice-print-area").innerHTML = `
    <div class="invoice-head">
      <div>
        <h3 class="serif">♛ Royal Stay Hotel</h3>
        <div style="font-size:0.8rem; color:#555;">Marine Drive, Mumbai 400001</div>
      </div>
      <div style="text-align:right;">
        <strong>${escapeHtml(b.id)}</strong>
        <div style="font-size:0.8rem; color:#555;">Status: ${escapeHtml(b.status)}</div>
      </div>
    </div>
    <div class="invoice-row"><span>Guest Name</span><strong>${escapeHtml(b.guestName)}</strong></div>
    <div class="invoice-row"><span>Email / Phone</span><span>${escapeHtml(b.guestEmail)} · ${escapeHtml(b.guestPhone)}</span></div>
    <div class="invoice-row"><span>Room</span><span>#${escapeHtml(b.roomNumber)} — ${escapeHtml(b.roomName)}</span></div>
    <div class="invoice-row"><span>Stay Dates</span><span>${escapeHtml(b.checkIn)} → ${escapeHtml(b.checkOut)} (${b.nights} night${b.nights > 1 ? "s" : ""})</span></div>
    <div class="invoice-row"><span>Guests</span><span>${b.guests}</span></div>
    <div class="invoice-row"><span>Payment Method</span><span>${escapeHtml(b.paymentMethod)}</span></div>
    <div class="invoice-row"><span>Room Subtotal</span><span>${inr(b.subtotal)}</span></div>
    <div class="invoice-row"><span>GST (12%)</span><span>${inr(b.tax)}</span></div>
    <div class="invoice-row invoice-total"><span>Total Amount</span><span>${inr(b.total)}</span></div>
    ${b.specialRequest ? `<p style="margin-top:12px; font-size:0.82rem; color:#555;"><strong>Request:</strong> ${escapeHtml(b.specialRequest)}</p>` : ""}
  `;
  openModal("modal-invoice");
}

// ── Guest Bookings ────────────────────────────────────────────────────────────
function statusPill(status) {
  const cls = status === "Confirmed" || status === "Resolved" || status === "Available" ? "pill-ok"
    : status === "Checked-In" || status === "Reviewed" ? "pill-info"
    : status === "Cancelled" || status === "Maintenance" ? "pill-bad"
    : "pill-warn";
  return `<span class="pill ${cls}">${escapeHtml(status)}</span>`;
}

function renderMyBookings() {
  const tbody = $("my-bookings-tbody");
  if (!currentUser) { tbody.innerHTML = ""; return; }
  const mine = currentUser.role === "admin"
    ? db.bookings
    : db.bookings.filter((b) => b.guestEmail.toLowerCase() === currentUser.email.toLowerCase());

  if (!mine.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="muted center" style="padding:24px;">No reservations yet. Browse rooms to make your first booking!</td></tr>`;
    return;
  }
  tbody.innerHTML = mine.map((b) => `
    <tr>
      <td class="mono tiny">${escapeHtml(b.id)}</td>
      <td>${escapeHtml(b.roomName)} <span class="muted tiny">#${escapeHtml(b.roomNumber)}</span></td>
      <td class="tiny">${escapeHtml(b.checkIn)} → ${escapeHtml(b.checkOut)}</td>
      <td><strong>${inr(b.total)}</strong></td>
      <td>${statusPill(b.status)}</td>
      <td>
        <div class="btn-row">
          <button class="btn btn-ghost btn-sm" data-invoice="${escapeHtml(b.id)}">Receipt</button>
          ${b.status === "Confirmed" ? `<button class="btn btn-danger btn-sm" data-cancel="${escapeHtml(b.id)}">Cancel</button>` : ""}
        </div>
      </td>
    </tr>`).join("");

  tbody.querySelectorAll("[data-invoice]").forEach((btn) => btn.addEventListener("click", () => showInvoice(btn.dataset.invoice)));
  tbody.querySelectorAll("[data-cancel]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = db.bookings.find((x) => x.id === btn.dataset.cancel);
      if (target) {
        target.status = "Cancelled";
        saveStore(db);
        renderMyBookings();
        toast(`Booking ${target.id} cancelled.`);
      }
    });
  });
}

// ── Admin Dashboard ───────────────────────────────────────────────────────────
function renderAdminPanel() {
  const activeBookings = db.bookings.filter((b) => b.status !== "Cancelled");
  const revenue = activeBookings.reduce((sum, b) => sum + Number(b.total || 0), 0);
  const newInq = db.inquiries.filter((i) => i.status === "New").length;
  const availRooms = db.rooms.filter((r) => r.status === "Available").length;

  $("admin-kpis").innerHTML = `
    <div class="stat-card"><strong>${availRooms}/${db.rooms.length}</strong><span>Rooms Ready</span></div>
    <div class="stat-card"><strong>${activeBookings.length}</strong><span>Active Reservations</span></div>
    <div class="stat-card"><strong>${inr(revenue)}</strong><span>Booking Revenue</span></div>
    <div class="stat-card"><strong>${newInq}</strong><span>New Inquiries</span></div>
  `;

  // Rooms Table
  $("admin-rooms-tbody").innerHTML = db.rooms.map((r) => `
    <tr>
      <td class="mono">${escapeHtml(r.number)}</td>
      <td><strong>${escapeHtml(r.name)}</strong></td>
      <td>${escapeHtml(r.category)}</td>
      <td>${inr(r.price)}</td>
      <td>${r.maxGuests}</td>
      <td>${statusPill(r.status)}</td>
      <td>
        <div class="btn-row">
          <button class="btn btn-ghost btn-sm" data-edit-room="${r.id}">Edit</button>
          <button class="btn btn-danger btn-sm" data-del-room="${r.id}">Delete</button>
        </div>
      </td>
    </tr>`).join("");

  $("admin-rooms-tbody").querySelectorAll("[data-edit-room]").forEach((btn) => btn.addEventListener("click", () => openRoomEditor(Number(btn.dataset.editRoom))));
  $("admin-rooms-tbody").querySelectorAll("[data-del-room]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = Number(btn.dataset.delRoom);
      db.rooms = db.rooms.filter((r) => r.id !== id);
      saveStore(db);
      renderAdminPanel();
      toast("Room removed from inventory.");
    });
  });

  // Bookings Table
  $("admin-bookings-tbody").innerHTML = db.bookings.map((b) => `
    <tr>
      <td class="mono tiny">${escapeHtml(b.id)}</td>
      <td><strong>${escapeHtml(b.guestName)}</strong><div class="muted tiny">${escapeHtml(b.guestEmail)}</div></td>
      <td>${escapeHtml(b.roomName)}</td>
      <td class="tiny">${escapeHtml(b.checkIn)} → ${escapeHtml(b.checkOut)}</td>
      <td>${inr(b.total)}</td>
      <td>${statusPill(b.status)}</td>
      <td>
        <div class="btn-row">
          <select class="btn-sm" style="width:auto;" data-status-booking="${escapeHtml(b.id)}">
            ${["Confirmed", "Checked-In", "Completed", "Cancelled"].map((s) => `<option ${s === b.status ? "selected" : ""}>${s}</option>`).join("")}
          </select>
          <button class="btn btn-ghost btn-sm" data-invoice="${escapeHtml(b.id)}">Receipt</button>
        </div>
      </td>
    </tr>`).join("");

  $("admin-bookings-tbody").querySelectorAll("[data-status-booking]").forEach((sel) => {
    sel.addEventListener("change", () => {
      const target = db.bookings.find((x) => x.id === sel.dataset.statusBooking);
      if (target) {
        target.status = sel.value;
        saveStore(db);
        renderAdminPanel();
        toast(`Updated ${target.id} to ${sel.value}`);
      }
    });
  });
  $("admin-bookings-tbody").querySelectorAll("[data-invoice]").forEach((btn) => btn.addEventListener("click", () => showInvoice(btn.dataset.invoice)));

  // Inquiries Table
  $("admin-inquiries-tbody").innerHTML = db.inquiries.map((inq) => `
    <tr>
      <td class="mono tiny">${escapeHtml(inq.id)}</td>
      <td><strong>${escapeHtml(inq.name)}</strong><div class="muted tiny">${escapeHtml(inq.email)}</div></td>
      <td>${escapeHtml(inq.subject)}</td>
      <td class="small muted">${escapeHtml(inq.message)}</td>
      <td>${statusPill(inq.status)}</td>
      <td>
        ${inq.status !== "Resolved" ? `<button class="btn btn-outline btn-sm" data-resolve-inq="${escapeHtml(inq.id)}">Mark Resolved</button>` : "—"}
      </td>
    </tr>`).join("") || `<tr><td colspan="6" class="muted center" style="padding:20px;">No inquiries yet.</td></tr>`;

  $("admin-inquiries-tbody").querySelectorAll("[data-resolve-inq]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const inq = db.inquiries.find((x) => x.id === btn.dataset.resolveInq);
      if (inq) {
        inq.status = "Resolved";
        saveStore(db);
        renderAdminPanel();
        toast(`Inquiry ${inq.id} marked resolved.`);
      }
    });
  });
}

function openRoomEditor(roomId = null) {
  const room = roomId ? db.rooms.find((r) => r.id === roomId) : null;
  $("re-title").textContent = room ? `Edit Room #${room.number}` : "Add New Room";
  $("re-id").value = room ? room.id : "";
  $("re-number").value = room ? room.number : "";
  $("re-name").value = room ? room.name : "";
  $("re-category").value = room ? room.category : "Deluxe";
  $("re-price").value = room ? room.price : 4999;
  $("re-guests").value = room ? room.maxGuests : 2;
  $("re-bed").value = room ? room.bedType : "1 King Bed";
  $("re-status").value = room ? room.status : "Available";
  $("re-floor").value = room ? room.floor : "Floor 2";
  $("re-area").value = room ? room.areaSqft : 420;
  $("re-image").value = room ? room.image : "assets/room-deluxe.jpg";
  $("re-amenities").value = room ? (room.amenities || []).join(", ") : "Free Wi-Fi, Breakfast, Smart TV";
  $("re-desc").value = room ? room.description : "";
  openModal("modal-room-editor");
}

function handleRoomSave(e) {
  e.preventDefault();
  const idVal = $("re-id").value;
  const payload = {
    number: $("re-number").value.trim(),
    name: $("re-name").value.trim(),
    category: $("re-category").value,
    price: Number($("re-price").value),
    maxGuests: Number($("re-guests").value),
    bedType: $("re-bed").value.trim(),
    status: $("re-status").value,
    floor: $("re-floor").value.trim(),
    areaSqft: Number($("re-area").value),
    image: $("re-image").value,
    amenities: $("re-amenities").value.split(",").map((s) => s.trim()).filter(Boolean),
    description: $("re-desc").value.trim(),
  };

  if (idVal) {
    const idx = db.rooms.findIndex((r) => r.id === Number(idVal));
    if (idx >= 0) db.rooms[idx] = { ...db.rooms[idx], ...payload };
    toast(`Updated room ${payload.name}`);
  } else {
    db.rooms.push({ id: db.nextRoomId++, ...payload });
    toast(`Added new room ${payload.name}`);
  }
  saveStore(db);
  closeModal("modal-room-editor");
  renderAdminPanel();
  renderFeaturedRooms();
}

function exportBookingsCsv() {
  const headers = ["BookingID", "Guest", "Email", "Phone", "Room", "CheckIn", "CheckOut", "Nights", "TotalINR", "Status"];
  const rows = db.bookings.map((b) =>
    [b.id, b.guestName, b.guestEmail, b.guestPhone, b.roomName, b.checkIn, b.checkOut, b.nights, b.total, b.status]
      .map((val) => `"${String(val ?? "").replace(/"/g, '""')}"`)
      .join(",")
  );
  const blob = new Blob([[headers.join(","), ...rows].join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "royal-stay-bookings.csv";
  a.click();
  URL.revokeObjectURL(url);
  toast("Bookings exported to CSV.");
}

// ── Auth Modal ────────────────────────────────────────────────────────────────
function setAuthMode(mode) {
  authMode = mode;
  const isReg = mode === "register";
  $("auth-tab-login").classList.toggle("active", !isReg);
  $("auth-tab-register").classList.toggle("active", isReg);
  $("auth-name-wrap").classList.toggle("hidden", !isReg);
  $("auth-submit-btn").textContent = isReg ? "Create Account" : "Sign In";
  $("auth-error").classList.add("hidden");
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  await ensureSeededPasswords();
  const email = $("auth-email").value.trim().toLowerCase();
  const password = $("auth-password").value;
  const errEl = $("auth-error");
  errEl.classList.add("hidden");

  const pwHash = await hashPassword(password);

  if (authMode === "register") {
    const name = $("auth-name").value.trim();
    if (!name) {
      errEl.textContent = "Please enter your full name.";
      errEl.classList.remove("hidden");
      return;
    }
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      errEl.textContent = "An account with this email already exists.";
      errEl.classList.remove("hidden");
      return;
    }
    const newUser = { id: "u-" + Date.now(), name, email, phone: "", role: "guest", passwordHash: pwHash };
    db.users.push(newUser);
    saveStore(db);
    currentUser = { id: newUser.id, name: newUser.name, email: newUser.email, phone: "", role: "guest" };
  } else {
    const found = db.users.find((u) => u.email.toLowerCase() === email && u.passwordHash === pwHash);
    if (!found) {
      errEl.textContent = "Invalid email or password.";
      errEl.classList.remove("hidden");
      return;
    }
    currentUser = { id: found.id, name: found.name, email: found.email, phone: found.phone || "", role: found.role };
  }

  localStorage.setItem(SESSION_KEY, JSON.stringify(currentUser));
  updateAuthUI();
  closeModal("modal-auth");
  toast(`Welcome, ${currentUser.name}!`);
  if (currentUser.role === "admin") showView("admin");
}

// ── Event Binding & Boot ──────────────────────────────────────────────────────
function init() {
  $("qs-checkin").value = offsetDate(1);
  $("qs-checkout").value = offsetDate(3);
  $("qs-checkin").min = offsetDate(0);
  $("qs-checkout").min = offsetDate(1);

  try {
    const savedSession = localStorage.getItem(SESSION_KEY);
    if (savedSession) currentUser = JSON.parse(savedSession);
  } catch {
    currentUser = null;
  }

  ensureSeededPasswords();
  updateAuthUI();
  renderFeaturedRooms();

  document.querySelectorAll("[data-nav]").forEach((el) => {
    el.addEventListener("click", () => showView(el.dataset.nav));
  });
  $("mobile-toggle").addEventListener("click", () => $("nav-links").classList.toggle("open"));

  document.querySelectorAll("[data-close]").forEach((el) => {
    el.addEventListener("click", () => closeModal(el.dataset.close));
  });

  $("quick-search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const ci = $("qs-checkin").value;
    const co = $("qs-checkout").value;
    if (calcNights(ci, co) <= 0) {
      toast("Check-out must be after check-in date.", "err");
      return;
    }
    dateFilter = { checkIn: ci, checkOut: co, guests: Number($("qs-guests").value) };
    $("rf-guests").value = String(dateFilter.guests);
    showView("rooms");
  });

  ["rf-search", "rf-category", "rf-price", "rf-guests"].forEach((id) => {
    $(id).addEventListener("input", renderRoomsGrid);
    $(id).addEventListener("change", renderRoomsGrid);
  });

  $("rf-reset").addEventListener("click", () => {
    $("rf-search").value = "";
    $("rf-category").value = "All";
    $("rf-price").value = "99999";
    $("rf-guests").value = "2";
    dateFilter = { checkIn: "", checkOut: "", guests: 2 };
    renderRoomsGrid();
  });

  $("clear-date-filter").addEventListener("click", () => {
    dateFilter = { checkIn: "", checkOut: "", guests: 2 };
    renderRoomsGrid();
  });

  $("bk-checkin").addEventListener("change", updateBookingSummary);
  $("bk-checkout").addEventListener("change", updateBookingSummary);
  $("booking-form").addEventListener("submit", handleBookingSubmit);

  $("btn-open-auth").addEventListener("click", () => { setAuthMode("login"); openModal("modal-auth"); });
  $("auth-tab-login").addEventListener("click", () => setAuthMode("login"));
  $("auth-tab-register").addEventListener("click", () => setAuthMode("register"));
  $("auth-form").addEventListener("submit", handleAuthSubmit);

  $("fill-guest").addEventListener("click", () => {
    setAuthMode("login");
    $("auth-email").value = "guest@royalstay.com";
    $("auth-password").value = "Guest123!";
  });
  $("fill-admin").addEventListener("click", () => {
    setAuthMode("login");
    $("auth-email").value = "admin@royalstay.com";
    $("auth-password").value = "Admin123!";
  });

  $("btn-logout").addEventListener("click", () => {
    currentUser = null;
    localStorage.removeItem(SESSION_KEY);
    updateAuthUI();
    showView("home");
    toast("Signed out safely.");
  });

  $("contact-form").addEventListener("submit", (e) => {
    e.preventDefault();
    db.inquiries.unshift({
      id: `INQ-${100 + db.inquiries.length + 1}`,
      name: $("cf-name").value.trim(),
      email: $("cf-email").value.trim(),
      subject: $("cf-subject").value.trim(),
      message: $("cf-message").value.trim(),
      status: "New",
      createdAt: new Date().toISOString(),
    });
    saveStore(db);
    e.target.reset();
    toast("Thank you! Your inquiry has been sent to our front desk.");
  });

  document.querySelectorAll("[data-admin-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-admin-tab]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      ["rooms", "bookings", "inquiries"].forEach((tab) => {
        $(`admin-tab-${tab}`).classList.toggle("hidden", tab !== btn.dataset.adminTab);
      });
    });
  });

  $("btn-add-room").addEventListener("click", () => openRoomEditor(null));
  $("room-editor-form").addEventListener("submit", handleRoomSave);
  $("btn-export-csv").addEventListener("click", exportBookingsCsv);
  $("btn-reset-demo").addEventListener("click", () => {
    db = createSeedData();
    saveStore(db);
    ensureSeededPasswords();
    renderAdminPanel();
    renderFeaturedRooms();
    toast("Demo data restored to defaults.");
  });

  $("btn-print-invoice").addEventListener("click", () => window.print());
}

init();
