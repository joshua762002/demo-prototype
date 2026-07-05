/* ============================================================
   CommutAI — Passenger App
   All data below is 100% simulated in-memory (no backend/API).
   ============================================================ */

   
/* ---------- Fake data store ---------- */
const DB = {
  passenger: { name: "Juan Dela Cruz", initials: "JD", type: "Regular" },
  tickets: [
    { id: "TRIP-001", code: "CMT-29X7K4", status: "Boarding", discount: "Student", expiry: "Today" },
    { id: "TRIP-002", code: "CMT-82Q1Z7", status: "Completed", discount: "None", expiry: "Yesterday" },
  ],
  terminals: [
    { name: "Manolo Fortich Central Terminal", brgy: "Poblacion", dist: "0.4 km", status: "ok", buses: 6 },
    { name: "Agora Terminal", brgy: "Cagayan de Oro", dist: "27.9 km", status: "busy", buses: 14 },
  ],
  upcoming: [
    { title: "Manolo Fortich ⇄ Agora", sub: "Bus 014 · Terminal A", time: "2:10 PM" },
  ],
  history: [
    { route: "Manolo Fortich ⇄ Agora", date: "Jun 28, 2026", fare: "₱65.00", status: "Completed" },
    { route: "Manolo Fortich ⇄ Agora", date: "Jun 24, 2026", fare: "₱65.00", status: "Completed" },
    { route: "Manolo Fortich ⇄ Agora", date: "Jun 19, 2026", fare: "₱65.00", status: "Completed" },
    { route: "Manolo Fortich ⇄ Agora", date: "Jun 12, 2026", fare: "₱65.00", status: "Completed" },
  ],
  notifications: [
    { type: "info", icon: "fa-bus", title: "Bus arriving in 3 minutes", text: "Bus 014 is approaching Manolo Fortich Central Terminal.", time: "Just now" },
    { type: "info", icon: "fa-circle-check", title: "Trip completed", text: "Your trip to Cagayan de Oro has been marked complete.", time: "Yesterday" },
    { type: "danger", icon: "fa-ban", title: "Bus full", text: "Bus 014 has reached maximum capacity.", time: "Yesterday" },
    { type: "info", icon: "fa-bullhorn", title: "Schedule update", text: "An additional 5:30 PM trip has been added on the Manolo Fortich ⇄ Cagayan de Oro route.", time: "2 days ago" },
  ],
  weathers: [
    { icon: "fa-cloud-sun", temp: "29°C", desc: "Partly cloudy · Manolo Fortich" },
    { icon: "fa-sun", temp: "32°C", desc: "Sunny · Manolo Fortich" },
    { icon: "fa-cloud-showers-heavy", temp: "25°C", desc: "Light rain · Manolo Fortich" },
    { icon: "fa-cloud", temp: "27°C", desc: "Overcast · Manolo Fortich" },
  ],
};

/* ---------- Navigation ---------- */
function goTo(screenName){
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  const target = document.querySelector(`.screen[data-screen="${screenName}"]`);
  if(target){ target.classList.add("active"); target.scrollTop = 0; }

  // Bottom nav: visible on home, generateqr, qronly, notifications, profile
  const tabsWithNav = ["home","generateqr","qronly","notifications","profile","tickethistory"];
  const bottomNav = document.getElementById("bottom-nav");
  bottomNav.style.display = tabsWithNav.includes(screenName) ? "flex" : "none";
  document.querySelectorAll(".nav-item").forEach(item => {
    item.classList.toggle("active", item.dataset.nav === screenName || (screenName === "generateqr" && item.dataset.nav === "generateqr"));
  });

  // When navigating to qronly, auto-generate if no code yet
  if(screenName === "qronly") ensureQROnlyCode();
  if(screenName === "tickethistory") openTicketHistory();
  // When navigating to tracking, refresh the wait card
  if(screenName === "tracking") renderTrackWaitCard();
}

function showToast(msg){
  const toast = document.getElementById("toast");
  toast.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${msg}`;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove("show"), 2400);
}

/* Wire up data-nav clicks */
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-nav]");
  if(!el) return;
  if(el.tagName === "FORM") return;
  e.preventDefault();
  goTo(el.dataset.nav);
  if(el.dataset.toast) showToast(el.dataset.toast);
});

/* Forms with data-nav navigate on submit (simulated auth) */
document.addEventListener("submit", (e) => {
  const form = e.target.closest("form[data-nav]");
  if(!form) return;
  if(form.id === "ticket-form") return;
  e.preventDefault();
  goTo(form.dataset.nav);
  if(form.dataset.toast) showToast(form.dataset.toast);
});

/* ---------- Splash → Login ---------- */
window.addEventListener("load", () => {
  loadPassengerVerification();
  setTimeout(() => { goTo("login"); }, 2200);
});

/* ---------- Route / stop helpers ---------- */
const STOPS_SEQ_MANILO_TO_AGORA = [
  "Manolo Fortich","Dicklum","San Miguel","Lunocan","Alae",
  "Mambatangan","Puerto","Tablon","Cugman","Gusa","Lapasan","Agora",
];

function getRouteDirection(){
  return localStorage.getItem("commutai-route-direction") || "manilo-to-agora";
}

function getPassengerStops(){
  const dir = getRouteDirection();
  const seq = dir === "agora-to-manilo" ? [...STOPS_SEQ_MANILO_TO_AGORA].reverse() : STOPS_SEQ_MANILO_TO_AGORA;
  return seq.map((name, i) => {
    const at = (i === 0) ? 0 : Math.round((i / (seq.length - 1)) * 100);
    return { name, at };
  });
}

function getTripState(){
  try {
    const stored = localStorage.getItem("commutai-trip-state");
    return stored ? JSON.parse(stored) : { status: "Waiting", progress: 0, direction: "manilo-to-agora" };
  } catch (_) {
    return { status: "Waiting", progress: 0, direction: "manilo-to-agora" };
  }
}

/* ---------- Shared location / waiting state ---------- */
const STANDING_CAPACITY = 10;
const PASSENGER_LOCATION_KEY = "commutai-passenger-location";
const BOARDING_LIST_KEY      = "commutai-boarding-list";
const WAITING_REQUESTS_KEY   = "commutai-waiting-requests";
const OCCUPANCY_STATE_KEY    = "commutai-occupancy-state";

let waitRequest     = null;
let waitConfirmTimer = null;
let passengerLocation = null;
let boardingList    = [];
let waitingRequests = [];
let occupancyState  = null;
let passengerDiscount = null;
let passengerVerification = null;
let activeTicketCode = null;
let activeTicketStatus = "Scanned QR — waiting for alighting scan";
let activeTicketDiscount = "None";
let activeTicketExpiry = "Today";

function loadOccupancyState(){
  try {
    const stored = localStorage.getItem(OCCUPANCY_STATE_KEY);
    occupancyState = stored ? JSON.parse(stored) : null;
  } catch (_) {
    occupancyState = null;
  }
}

function loadBoardingList(){
  try { boardingList = JSON.parse(localStorage.getItem(BOARDING_LIST_KEY)) || []; }
  catch (_) { boardingList = []; }
}

function loadWaitingRequests(){
  try {
    waitingRequests = JSON.parse(localStorage.getItem(WAITING_REQUESTS_KEY)) || [];
    waitRequest = waitingRequests.find(r => r.name === "Juan Dela Cruz") || null;
  } catch (_) {
    waitingRequests = [];
    waitRequest = null;
  }
}

function saveWaitingRequests(){
  localStorage.setItem(WAITING_REQUESTS_KEY, JSON.stringify(waitingRequests));
}

function loadPassengerLocation(){
  try { passengerLocation = JSON.parse(localStorage.getItem(PASSENGER_LOCATION_KEY)) || null; }
  catch (_) { passengerLocation = null; }
}

function savePassengerLocation(label, coords){
  passengerLocation = { label, coords, updatedAt: Date.now() };
  localStorage.setItem(PASSENGER_LOCATION_KEY, JSON.stringify(passengerLocation));
}

/* ---------- Reverse-geocode coords → place name ---------- */
async function reverseGeocode(lat, lon){
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`;
    const res  = await fetch(url, { headers: { "Accept-Language": "en" } });
    const data = await res.json();
    // Prefer barangay/village → suburb → town → county as the label
    const a = data.address || {};
    return (
      a.village      || a.suburb     || a.neighbourhood ||
      a.town         || a.city       || a.municipality  ||
      a.county       || a.state      || data.display_name.split(",")[0]
    ).trim();
  } catch (_) {
    return null;
  }
}

/* ---------- Request location then create waiting request ---------- */
function requestLocationAndWait(){
  const btn = document.getElementById("track-wait-btn");
  if(!navigator.geolocation){
    showToast("Please turn on location services first");
    return;
  }

  if(btn){ btn.disabled = true; btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Getting location…`; }

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const { latitude: lat, longitude: lon } = pos.coords;
      // Attempt reverse geocode to get a readable place name
      let placeName = await reverseGeocode(lat, lon);
      if(!placeName) placeName = `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
      savePassengerLocation(placeName, { lat, lon });
      createWaitRequest(placeName, { lat, lon }, placeName);
      if(btn){ btn.disabled = false; }
      showToast("Location found — driver notified");
    },
    () => {
      if(btn){ btn.disabled = false; }
      showToast("Please allow location access to continue");
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  );
}

function createWaitRequest(locationName, coords, locationLabel){
  const id = `WRQ-${Math.floor(Math.random() * 90000 + 10000)}`;
  waitRequest = {
    id,
    name: "Juan Dela Cruz",
    stop: locationName,
    placeName: locationName,
    accepted: false,
    status: "waiting",
    requestedAt: Date.now(),
    location: locationLabel || null,
    coords: coords || null,
  };
  waitingRequests = waitingRequests.filter(r => r.name !== "Juan Dela Cruz");
  waitingRequests.unshift(waitRequest);
  saveWaitingRequests();
  renderTrackWaitCard();
  renderStandingCard();
  clearTimeout(waitConfirmTimer);
  waitConfirmTimer = setTimeout(() => {
    if(waitRequest && waitRequest.status === "waiting") {
      cancelWaitRequest();
      showToast("Waiting request expired");
    }
  }, 20000);
  showToast("Waiting request sent");
}

function cancelWaitRequest(){
  clearTimeout(waitConfirmTimer);
  if(waitRequest){
    waitingRequests = waitingRequests.filter(r => r.id !== waitRequest.id);
    saveWaitingRequests();
    waitRequest = null;
  }
  renderTrackWaitCard();
  renderStandingCard();
  showToast("Waiting request canceled");
}

/* ---------- Render: tracking screen wait card ---------- */
function renderTrackWaitCard(){
  const btn       = document.getElementById("track-wait-btn");
  const statusRow = document.getElementById("track-wait-status");
  const statusTxt = document.getElementById("track-wait-status-text");
  const countEl   = document.getElementById("track-wait-count");
  if(!btn) return;

  if(waitRequest){
    if(waitRequest.status === "passed"){
      btn.innerHTML = `<i class="fa-solid fa-rotate"></i> Request new pickup`;
      btn.disabled  = false;
      btn.onclick   = () => { waitRequest = null; renderTrackWaitCard(); };
      statusRow.hidden = false;
      const dot = statusRow.querySelector(".pulse-dot");
      if(dot) dot.style.background = "var(--danger)";
      countEl.textContent = "Bus passed your stop";
      statusTxt.textContent = "Please wait for the next incoming bus";
    } else {
      btn.innerHTML = `<i class="fa-solid fa-xmark"></i> Cancel waiting`;
      btn.disabled  = false;
      btn.onclick   = cancelWaitRequest;
      statusRow.hidden = false;
      const dot = statusRow.querySelector(".pulse-dot");
      if(dot) dot.style.background = "";
      // Show readable place name, not coordinates
      const place = waitRequest.placeName || waitRequest.stop || "your location";
      countEl.textContent = waitRequest.accepted
        ? `Driver heading to ${place}`
        : `Waiting at ${place}`;
      statusTxt.textContent = waitRequest.accepted
        ? "Driver has seen your request"
        : "Request sent — waiting for driver";
    }
  } else {
    btn.innerHTML = `<i class="fa-solid fa-location-dot"></i> I'm waiting here`;
    btn.disabled  = false;
    btn.onclick   = requestLocationAndWait;
    statusRow.hidden = true;
    countEl.textContent = "No active request";
  }
}

/* ---------- Render: standing card (home screen) ---------- */
function renderStandingCard(){
  const capacity = document.getElementById("stand-capacity");
  const message  = document.getElementById("stand-message");
  if(!capacity || !message) return;
  capacity.textContent = `${STANDING_CAPACITY} spots`;
  if(waitRequest && !waitRequest.accepted){
    message.textContent = "Request sent. Standing allowance available if bus is full.";
  } else if(waitRequest && waitRequest.accepted){
    message.textContent = "Driver has seen your request. Prepare to board when the bus arrives.";
  } else {
    message.textContent = "Up to 10 standing passengers can ride when seats are full.";
  }
}

/* ---------- QR-only screen (generate QR, no waiting logic) ---------- */
let qrOnlyCurrentCode = null;
let scannedTicketData = null;
let generatedQRData = null; // Store generated QR data

function loadScannedTicketData(){
  const SCANNED_TICKETS_KEY = "commutai-scanned-tickets";
  try {
    const stored = localStorage.getItem(SCANNED_TICKETS_KEY);
    const tickets = stored ? JSON.parse(stored) : [];
    // Get the most recent scanned ticket
    scannedTicketData = tickets.length > 0 ? tickets[0] : null;
    if(scannedTicketData){
      qrOnlyCurrentCode = scannedTicketData.code;
      activeTicketCode = scannedTicketData.code;
      activeTicketStatus = scannedTicketData.status || "Scanned QR — waiting for alighting scan";
      activeTicketDiscount = scannedTicketData.mainPassenger?.discount || "None";
    }
  } catch(e) {
    scannedTicketData = null;
  }
}

function generateQROnlyCode(){
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const prefix = (activeTicketDiscount || "None").toLowerCase().includes("student")
    ? "STU"
    : (activeTicketDiscount || "None").toLowerCase().includes("senior")
      ? "SEN"
      : (activeTicketDiscount || "None").toLowerCase().includes("pwd")
        ? "PWD"
        : "REG";
  let out = "";
  for(let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return `CMT-${prefix}-${out}`;
}

function drawTicketHistoryCanvas(canvas, code){
  if(!canvas) return;
  const ctx  = canvas.getContext("2d");
  const size = canvas.width;
  const cells = 21;
  const cell  = size / cells;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#2E7D32";

  let s = code.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0) * 31 + (Date.now() % 10000);
  function rand(){ s = (s * 9301 + 49297) % 233280; return s / 233280; }

  for(let y = 0; y < cells; y++){
    for(let x = 0; x < cells; x++){
      const inTL = x < 7 && y < 7;
      const inTR = x >= cells - 7 && y < 7;
      const inBL = x < 7 && y >= cells - 7;
      if(inTL || inTR || inBL){
        const lx = inTL ? x : inTR ? x - (cells - 7) : x;
        const ly = inBL ? y - (cells - 7) : y;
        const border = lx===0||lx===6||ly===0||ly===6;
        const core   = lx>=2&&lx<=4&&ly>=2&&ly<=4;
        if(border || core) ctx.fillRect(x*cell, y*cell, cell, cell);
      } else {
        if(rand() > 0.56) ctx.fillRect(x*cell, y*cell, cell, cell);
      }
    }
  }
}

function drawQROnlyCanvas(code){
  const canvas = document.getElementById("qronly-canvas");
  if(!canvas) return;
  drawTicketHistoryCanvas(canvas, code);

  let s = code.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0) * 31 + (Date.now() % 10000);
  function rand(){ s = (s * 9301 + 49297) % 233280; return s / 233280; }

  for(let y = 0; y < cells; y++){
    for(let x = 0; x < cells; x++){
      const inTL = x < 7 && y < 7;
      const inTR = x >= cells - 7 && y < 7;
      const inBL = x < 7 && y >= cells - 7;
      if(inTL || inTR || inBL){
        const lx = inTL ? x : inTR ? x - (cells - 7) : x;
        const ly = inBL ? y - (cells - 7) : y;
        const border = lx===0||lx===6||ly===0||ly===6;
        const core   = lx>=2&&lx<=4&&ly>=2&&ly<=4;
        if(border || core) ctx.fillRect(x*cell, y*cell, cell, cell);
      } else {
        if(rand() > 0.56) ctx.fillRect(x*cell, y*cell, cell, cell);
      }
    }
  }
}

function ensureQROnlyCode(){
  loadScannedTicketData();
  
  // Load generated QR from storage if available
  const storedGeneratedQR = loadGeneratedQRData();
  if(storedGeneratedQR){
    generatedQRData = storedGeneratedQR;
  }
  
  // Load passenger verification status to apply approved discounts
  loadPassengerVerification();
  
  // Check for generated QR first (user-generated), then scanned (conductor-scanned)
  if(generatedQRData){
    qrOnlyCurrentCode = generatedQRData.qrCode;
    scannedTicketData = generatedQRData;
    activeTicketStatus = generatedQRData.status || "Ready to scan";
    activeTicketDiscount = passengerDiscount || generatedQRData.mainPassenger?.discount || "Regular";
    
    // If passenger has approved discount, update the QR data with it
    if(passengerVerification && passengerVerification.status === "Approved"){
      scannedTicketData.mainPassenger.discount = passengerDiscount;
      if(scannedTicketData.groupMembers){
        // Update each group member's discount if approved
        scannedTicketData.groupMembers.forEach(m => {
          m.category = passengerDiscount;
        });
      }
    }
  } else if(scannedTicketData){
    qrOnlyCurrentCode = scannedTicketData.code;
    activeTicketStatus = scannedTicketData.status || "Scanned QR — waiting for alighting scan";
    activeTicketDiscount = scannedTicketData.mainPassenger?.discount || "None";
  } else {
    // No QR data available, redirect to form
    goTo("generateqr");
    return;
  }
  renderQROnly();
}

function renderQROnly(){
  const codeEl   = document.getElementById("qronly-code");
  const statusEl = document.getElementById("qronly-status");
  const statusTextEl = document.getElementById("qronly-status-text");
  const boardingEl = document.getElementById("qronly-boarding");
  const destinationEl = document.getElementById("qronly-destination");
  const discountTextEl = document.getElementById("qronly-discount-text");
  const partySizeRow = document.getElementById("qronly-party-size-row");
  const partySizeEl = document.getElementById("qronly-party-size");
  const totalFareRow = document.getElementById("qronly-total-fare-row");
  const totalFareEl = document.getElementById("qronly-total-fare");
  const groupDetailsEl = document.getElementById("qronly-group-details");
  const groupListEl = document.getElementById("qronly-group-list");
  
  if(codeEl) codeEl.textContent = qrOnlyCurrentCode || "—";
  if(statusEl) statusEl.textContent = activeTicketStatus;
  if(statusTextEl) statusTextEl.textContent = activeTicketStatus;
  
  // Display scanned ticket details if available
  if(scannedTicketData){
    if(boardingEl) boardingEl.textContent = scannedTicketData.boardingStop || "—";
    if(destinationEl) destinationEl.textContent = scannedTicketData.destination || "—";
    if(discountTextEl) discountTextEl.textContent = scannedTicketData.mainPassenger?.discount || activeTicketDiscount;
    
    // Show party size and total fare for groups ONLY
    if(scannedTicketData.partySize > 1){
      if(partySizeRow) partySizeRow.hidden = false;
      if(partySizeEl) partySizeEl.textContent = scannedTicketData.partySize;
      if(totalFareRow) totalFareRow.hidden = false;
      if(totalFareEl) totalFareEl.textContent = `₱${(scannedTicketData.totalFare || 0).toFixed(2)}`;
    } else {
      if(partySizeRow) partySizeRow.hidden = true;
      if(totalFareRow) totalFareRow.hidden = true;
    }
  } else {
    if(boardingEl) boardingEl.textContent = "—";
    if(destinationEl) destinationEl.textContent = "—";
    if(discountTextEl) discountTextEl.textContent = activeTicketDiscount;
    if(partySizeRow) partySizeRow.hidden = true;
    if(totalFareRow) totalFareRow.hidden = true;
  }
  
  // Display group details ONLY for groups
  if(scannedTicketData && scannedTicketData.groupMembers && groupDetailsEl && groupListEl){
    groupDetailsEl.hidden = false;
    groupListEl.innerHTML = scannedTicketData.groupMembers.map(member => `
      <div style="background: var(--bg-elevated); border-radius: 12px; padding: 16px; margin-bottom: 12px; border: 1px solid var(--border-light);">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px;">
          <div>
            <p style="font-size: 11px; font-weight: 600; color: var(--primary-green); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px;">
              Person ${member.number}
            </p>
            <p style="font-size: 15px; font-weight: 600; color: var(--text-main); margin-bottom: 2px;">
              ${member.name}
            </p>
            <p style="font-size: 12px; color: var(--text-muted); display: flex; align-items: center; gap: 4px;">
              <i class="fa-solid fa-tag" style="font-size: 10px;"></i>
              ${member.category}
            </p>
          </div>
          <div style="text-align: right;">
            <p style="font-size: 11px; color: var(--text-muted); margin-bottom: 4px;">Fare</p>
            <p style="font-size: 16px; font-weight: 700; color: var(--primary-green);">
              ₱${(member.fare || 0).toFixed(2)}
            </p>
          </div>
        </div>
        <div style="display: flex; gap: 12px; padding-top: 10px; border-top: 1px solid var(--border-light);">
          <div style="flex: 1;">
            <p style="font-size: 10px; color: var(--text-muted); margin-bottom: 3px;">Seat</p>
            <p style="font-size: 12px; font-weight: 600; color: var(--text-main); display: flex; align-items: center; gap: 4px;">
              <i class="fa-solid ${member.seatType === 'standing' ? 'fa-person' : 'fa-chair'}" style="font-size: 10px; color: var(--text-muted);"></i>
              ${member.seat}
            </p>
          </div>
          <div style="flex: 1;">
            <p style="font-size: 10px; color: var(--text-muted); margin-bottom: 3px;">QR Code</p>
            <p style="font-size: 11px; font-weight: 500; color: var(--text-main); font-family: 'JetBrains Mono', monospace;">
              ${member.qrCode || "—"}
            </p>
          </div>
        </div>
      </div>
    `).join("");
  } else if(groupDetailsEl) {
    groupDetailsEl.hidden = true;
  }
  
  drawQROnlyCanvas(qrOnlyCurrentCode || "CMT-000000");
}

function regenerateQROnly(){
  qrOnlyCurrentCode = generateQROnlyCode();
  activeTicketStatus = "Scanned QR — waiting for alighting scan";
  activeTicketCode = qrOnlyCurrentCode;
  renderQROnly();
  showToast("New QR code generated");
}

/* ---------- Legacy ticket-form QR (kept for compatibility) ---------- */
function drawFakeQR(canvas, seed){
  const ctx  = canvas.getContext("2d");
  const size = canvas.width;
  const cells = 21;
  const cell  = size / cells;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#263238";
  let s = seed;
  function rand(){ s = (s * 9301 + 49297) % 233280; return s / 233280; }
  for(let y = 0; y < cells; y++){
    for(let x = 0; x < cells; x++){
      const inTL = x < 7 && y < 7;
      const inTR = x >= cells - 7 && y < 7;
      const inBL = x < 7 && y >= cells - 7;
      if(inTL || inTR || inBL){
        const lx = inTL ? x : inTR ? x-(cells-7) : x;
        const ly = inBL ? y-(cells-7) : y;
        const border = lx===0||lx===6||ly===0||ly===6;
        const core   = lx>=2&&lx<=4&&ly>=2&&ly<=4;
        if(border || core) ctx.fillRect(x*cell, y*cell, cell, cell);
      } else {
        if(rand() > 0.56) ctx.fillRect(x*cell, y*cell, cell, cell);
      }
    }
  }
}

function randomCode(){
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "CMT-";
  for(let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

document.getElementById("ticket-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const code = randomCode();
  const seat = `${Math.floor(Math.random()*25)+1}${["A","B","C","D"][Math.floor(Math.random()*4)]}`;
  const codeEl = document.getElementById("qr-code");
  if(codeEl) codeEl.textContent = code;
  const statusEl = document.getElementById("qr-status");
  if(statusEl) statusEl.textContent = "Waiting for conductor";
  const seatEl = document.getElementById("qr-seat");
  if(seatEl) seatEl.textContent = seat;
  const boardEl = document.getElementById("boarding-status");
  if(boardEl) boardEl.style.display = "none";
  const canvas = document.getElementById("qr-canvas");
  if(canvas) drawFakeQR(canvas, code.length * 777 + Date.now() % 1000);
  goTo("qrticket");
  showToast("QR code generated — show to conductor");
});

/* ---------- Ticket history + verification ---------- */
function getDiscountLabel(type){
  if(type === "student") return "Student";
  if(type === "senior") return "Senior Citizen";
  if(type === "pwd") return "PWD";
  return "None";
}

function renderTicketHistory(){
  const list = document.getElementById("tickethistory-list");
  if(list){
    list.innerHTML = DB.tickets.map(t => `
      <div class="ticket-history-item">
        <div class="ticket-history-head">
          <div>
            <p class="ticket-history-title">${t.code}</p>
            <p class="ticket-history-sub">${t.id} · ${t.status}</p>
          </div>
          <span class="ticket-history-pill">${t.expiry}</span>
        </div>
        <canvas class="ticket-history-canvas" data-ticket-code="${t.code}" width="140" height="140"></canvas>
        <div class="ticket-history-details">
          <div class="ticket-history-detail"><span>Route</span><strong>Manolo Fortich ⇄ Agora</strong></div>
          <div class="ticket-history-detail"><span>Discount</span><strong>${t.discount}</strong></div>
          <div class="ticket-history-detail"><span>Status</span><strong>${t.status}</strong></div>
          <div class="ticket-history-detail"><span>Expiry</span><strong>${t.expiry}</strong></div>
        </div>
      </div>
    `).join("");
    list.querySelectorAll(".ticket-history-canvas").forEach(item => {
      drawTicketHistoryCanvas(item, item.dataset.ticketCode || "CMT-000000");
    });
  }
}

function openTicketHistory(){
  if(!qrOnlyCurrentCode) regenerateQROnly();
  renderTicketHistory();
  goTo("tickethistory");
}

function markTicketStatus(status){
  activeTicketStatus = status;
  renderQROnly();
  renderTicketHistory();
  showToast(status);
}

function readFileAsDataURL(file){
  return new Promise((resolve) => {
    if(!file){ resolve(null); return; }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

async function handleIdUpload(e){
  e.preventDefault();
  if(passengerVerification && passengerVerification.status !== "Rejected") {
    showToast("Your submitted ID verification cannot be edited while pending or approved");
    return;
  }

  const formData = new FormData(e.target);
  const idType = formData.get("idType");
  const expiryDate = "Admin-set expiry";
  const file = e.target.elements.idImage.files[0];
  const hasImage = Boolean(file);
  const imageDataUrl = await readFileAsDataURL(file);
  passengerDiscount = getDiscountLabel(idType);
  passengerVerification = { type: idType, expiryDate, status: "Pending approval", hasImage, editable: false, imageDataUrl };
  activeTicketDiscount = passengerDiscount;
  const request = {
    id: `REQ-${Date.now()}`,
    name: "Juan Dela Cruz",
    type: idType,
    expiryDate,
    status: "Pending approval",
    submittedAt: Date.now(),
    hasImage,
    imageName: hasImage ? file.name : null,
    imageDataUrl,
    editable: false,
  };
  const requests = JSON.parse(localStorage.getItem("commutai-discount-requests") || "[]");
  requests.unshift(request);
  localStorage.setItem("commutai-discount-requests", JSON.stringify(requests));
  localStorage.setItem("commutai-passenger-verification", JSON.stringify(passengerVerification));
  document.getElementById("id-upload-status").textContent = `Submitted ${passengerDiscount} ID for approval. ${expiryDate}`;
  updateVerificationBadge("Pending approval");
  renderQROnly();
  renderTicketHistory();
  disableIdForm();
  showToast("ID submitted for approval");
}

function updateVerificationBadge(statusValue){
  const badge = document.getElementById("verification-status-badge");
  if(!badge) return;
  badge.textContent = statusValue || "Not submitted";
  badge.className = "verification-status-badge";
  if(statusValue === "Pending approval") badge.classList.add("is-pending");
  else if(statusValue === "Approved") badge.classList.add("is-approved");
  else if(statusValue === "Rejected") badge.classList.add("is-rejected");
}

function showIdForm(){
  const form = document.getElementById("id-upload-form");
  const status = document.getElementById("id-upload-status");
  if(!form) return;
  form.classList.remove("is-hidden");
  form.querySelectorAll("input, select, button").forEach(el => {
    el.disabled = false;
  });
  const submitBtn = form.querySelector('button[type="submit"]');
  if(submitBtn) submitBtn.textContent = "Submit for approval";
  if(status) status.classList.remove("is-hidden");
}

function disableIdForm(){
  const form = document.getElementById("id-upload-form");
  const status = document.getElementById("id-upload-status");
  if(!form) return;
  form.classList.add("is-hidden");
  form.querySelectorAll("input, select, button").forEach(el => {
    if(el.tagName !== "BUTTON" || el.type !== "submit") {
      el.disabled = true;
    }
  });
  const submitBtn = form.querySelector('button[type="submit"]');
  if(submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "Pending approval";
  }
  if(status) status.classList.remove("is-hidden");
}

function loadPassengerVerification(){
  try {
    const stored = localStorage.getItem("commutai-passenger-verification");
    passengerVerification = stored ? JSON.parse(stored) : null;
    passengerDiscount = passengerVerification ? getDiscountLabel(passengerVerification.type) : "None";
    activeTicketDiscount = passengerDiscount;
    if(passengerVerification){
      document.getElementById("id-upload-status").textContent = `${passengerVerification.status} · ${passengerDiscount} · ${passengerVerification.expiryDate}`;
      updateVerificationBadge(passengerVerification.status);
      if(passengerVerification.status === "Pending approval" || passengerVerification.status === "Approved") {
        disableIdForm();
      } else {
        showIdForm();
      }
    } else {
      updateVerificationBadge("Not submitted");
      showIdForm();
    }
  } catch (_) {
    passengerVerification = null;
    passengerDiscount = "None";
    activeTicketDiscount = "None";
  }
}

/* ---------- Passenger UI event bindings ---------- */
document.getElementById("id-upload-form").addEventListener("submit", handleIdUpload);
const qronlyRegenerateBtn = document.getElementById("qronly-regenerate-btn");
if(qronlyRegenerateBtn) qronlyRegenerateBtn.addEventListener("click", regenerateQROnly);

/* ---------- Dark mode toggle ---------- */
const darkToggle = document.getElementById("dark-toggle");
darkToggle.addEventListener("change", () => {
  const t = darkToggle.checked ? "dark" : "light";
  document.body.dataset.theme = t;
  document.getElementById("app").dataset.theme = t;
});

/* ---------- Notification badge ---------- */
function refreshBadge(){
  const badge = document.getElementById("nav-badge");
  badge.textContent = DB.notifications.length;
  badge.style.display = DB.notifications.length ? "flex" : "none";
}

/* ---------- Random live notification injection ---------- */
const randomNotifPool = [
  { type:"info", icon:"fa-bus", title:"Bus arriving in 3 minutes", text:"Bus 014 is approaching your nearest terminal." },
  { type:"info", icon:"fa-circle-check", title:"Trip completed", text:"A trip on your saved route has just been completed." },
  { type:"danger", icon:"fa-ban", title:"Bus full", text:"The next scheduled bus has reached maximum capacity." },
];
function maybeInjectNotification(){
  if(Math.random() > 0.75){
    const n = randomNotifPool[Math.floor(Math.random() * randomNotifPool.length)];
    DB.notifications.unshift({ ...n, time: "Just now" });
    if(DB.notifications.length > 8) DB.notifications.pop();
    refreshBadge();
    const notifScreen = document.querySelector('.screen[data-screen="notifications"]');
    if(notifScreen && notifScreen.classList.contains("active")) renderNotifications();
  }
}

/* ---------- Check waiting request status (polled every 2s) ---------- */
function checkWaitingRequestStatus(){
  loadWaitingRequests();
  renderTrackWaitCard();
  if(!waitRequest) return;
  const current = waitingRequests.find(r => r.id === waitRequest.id);
  if(!current) return;
  if(current.status === "passed" && waitRequest.status !== "passed"){
    waitRequest.status = "passed";
    waitRequest.passedAt = current.passedAt;
    DB.notifications.unshift({
      type: "warn", icon: "fa-bus",
      title: "Bus passed your stop",
      text: `The bus has passed ${waitRequest.stop}. Please wait for another incoming bus.`,
      time: "Just now",
    });
    refreshBadge();
    renderTrackWaitCard();
    renderStandingCard();
    renderNotifications();
    showToast("Bus has passed your stop — please wait for the next bus");
  }
}

/* ---------- Render: upcoming trips ---------- */
function renderUpcoming(){
  const wrap = document.getElementById("upcoming-trips");
  wrap.innerHTML = DB.upcoming.map(t => `
    <div class="trip-mini">
      <div class="trip-mini-icon"><i class="fa-solid fa-bus"></i></div>
      <div class="trip-mini-body">
        <p class="trip-mini-title">${t.title}</p>
        <p class="trip-mini-sub">${t.sub}</p>
      </div>
      <span class="trip-mini-time">${t.time}</span>
    </div>
  `).join("");
}

/* ---------- Render: nearby terminals ---------- */
function renderTerminals(){
  const wrap = document.getElementById("terminal-list");
  wrap.innerHTML = DB.terminals.map(t => `
    <div class="terminal-card">
      <div class="terminal-icon"><i class="fa-solid fa-building-shield"></i></div>
      <div class="terminal-body">
        <p class="terminal-name">${t.name}</p>
      </div>
      <span class="terminal-dist">${t.dist}</span>
    </div>
  `).join("");
}

/* ---------- Render: notifications ---------- */
function renderNotifications(){
  const wrap = document.getElementById("notif-list");
  wrap.innerHTML = DB.notifications.map((n, i) => `
    <div class="notif-card" style="animation-delay:${i*60}ms">
      <div class="notif-icon notif-icon--${n.type}"><i class="fa-solid ${n.icon}"></i></div>
      <div class="notif-body">
        <p class="notif-title">${n.title}</p>
        <p class="notif-text">${n.text}</p>
        <span class="notif-time">${n.time}</span>
      </div>
    </div>
  `).join("");
}

/* ---------- Render: trip history ---------- */
function renderHistory(){
  const wrap = document.getElementById("history-list");
  wrap.innerHTML = DB.history.map(h => `
    <div class="history-card">
      <div class="history-top">
        <span class="history-route">${h.route}</span>
        <span class="history-fare">${h.fare}</span>
      </div>
      <div class="history-meta">
        <span><i class="fa-solid fa-calendar"></i> ${h.date}</span>
        <span><i class="fa-solid fa-circle-check"></i> ${h.status}</span>
      </div>
    </div>
  `).join("");
}

/* ---------- Simulated weather rotation ---------- */
function rotateWeather(){
  const w = DB.weathers[Math.floor(Math.random() * DB.weathers.length)];
  const iconEl = document.querySelector(".weather-icon");
  document.getElementById("weather-temp").textContent = w.temp;
  document.getElementById("weather-desc").textContent = w.desc;
  if(iconEl) iconEl.className = `fa-solid ${w.icon} weather-icon`;
}

/* ---------- Live bus simulation (Home mini-map) ---------- */
let homeSeats = 12, homeOnboard = 23, homeEtaMin = 4;
function tickHomeLive(){
  // Load real-time occupancy from conductor scans
  loadOccupancyState();
  if(occupancyState){
    homeSeats = occupancyState.seats || homeSeats;
    homeOnboard = occupancyState.passengers || homeOnboard;
  } else {
    // Fallback to simulated fluctuation
    homeSeats   = Math.max(0, Math.min(25, homeSeats + (Math.random() > 0.5 ? -1 : 1)));
    homeOnboard = Math.max(0, Math.min(35, homeOnboard + (Math.random() > 0.5 ? 1 : -1)));
    if(homeSeats + homeOnboard > 35) homeOnboard = 35 - homeSeats;
  }
  
  homeEtaMin = Math.max(1, homeEtaMin - (Math.random() > 0.6 ? 1 : 0));
  if(homeEtaMin <= 1) homeEtaMin = 8;
  
  document.getElementById("home-seats").textContent = homeSeats;
  document.getElementById("home-onboard").textContent = homeOnboard;
  document.getElementById("home-eta").textContent = `${homeEtaMin} min`;
  
  const path = document.getElementById("route-path");
  const bus  = document.getElementById("bus-dot");
  if(path && bus){
    const len = path.getTotalLength();
    const pt  = path.getPointAtLength(len * Math.max(0, Math.min(1, 1 - homeEtaMin / 8)));
    bus.setAttribute("cx", pt.x);
    bus.setAttribute("cy", pt.y);
  }
}

/* ---------- Live tracking screen simulation ---------- */
let trackSeconds = 4*60 + 12;
let trackSeats = 12, trackOnboard = 23, trackSpeed = 38;
function tickTracking(){
  if(trackSeconds > 0) trackSeconds--;
  else trackSeconds = 4*60 + 12;
  const m = String(Math.floor(trackSeconds / 60)).padStart(2, "0");
  const s = String(trackSeconds % 60).padStart(2, "0");
  document.getElementById("track-eta").textContent = `${m}:${s}`;
  trackSpeed = Math.max(0, Math.min(60, trackSpeed + (Math.random() > 0.5 ? 2 : -2)));
  document.getElementById("track-speed").textContent = trackSpeed;

  loadOccupancyState();
  if(occupancyState){
    trackSeats = occupancyState.seats || trackSeats;
    trackOnboard = occupancyState.passengers || trackOnboard;
  }

  document.getElementById("track-seats").textContent = trackSeats;
  document.getElementById("track-onboard").textContent = trackOnboard;

  const busLocationEl = document.getElementById("track-bus-location");
  if(busLocationEl){
    const locationText = passengerLocation ? `Bus location: ${passengerLocation.label}` : "Bus location: Awaiting live update";
    busLocationEl.textContent = locationText;
  }

  const path = document.getElementById("track-path");
  const bus  = document.getElementById("track-bus");
  if(path && bus){
    const len = path.getTotalLength();
    const pt  = path.getPointAtLength(len * Math.max(0, Math.min(1, 1 - trackSeconds / (4*60+12))));
    bus.setAttribute("cx", pt.x);
    bus.setAttribute("cy", pt.y);
  }
}

/* ---------- Trip info progress ---------- */
let tripProgress = 38;
function tickTripProgress(){
  tripProgress = tripProgress >= 96 ? 10 : tripProgress + 1;
  const bar = document.getElementById("tripinfo-progress");
  if(bar) bar.style.width = tripProgress + "%";
}

/* ---------- Fare helper (used by legacy ticket form) ---------- */
function updateFare(){
  const el = document.getElementById("fare-amount");
  if(el) el.textContent = "₱65.00";
}

function renderGroupMemberFields(count){
  const groupMembersList = document.getElementById("group-members-list");
  if(!groupMembersList) return;
  
  groupMembersList.innerHTML = Array.from({ length: count }, (_, idx) => `
    <div class="form-member-card" style="background: var(--bg-elevated); border-radius: 12px; padding: 12px; margin-bottom: 8px; border: 1px solid var(--border-light);">
      <label class="field">
        <span>Person ${idx + 1} name</span>
        <input type="text" class="group-member-name" data-index="${idx}" placeholder="Full name" aria-label="Person ${idx + 1} name">
      </label>
      <label class="field">
        <span>Person ${idx + 1} category</span>
        <select class="group-member-category" data-index="${idx}" aria-label="Person ${idx + 1} category">
          <option value="regular">Regular</option>
          <option value="student">Student</option>
          <option value="senior">Senior Citizen</option>
          <option value="pwd">PWD</option>
        </select>
      </label>
    </div>
  `).join("");
}

function handleIndividualQRGeneration(form){
  const qrCode = generateQROnlyCode();
  
  generatedQRData = {
    qrCode,
    code: qrCode,
    mainPassenger: {
      name: "Passenger",
      category: "individual",
      discount: "Regular",
    },
    groupMembers: null,
    totalFare: 65,
    partySize: 1,
    status: "Ready to scan",
    destination: "Agora",
    scannedAt: Date.now(),
  };

  qrOnlyCurrentCode = qrCode;
  scannedTicketData = generatedQRData;
  activeTicketDiscount = generatedQRData.mainPassenger.discount;
  
  // Store in localStorage so it persists in My QR
  storeGeneratedQRData(generatedQRData);
  
  goTo("qronly");
  setTimeout(() => renderQROnly(), 100);
  showToast("QR generated successfully");
}

function handleGroupQRGeneration(form){
  const groupSize = parseInt(form.querySelector('input[name="groupSize"]').value) || 2;

  // Collect member names and categories
  const members = [];
  let totalFare = 0;
  
  document.querySelectorAll(".group-member-name").forEach((input, idx) => {
    const name = input.value;
    const category = document.querySelector(`.group-member-category[data-index="${idx}"]`)?.value || "regular";
    
    if(!name){
      showToast(`Please enter name for Person ${idx + 1}`);
      throw new Error("Incomplete group info");
    }
    
    // Default to Regular fare, admin verifies for discounts
    const fare = 65;
    totalFare += fare;
    
    members.push({
      number: idx + 1,
      name,
      category: formatDiscountLabel(category),
      seat: "—",
      seatType: "seat",
      fare,
      qrCode: makePassengerQrCode(category),
    });
  });

  const mainQRCode = generateQROnlyCode();
  
  generatedQRData = {
    qrCode: mainQRCode,
    code: mainQRCode,
    mainPassenger: {
      name: members[0].name,
      category: "group",
      discount: "Regular",
    },
    groupMembers: members,
    totalFare,
    partySize: members.length,
    status: "Ready to scan",
    destination: "Agora",
    scannedAt: Date.now(),
  };

  qrOnlyCurrentCode = mainQRCode;
  scannedTicketData = generatedQRData;
  activeTicketDiscount = generatedQRData.mainPassenger.discount;
  
  // Store in localStorage so it persists in My QR
  storeGeneratedQRData(generatedQRData);
  
  goTo("qronly");
  setTimeout(() => renderQROnly(), 100);
  showToast(`Group QR generated for ${members.length} people`);
}

function storeGeneratedQRData(qrData){
  const GENERATED_QR_KEY = "commutai-generated-qr";
  try {
    localStorage.setItem(GENERATED_QR_KEY, JSON.stringify(qrData));
  } catch(e) {
    console.error("Failed to store generated QR:", e);
  }
}

function loadGeneratedQRData(){
  const GENERATED_QR_KEY = "commutai-generated-qr";
  try {
    const stored = localStorage.getItem(GENERATED_QR_KEY);
    if(stored){
      return JSON.parse(stored);
    }
  } catch(e) {
    console.error("Failed to load generated QR:", e);
  }
  return null;
}

function makePassengerQrCode(type = "regular"){
  const prefix = type === "student" ? "STU" : type === "senior" ? "SEN" : type === "pwd" ? "PWD" : "REG";
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for(let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return `CMT-${prefix}-${out}`;
}

function getDiscountMultiplier(type){
  if(type === "student") return 0.75; // 25% discount
  if(type === "senior") return 0.6;   // 40% discount
  if(type === "pwd") return 0.6;      // 40% discount
  return 1;                            // Regular price
}

function formatDiscountLabel(type){
  if(type === "student") return "Student";
  if(type === "senior") return "Senior Citizen";
  if(type === "pwd") return "PWD";
  return "Regular";
}

/* ---------- Init ---------- */
function init(){
  renderUpcoming();
  renderTerminals();
  renderNotifications();
  renderHistory();
  refreshBadge();
  updateFare();
  loadPassengerLocation();
  loadBoardingList();
  loadWaitingRequests();
  loadOccupancyState(); // Load real-time occupancy
  loadScannedTicketData(); // Load scanned ticket data
  
  // Load generated QR data if available
  const storedGeneratedQR = loadGeneratedQRData();
  if(storedGeneratedQR){
    generatedQRData = storedGeneratedQR;
  }
  
  renderTrackWaitCard();
  renderStandingCard();

  // QR-only regenerate button
  const regenBtn = document.getElementById("qronly-regenerate-btn");
  if(regenBtn) regenBtn.addEventListener("click", () => goTo("generateqr"));

  // QR generation form
  const qrGenForm = document.getElementById("qr-generation-form");
  if(qrGenForm){
    const travelTypeRadios = qrGenForm.querySelectorAll('input[name="travelType"]');
    const groupSizeInput = qrGenForm.querySelector('input[name="groupSize"]');
    const individualFormSection = document.getElementById("individual-form-section");
    const groupFormSection = document.getElementById("group-form-section");
    const groupMembersList = document.getElementById("group-members-list");

    // Toggle between individual and group forms
    travelTypeRadios.forEach(radio => {
      radio.addEventListener("change", (e) => {
        const isGroup = e.target.value === "group";
        if(isGroup){
          individualFormSection.hidden = true;
          groupFormSection.hidden = false;
          renderGroupMemberFields(parseInt(groupSizeInput.value) || 2);
        } else {
          individualFormSection.hidden = false;
          groupFormSection.hidden = true;
        }
      });
    });

    // Update group members when size changes
    groupSizeInput.addEventListener("change", (e) => {
      renderGroupMemberFields(parseInt(e.target.value) || 2);
    });

    // Form submission
    qrGenForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const travelType = qrGenForm.querySelector('input[name="travelType"]:checked').value;
      
      if(travelType === "individual"){
        handleIndividualQRGeneration(qrGenForm);
      } else {
        handleGroupQRGeneration(qrGenForm);
      }
    });
  }

  // Hide bottom nav until we reach a nav screen
  document.getElementById("bottom-nav").style.display = "none";

  setInterval(tickHomeLive, 2200);
  setInterval(tickTracking, 1000);
  setInterval(tickTripProgress, 3000);
  setInterval(rotateWeather, 9000);
  setInterval(maybeInjectNotification, 7000);
  setInterval(checkWaitingRequestStatus, 2000);
  setInterval(loadOccupancyState, 2000); // Sync occupancy every 2s
  setInterval(loadScannedTicketData, 2000); // Sync scanned tickets every 2s
}
init();
