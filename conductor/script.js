/* ============================================================
   CommutAI — Conductor App
   All data below is 100% simulated in-memory (no backend/API).
   ============================================================ */

/* ---------- Store scanned ticket data for passenger side ---------- */
function storeScannedTicket(mainPassenger, allPassengers){
  const SCANNED_TICKETS_KEY = "commutai-scanned-tickets";
  try {
    const stored = localStorage.getItem(SCANNED_TICKETS_KEY);
    const tickets = stored ? JSON.parse(stored) : [];
    
    // Create ticket entry with detailed group information
    const ticketEntry = {
      id: mainPassenger.id,
      code: mainPassenger.qrCode,
      mainPassenger: {
        name: mainPassenger.name,
        category: mainPassenger.category || "individual",
        discount: formatDiscountLabel(mainPassenger.discount || "regular"),
        seat: mainPassenger.seat || "—",
        seatType: mainPassenger.seatType || "seat",
        fare: mainPassenger.fare || 0,
      },
      groupMembers: allPassengers.length > 1 ? allPassengers.map((p, idx) => ({
        number: idx + 1,
        name: p.name,
        category: formatDiscountLabel(p.discount || "regular"),
        seat: p.seat || (p.seatType === "standing" ? "Standing" : "—"),
        seatType: p.seatType || "seat",
        fare: p.fare || 0,
        qrCode: p.qrCode || "—",
      })) : null,
      totalFare: allPassengers.reduce((sum, p) => sum + (p.fare || 0), 0),
      partySize: allPassengers.length,
      status: "Scanned QR — waiting for alighting scan",
      boardingStop: mainPassenger.boardingStop,
      destination: mainPassenger.destination,
      checkinTime: mainPassenger.checkinTime,
      scannedAt: Date.now(),
    };
    
    tickets.unshift(ticketEntry);
    // Keep only last 10 tickets
    if(tickets.length > 10) tickets.length = 10;
    
    localStorage.setItem(SCANNED_TICKETS_KEY, JSON.stringify(tickets));
  } catch(e) {
    console.error("Failed to store scanned ticket:", e);
  }
}

/* ---------- Fake passenger manifest ---------- */
const firstNames = ["Maria","Jose","Ana","Pedro","Rosa","Carlos","Liza","Mark","Grace","Nathan","Erica","Paolo","Divine","Ronnel","Kristine","Allan","Joy","Ferdinand","Angel","Renz"];
const lastNames  = ["Santos","Reyes","Cruz","Bautista","Garcia","Torres","Flores","Ramos","Aquino","Mendoza","Villanueva","Castro","Gonzales","Del Rosario","Pascual"];

// Only Manolo Fortich to Agora route — match driver stops exactly
const destinations = ["Agora"];
const fares = [65];

/* ---------- Shared occupancy state (synced across roles) ---------- */
const OCCUPANCY_STATE_KEY = "commutai-occupancy-state";

function loadOccupancyState(){
  try {
    const stored = localStorage.getItem(OCCUPANCY_STATE_KEY);
    if(stored){
      const state = JSON.parse(stored);
      dashPassengers = state.passengers || dashPassengers;
      dashSeats = state.seats || dashSeats;
      dashStanding = state.standing || dashStanding;
    }
  } catch (_) {}
}

function saveOccupancyState(){
  try {
    const state = {
      passengers: dashPassengers,
      seats: dashSeats,
      standing: dashStanding,
      capacity: DB.capacity,
      standingCapacity: DB.standingCapacity,
      totalCapacity: DB.totalCapacity,
      updatedAt: Date.now()
    };
    localStorage.setItem(OCCUPANCY_STATE_KEY, JSON.stringify(state));
  } catch (_) {}
}

function getRouteDirection(){
  return localStorage.getItem("commutai-route-direction") || "manilo-to-agora";
}

const STOPS_SEQ_MANILO_TO_AGORA = [
  "Manolo Fortich",
  "Dicklum",
  "San Miguel",
  "Lunocan",
  "Alae",
  "Mambatangan",
  "Puerto",
  "Tablon",
  "Cugman",
  "Gusa",
  "Lapasan",
  "Agora",
];

function buildStopsForConductor(){
  const dir = getRouteDirection();
  const seq = dir === "agora-to-manilo" ? [...STOPS_SEQ_MANILO_TO_AGORA].reverse() : STOPS_SEQ_MANILO_TO_AGORA;
  return seq.map((name, i) => {
    const timeBaseMin = 10 + i * 1.2;
    const hours = 2 + Math.floor(timeBaseMin / 60);
    const minutes = Math.floor(timeBaseMin % 60);
    const hh = String(hours).padStart(2, "0");
    const mm = String(minutes).padStart(2, "0");
    return {
      name,
      time: `${hh}:${mm} PM`,
      state: i === 0 ? "done" : i === Math.floor(seq.length / 3) ? "current" : "",
    };
  });
}


function makePassengerQrCode(type = "regular"){
  const prefix = type === "student" ? "STU" : type === "senior" ? "SEN" : type === "pwd" ? "PWD" : "REG";
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for(let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return `CMT-${prefix}-${out}`;
}

function inferPassengerTypeFromCode(code){
  const prefix = (code || "").split("-")[1]?.toUpperCase() || "";
  if(prefix === "STU") return "student";
  if(prefix === "SEN") return "senior";
  if(prefix === "PWD") return "pwd";
  return "regular";
}

function buildManifest(count){
  const list = [];
  for(let i=0;i<count;i++){
    const name = `${firstNames[Math.floor(Math.random()*firstNames.length)]} ${lastNames[Math.floor(Math.random()*lastNames.length)]}`;
    const type = Math.random() < 0.85 ? "regular" : (Math.random() < 0.5 ? "student" : Math.random() < 0.5 ? "senior" : "pwd");
    list.push({
      id: "PSG-" + (1000 + i),
      name,
      destination: destinations[Math.floor(Math.random()*destinations.length)],
      seat: `${Math.floor(Math.random()*25)+1}${["A","B","C","D"][Math.floor(Math.random()*4)]}`,
      fare: fares[Math.floor(Math.random()*fares.length)],
      status: "pending",
      checkinTime: null,
      qrCode: makePassengerQrCode(type),
      discount: type,
    });
  }
  return list;
}

const DB = {
  vehicle: "Bus 014",
  plate: "KRT-2291",
  route: "Manolo Fortich ⇄ Agora",
  location: "Passing Barangay Alae",
  capacity: 25,
  standingCapacity: 10,
  totalCapacity: 35,
  manifest: buildManifest(24),
  stops: buildStopsForConductor(),
};

// Standing counter — tracks how many boarded via "standing" selection
let dashStanding = 0;

// Pre check-in a handful of passengers so the list/dashboard isn't empty at start
DB.manifest.slice(0, 9).forEach((p, i) => {
  p.status = "checked";
  p.boardingStop = DB.stops[0].name;
  const mins = 9 - i;
  p.checkinTime = `2:${String(10 + i * 2).padStart(2,"0")} PM`;
});

let dashPassengers = DB.manifest.filter(p => p.status === "checked").length;
let dashSeats = DB.capacity - dashPassengers;
let dashProgress = 38;

/* ---------- Navigation ---------- */
function goTo(screenName){
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  const target = document.querySelector(`.screen[data-screen="${screenName}"]`);
  if(target){ target.classList.add("active"); target.scrollTop = 0; }
  if(screenName === "passengers") renderPassengerList();
  if(screenName === "tripinfo") renderTimeline();
  if(screenName === "scan") updateScanCurrentStop();
}

function showToast(msg){
  const toast = document.getElementById("toast");
  toast.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${msg}`;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(()=> toast.classList.remove("show"), 2400);
}

document.addEventListener("click", (e)=>{
  const el = e.target.closest("[data-nav]");
  if(!el || el.tagName === "FORM") return;
  e.preventDefault();
  goTo(el.dataset.nav);
  if(el.dataset.toast) showToast(el.dataset.toast);
});

document.addEventListener("submit", (e)=>{
  const form = e.target.closest("form[data-nav]");
  if(!form) return;
  e.preventDefault();
  goTo(form.dataset.nav);
  if(form.dataset.toast) showToast(form.dataset.toast);
});

/* ---------- Dashboard render ---------- */
function renderDashboard(){
  document.getElementById("dash-vehicle").textContent = DB.vehicle;
  document.getElementById("dash-route").textContent = DB.route;
  document.getElementById("dash-location").textContent = DB.location;
  document.getElementById("dash-passengers").textContent = dashPassengers;
  document.getElementById("dash-seats").textContent = dashSeats;
  document.getElementById("dash-progress").style.width = dashProgress + "%";
  document.getElementById("tripinfo-onboard").textContent = dashPassengers;
  // Standing stats
  const standingLeft = Math.max(0, DB.standingCapacity - dashStanding);
  const el_standing = document.getElementById("dash-standing");
  const el_standing_left = document.getElementById("dash-standing-left");
  if(el_standing) el_standing.textContent = dashStanding;
  if(el_standing_left) el_standing_left.textContent = standingLeft;
}

function renderMiniCheckins(){
  const wrap = document.getElementById("mini-checkin-list");
  const recent = DB.manifest.filter(p => p.status === "checked").slice(-4).reverse();
  wrap.innerHTML = recent.map(p => `
    <div class="mini-checkin">
      <div class="mini-checkin-avatar">${initials(p.name)}</div>
      <div class="mini-checkin-body">
        <p class="mini-checkin-name">${p.name}</p>
        <p class="mini-checkin-dest">To ${p.destination} · Seat ${p.seat}</p>
      </div>
      <span class="mini-checkin-time">${p.checkinTime || ""}</span>
    </div>
  `).join("") || `<p style="font-size:12px;color:var(--text-muted);">No check-ins yet.</p>`;
}

function initials(name){
  return name.split(" ").map(n => n[0]).slice(0,2).join("").toUpperCase();
}

/* ---------- Scan QR simulation ---------- */
const scanBtn = document.getElementById("scan-btn");
const scanResult = document.getElementById("scan-result");
const scannerLaser = document.getElementById("scanner-laser");
const scanSuccessBadge = document.getElementById("scan-success-badge");
const scanCurrentStop = document.getElementById("scan-current-stop");
const boardingModePanel = document.getElementById("boarding-mode-panel");
const boardingTypeModal = document.getElementById("boarding-type-modal");
const boardingTypeConfirmBtn = document.getElementById("boarding-type-confirm");
const boardingTypeCancelBtn = document.getElementById("boarding-type-cancel");
const boardingTypeIndividualBtn = document.getElementById("boarding-type-individual");
const boardingTypeGroupBtn = document.getElementById("boarding-type-group");

const scanModeButtons = document.querySelectorAll("[data-scan-mode]");
const discountButtons = document.querySelectorAll("[data-discount]");
const boardingModeButtons = document.querySelectorAll("[data-boarding-mode]");
let scanMode = "board";
let selectedDiscount = "regular";
// Individual is the default boarding type, matching the pre-selected button in the UI.
// Default to individual boarding mode
let scanCategory = "individual";

let scanPassengerType = "regular";
let scanning = false;
let scanTimer = null;
let pendingGroupNames = [];
let pendingGroupCount = 2;
let boardingModeSelected = true;

function updateBoardingModePanelVisibility(){
  if(!boardingModePanel) return;
  boardingModePanel.hidden = scanMode !== "board";
}

function openBoardingTypeModal(){
  if(!boardingTypeModal) return;
  boardingTypeModal.classList.add("show");
}

function closeBoardingTypeModal(){
  if(!boardingTypeModal) return;
  boardingTypeModal.classList.remove("show");
}

function applyBoardingTypeSelection(mode){
  scanCategory = mode;
  boardingModeSelected = true;
  if(boardingTypeIndividualBtn){
    boardingTypeIndividualBtn.classList.toggle("active", mode === "individual");
  }
  if(boardingTypeGroupBtn){
    boardingTypeGroupBtn.classList.toggle("active", mode === "group");
  }
}

function boardingCategorySelected(){
  return !!scanCategory;
}




scanModeButtons.forEach(button => {
  button.addEventListener("click", (e) => {
    e.preventDefault();
    scanModeButtons.forEach(btn => btn.classList.toggle("active", btn === button));
    scanMode = button.dataset.scanMode;
    document.getElementById("scanner-hint").textContent = scanMode === "board"
      ? "Position the passenger's QR ticket inside the frame"
      : "Position the passenger's QR ticket for alighting";
    if(scanTimer){
      clearTimeout(scanTimer);
      scanTimer = null;
    }
    scanning = false;
    updateBoardingModePanelVisibility();
    if(scanMode !== "board"){
      hideGroupFormPanel();
      closeBoardingTypeModal();
    }
    updateScanButtonState();
    if(scannerLaser) scannerLaser.classList.remove("scanning");
    if(scanSuccessBadge) scanSuccessBadge.hidden = true;
    if(scanResult) scanResult.hidden = true;
  });
});


/* ---------- Seat/Standing assignment after board scan ---------- */
let pendingBoardPassenger = null;

function updateScanButtonState(){
  if(!scanBtn) return;
  scanBtn.disabled = false;
  scanBtn.textContent = "Scan";
}


function hideGroupFormPanel(){
  const panel = document.getElementById("group-form-panel");
  if(panel) panel.hidden = true;
}

function showGroupFormPanel(){
  const panel = document.getElementById("group-form-panel");
  const countInput = document.getElementById("group-count");
  const namesInput = document.getElementById("group-names");
  if(panel) panel.hidden = false;
  if(countInput) countInput.value = pendingGroupCount || 2;
  if(namesInput) namesInput.value = pendingGroupNames.join("\n");
}

function getActivePartySize(){
  if(scanCategory === "group") return Math.max(2, pendingGroupCount || 2);
  return 1;
}

function hideSeatAssignPanel(){
  const panel = document.getElementById("seat-assign-panel");
  if(panel) panel.hidden = true;
}

function showSeatAssignPanel(){
  const panel   = document.getElementById("seat-assign-panel");
  const seatBtn = document.getElementById("seat-opt-seat");
  const standBtn = document.getElementById("seat-opt-standing");
  const warning = document.getElementById("seat-assign-warning");
  if(!panel) return;

  // Load current occupancy from shared state
  loadOccupancyState();

  const partySize = getActivePartySize();
  const seatsLeft    = Math.max(0, DB.capacity - dashPassengers);
  const standingLeft = Math.max(0, DB.standingCapacity - dashStanding);

  document.getElementById("seat-opt-seat-count").textContent    = `${seatsLeft} free`;
  document.getElementById("seat-opt-standing-count").textContent = `${standingLeft} spots`;

  seatBtn.disabled  = (seatsLeft < partySize);
  standBtn.disabled = (standingLeft < partySize);

  if(seatsLeft === 0 && standingLeft === 0){
    warning.hidden = false;
    warning.textContent = "Bus is full — no seats or standing spots available.";
    seatBtn.disabled  = true;
    standBtn.disabled = true;
  } else if(seatsLeft < partySize && standingLeft < partySize){
    warning.hidden = false;
    warning.textContent = `Not enough space for ${partySize} passengers in either seating option.`;
  } else if(seatsLeft < partySize){
    warning.hidden = false;
    warning.textContent = `Only ${seatsLeft} seats are available; standing may be needed for the full group.`;
  } else {
    warning.hidden = true;
  }

  panel.hidden = false;

  // Wire buttons (replace any previous listeners by cloning)
  const newSeatBtn  = seatBtn.cloneNode(true);
  const newStandBtn = standBtn.cloneNode(true);
  seatBtn.parentNode.replaceChild(newSeatBtn, seatBtn);
  standBtn.parentNode.replaceChild(newStandBtn, standBtn);

  // Re-read updated counts after clone
  document.getElementById("seat-opt-seat-count").textContent    = `${seatsLeft} free`;
  document.getElementById("seat-opt-standing-count").textContent = `${standingLeft} spots`;
  document.getElementById("seat-opt-seat").disabled  = (seatsLeft === 0);
  document.getElementById("seat-opt-standing").disabled = (standingLeft === 0);

  document.getElementById("seat-opt-seat").addEventListener("click", () => confirmBoardAssignment("seat"));
  document.getElementById("seat-opt-standing").addEventListener("click", () => confirmBoardAssignment("standing"));
}

function assignBoardingToPassenger(passenger, type, partySize = 1){
  if(type === "seat"){
    if(dashSeats < partySize){
      return false;
    }
    passenger.seatType = "seat";
    dashSeats = Math.max(0, dashSeats - partySize);
    return true;
  }

  if(dashStanding + partySize > DB.standingCapacity){
    return false;
  }
  passenger.seatType = "standing";
  passenger.seat = "STD";
  dashStanding += partySize;
  return true;
}

function finalizeBoardingForPassenger(passenger, extraNames = [], type = "seat"){
  if(!passenger) return false;

  const partySize = getActivePartySize();
  passenger.category = scanCategory;
  passenger.discount = scanCategory === "group" ? scanPassengerType : inferPassengerTypeFromCode(passenger.qrCode || "");
  passenger.fare = computeFare(passenger.boardingStop, passenger.destination) * getDiscountMultiplier(passenger.discount);

  if(!assignBoardingToPassenger(passenger, type, partySize)){
    showToast(type === "seat" ? "No seats available" : "No standing spots available");
    return false;
  }

  const passengersToAdd = [passenger];
  const namesForGroup = extraNames.filter(Boolean);
  const fallbackNames = Array.from({ length: Math.max(0, partySize - 1) }, (_, idx) => `Companion ${idx + 1}`);
  const extraPassengers = (namesForGroup.length > 0 ? namesForGroup : fallbackNames).slice(0, Math.max(0, partySize - 1)).map((name, index) => ({
    id: `PSG-${Date.now()}-${index}`,
    name,
    destination: passenger.destination,
    seat: "",
    fare: computeFare(passenger.boardingStop, passenger.destination) * getDiscountMultiplier(scanPassengerType),
    status: "checked",
    checkinTime: new Date().toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" }),
    qrCode: makePassengerQrCode(scanPassengerType),
    discount: scanPassengerType,
    category: "group",
    boardingStop: passenger.boardingStop,
    seatType: "pending"
  }));

  extraPassengers.forEach((entry) => {
    const assigned = assignBoardingToPassenger(entry, type, 1);
    if(assigned){
      passengersToAdd.push(entry);
    }
  });

  passengersToAdd.forEach((entry) => {
    if(entry === passenger){
      DB.manifest = DB.manifest.map((p) => p.id === passenger.id ? { ...p, ...entry } : p);
    } else {
      DB.manifest.push(entry);
    }
  });

  dashPassengers = DB.manifest.filter(p => p.status === "checked").length;
  saveOccupancyState();
  renderDashboard();
  renderMiniCheckins();

  // Store scanned ticket data for passenger side display
  storeScannedTicket(passenger, passengersToAdd);

  pendingBoardPassenger = null;
  pendingGroupNames = [];
  hideSeatAssignPanel();
  hideGroupFormPanel();
  
  // Hide scan result immediately
  if(scanResult) scanResult.hidden = true;

  const label = scanCategory === "group"
    ? `Group boarded — ready to scan next`
    : `Passenger boarded — ready to scan next`;
  showToast(label);
  cleanupScan("Scan next passenger");

  // After a successful boarding, treat all passengers as individual by default
  if(scanMode === "board"){
    scanCategory = "individual";
    pendingGroupNames = [];
    closeBoardingTypeModal();
    hideGroupFormPanel();
    updateScanButtonState();
  }

  return true;
}



function confirmBoardAssignment(type){
  if(!pendingBoardPassenger) return;
  finalizeBoardingForPassenger(pendingBoardPassenger, pendingGroupNames, type);
}

function cleanupScan(label = "Scan another"){
  if(scanTimer){
    clearTimeout(scanTimer);
    scanTimer = null;
  }
  hideSeatAssignPanel();
  hideGroupFormPanel();
  if(scanResult) scanResult.hidden = true;
  if(scanSuccessBadge) scanSuccessBadge.hidden = true;
  if(scanBtn){
    scanBtn.disabled = false;
    scanBtn.textContent = label;
  }
  updateScanButtonState();
  if(scannerLaser){
    scannerLaser.classList.remove("scanning");
  }
  scanning = false;
}

function updateScanCurrentStop(){
  if(scanCurrentStop){
    scanCurrentStop.textContent = `Current stop: ${getCurrentStopName()}`;
  }
}

function startScan(){
  if(scanning) return;
  hideSeatAssignPanel();
  hideGroupFormPanel();
  
  // Hide previous scan result when starting a new scan
  if(scanResult) scanResult.hidden = true;
  
  pendingBoardPassenger = null;

  // Always close boarding type modal if open
  closeBoardingTypeModal();

  scanning = true;
  scanBtn.disabled = true;
  scanBtn.textContent = "Scanning...";
  if(scannerLaser) scannerLaser.classList.add("scanning");
  if(scanSuccessBadge) scanSuccessBadge.hidden = true;
  if(scanTimer) clearTimeout(scanTimer);

  scanTimer = setTimeout(() => {
    try {
      performScan();
    } catch(err) {
      cleanupScan("Scan another");
    }
  }, 3000);
}


discountButtons.forEach(button => {
  button.addEventListener("click", (e) => {
    e.preventDefault();
    discountButtons.forEach(btn => btn.classList.toggle("active", btn === button));
    selectedDiscount = button.dataset.discount;
  });
});

boardingModeButtons.forEach(button => {
  button.addEventListener("click", (e) => {
    e.preventDefault();
    const mode = button.dataset.boardingMode;
    applyBoardingTypeSelection(mode);
    if(scanCategory === "group"){
      showGroupFormPanel();
    } else {
      hideGroupFormPanel();
    }
    updateScanButtonState();
  });
});


const groupFormSubmit = document.getElementById("group-form-submit");
if(groupFormSubmit){
  groupFormSubmit.addEventListener("click", (e) => {
    e.preventDefault();
    const countInput = document.getElementById("group-count");
    const namesInput = document.getElementById("group-names");
    const extraNames = (namesInput?.value || "")
      .split(/\n|,/) 
      .map(name => name.trim())
      .filter(Boolean);
    const requestedCount = Math.max(2, parseInt(countInput?.value || "2", 10));
    pendingGroupCount = requestedCount;
    pendingGroupNames = extraNames.slice(0, Math.max(0, requestedCount - 1));
    if(pendingGroupNames.length === 0){
      pendingGroupNames = Array.from({ length: Math.max(0, requestedCount - 1) }, (_, idx) => `Companion ${idx + 1}`);
    }
    hideGroupFormPanel();
    showToast("Group details confirmed — scanning ticket");
    // Group details are verified: now proceed straight to the QR scan.
    startScan();
  });
}

scanBtn.addEventListener("click", () => {
  startScan();
});

/* ---------- Boarding type modal ---------- */
if(boardingTypeConfirmBtn){
  boardingTypeConfirmBtn.addEventListener("click", (e)=>{
    e.preventDefault();

    // Guard: user must pick Individual/Group first
    if(!scanCategory){
      showToast("Select Individual or Group");
      return;
    }

    closeBoardingTypeModal();

    // Individual: proceed directly to scanning
    if(scanCategory === "individual"){
      hideGroupFormPanel();
      updateScanButtonState();
      startScan();
      return;
    }

    // Group: show the group form, scanning will resume after submit
    if(scanCategory === "group"){
      showGroupFormPanel();
      updateScanButtonState();
      return;
    }
  });
}


if(boardingTypeCancelBtn){
  boardingTypeCancelBtn.addEventListener("click", (e)=>{
    e.preventDefault();
    closeBoardingTypeModal();
    updateScanButtonState();
  });
}

if(boardingTypeIndividualBtn){
  boardingTypeIndividualBtn.addEventListener("click", (e)=>{
    e.preventDefault();
    applyBoardingTypeSelection("individual");
    updateScanButtonState();
  });
}

if(boardingTypeGroupBtn){
  boardingTypeGroupBtn.addEventListener("click", (e)=>{
    e.preventDefault();
    applyBoardingTypeSelection("group");
    updateScanButtonState();
  });
}



function getCurrentStopName(){
  return DB.stops.find(s => s.state === "current")?.name || DB.stops[0].name;
}

function getDiscountMultiplier(discount){
  if(discount === "student") return 0.7;
  if(discount === "pwd") return 0.5;
  return 1.0;
}

function formatDiscountLabel(discount){
  return discount === "student" ? "Student" : discount === "pwd" ? "PWD" : "Regular";
}

function computeFare(boardingStop, destination){
  // Simplified fare model based on the stop sequence for the current direction.
  const routeStops = DB.stops.map(s => s.name);
  const fareTable = routeStops.map((_, i) => {
    return Math.round((i / Math.max(1, routeStops.length - 1)) * 65);
  });

  const boardingIndex = Math.max(0, routeStops.indexOf(boardingStop));
  let destinationIndex = routeStops.indexOf(destination);
  if(destinationIndex === -1) destinationIndex = routeStops.length - 1;

  const boardingFare = fareTable[boardingIndex] || 0;
  const destinationFare = fareTable[destinationIndex] || fareTable[fareTable.length - 1];
  return Math.max(35, destinationFare - boardingFare);
}


updateBoardingModePanelVisibility();
updateScanButtonState();

function performScan(){
  const pendingList  = DB.manifest.filter(p => p.status === "pending");
  const checkedList  = DB.manifest.filter(p => p.status === "checked");
  const alightedList = DB.manifest.filter(p => p.status === "alighted");
  const now = new Date();

  if(scanMode === "board"){
    // Check for generated QR from passenger app
    let generatedQR = null;
    try {
      const stored = localStorage.getItem("commutai-generated-qr");
      if(stored) generatedQR = JSON.parse(stored);
    } catch(e) {
      console.error("Failed to load generated QR", e);
    }

    // If there's a generated QR from passenger, use it
    if(generatedQR && generatedQR.mainPassenger) {
      const passenger = {
        id: generatedQR.id || `PSG-${Date.now()}`,
        name: generatedQR.mainPassenger.name || "Passenger",
        destination: generatedQR.destination || "Agora",
        status: "checked",
        boardingStop: getCurrentStopName(),
        checkinTime: now.toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" }),
        qrCode: generatedQR.qrCode,
        discount: generatedQR.mainPassenger.discount || "regular",
        fare: generatedQR.totalFare || 65,
        seatType: "pending",
        category: generatedQR.mainPassenger.category || "individual",
        groupMembers: generatedQR.groupMembers || null,
      };

      pendingBoardPassenger = passenger;
      
      // Show scan result with passenger details
      showScanResult(passenger, "board-success");
      if(scannerLaser) scannerLaser.classList.remove("scanning");
      if(scanBtn){ scanBtn.textContent = "Select seat or standing"; }
      scanning = false;

      // Keep scan result visible and show seat assignment panel
      showSeatAssignPanel();
      
      showToast("QR scanned successfully");
      return;
    }

    // Fallback to simulation if no generated QR
    const simulateDuplicate = checkedList.length > 0 && Math.random() < 0.2;
    if(simulateDuplicate){
      const passenger = checkedList[Math.floor(Math.random()*checkedList.length)];
      showScanResult(passenger, "duplicate-board");
      
      // Reset scan button state
      if(scannerLaser) scannerLaser.classList.remove("scanning");
      if(scanBtn){ 
        scanBtn.disabled = false;
        scanBtn.textContent = "Scan another";
      }
      scanning = false;
      return;
    }

    if(pendingList.length === 0){
      showToast("All passengers already checked in");
      cleanupScan("Scan another");
      return;
    }

    // Check bus full
    const totalBoarded = dashPassengers;
    if(totalBoarded >= DB.totalCapacity){
      showToast("Bus is full — cannot board more passengers");
      cleanupScan("Scan another");
      return;
    }

    const passenger = pendingList[Math.floor(Math.random()*pendingList.length)];
    passenger.status      = "checked";
    passenger.boardingStop = getCurrentStopName();
    passenger.alightedTime = null;
    passenger.alightFare   = null;
    passenger.checkinTime  = now.toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" });
    passenger.discount = inferPassengerTypeFromCode(passenger.qrCode || "") || "regular";
    pendingBoardPassenger = passenger;

    // Show scan result with passenger details
    showScanResult(passenger, "board-success");
    if(scannerLaser) scannerLaser.classList.remove("scanning");
    if(scanBtn){ scanBtn.textContent = "Select seat or standing"; }
    scanning = false;

    // Keep scan result visible and show seat assignment panel
    showSeatAssignPanel();

    showToast("Passenger ready to board");
    return;
  }

  // Alight mode - also check for generated QR
  let generatedQR = null;
  try {
    const stored = localStorage.getItem("commutai-generated-qr");
    if(stored) generatedQR = JSON.parse(stored);
  } catch(e) {
    console.error("Failed to load generated QR", e);
  }

  if(generatedQR && generatedQR.mainPassenger) {
    const passenger = {
      id: generatedQR.id || `PSG-${Date.now()}`,
      name: generatedQR.mainPassenger.name || "Passenger",
      destination: generatedQR.destination || "Agora",
      status: "alighted",
      boardingStop: generatedQR.boardingStop || getCurrentStopName(),
      alightedTime: now.toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" }),
      discount: generatedQR.mainPassenger.discount || "regular",
      checkinTime: generatedQR.checkinTime || now.toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" }),
      seat: generatedQR.seat || "—",
      seatType: "pending",
      groupMembers: generatedQR.groupMembers || null,
    };

    const baseFare = computeFare(passenger.boardingStop, passenger.destination);
    passenger.alightFare = baseFare * getDiscountMultiplier(passenger.discount);

    dashPassengers = Math.max(0, dashPassengers - 1);
    saveOccupancyState();
    renderDashboard();
    renderMiniCheckins();
    showScanResult(passenger, "alight-success");
    showToast("Passenger alighted — fare due shown");
    
    // Reset scan button state
    if(scannerLaser) scannerLaser.classList.remove("scanning");
    if(scanBtn){ 
      scanBtn.disabled = false;
      scanBtn.textContent = "Scan another";
    }
    scanning = false;
    return;
  }

  // Fallback to simulation
  const simulateDuplicateAlight = alightedList.length > 0 && Math.random() < 0.2;
  const simulateNeverBoarded    = pendingList.length > 0 && Math.random() < 0.15;

  if(simulateDuplicateAlight){
    const passenger = alightedList[Math.floor(Math.random()*alightedList.length)];
    showScanResult(passenger, "duplicate-alight");
    
    // Reset scan button state
    if(scannerLaser) scannerLaser.classList.remove("scanning");
    if(scanBtn){ 
      scanBtn.disabled = false;
      scanBtn.textContent = "Scan another";
    }
    scanning = false;
    return;
  }

  if(simulateNeverBoarded){
    const passenger = pendingList[Math.floor(Math.random()*pendingList.length)];
    showScanResult(passenger, "never-boarded");
    
    // Reset scan button state
    if(scannerLaser) scannerLaser.classList.remove("scanning");
    if(scanBtn){ 
      scanBtn.disabled = false;
      scanBtn.textContent = "Scan another";
    }
    scanning = false;
    return;
  }

  if(checkedList.length === 0){
    showToast("No boarded passengers available to alight");
    cleanupScan("Scan another");
    return;
  }

  const passenger = checkedList[Math.floor(Math.random()*checkedList.length)];
  passenger.status      = "alighted";
  passenger.alightedTime = now.toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" });
  passenger.discount    = passenger.discount || selectedDiscount || "regular";
  const baseFare        = computeFare(passenger.boardingStop, passenger.destination);
  passenger.alightFare  = baseFare * getDiscountMultiplier(passenger.discount);
  passenger.checkinTime = passenger.checkinTime || now.toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" });

  // Release the seat or standing spot
  if(passenger.seatType === "standing"){
    dashStanding = Math.max(0, dashStanding - 1);
  } else {
    dashSeats = Math.min(DB.capacity, dashSeats + 1);
  }

  dashPassengers = DB.manifest.filter(p => p.status === "checked").length;
  
  // Save occupancy state to localStorage for real-time sync
  saveOccupancyState();
  
  renderDashboard();
  renderMiniCheckins();
  showScanResult(passenger, "alight-success");
  showToast("Passenger alighted — fare due shown");
  
  // Reset scan button state
  if(scannerLaser) scannerLaser.classList.remove("scanning");
  if(scanBtn){ 
    scanBtn.disabled = false;
    scanBtn.textContent = "Scan another";
  }
  scanning = false;
}

function setText(id, value){
  const el = document.getElementById(id);
  if(el) el.textContent = value;
}

function setHidden(id, hidden){
  const el = document.getElementById(id);
  if(el) el.hidden = hidden;
}

function showScanResult(passenger, resultType){
  if(scanResult) scanResult.hidden = false;
  const head = document.getElementById("scan-result-head");
  const statusText = document.getElementById("scan-result-status");
  const scanResultBody = document.querySelector(".scan-result-body");

  // Handle group details if present - render first
  if(passenger.groupMembers && passenger.groupMembers.length > 0){
    // Replace scan-result-body with group members list
    if(scanResultBody){
      let groupHTML = `
        <div class="ticket-row"><span>Passengers</span><strong>${passenger.groupMembers.length}</strong></div>
        <div class="ticket-row"><span>Destination</span><strong>${passenger.destination || "—"}</strong></div>
        <div class="ticket-row"><span>Boarding stop</span><strong>${passenger.boardingStop || "—"}</strong></div>
        <div class="ticket-row fare-due-row" id="fare-due-row" ${resultType === "alight-success" ? "" : "hidden"}><span>Fare due</span><strong id="fare-due">₱0.00</strong></div>
        <div class="ticket-row"><span>Status</span><strong>${resultType === "alight-success" ? "Alighted" : "Checked in"}</strong></div>
        <div class="ticket-row"><span>Time</span><strong>${passenger.alightedTime || passenger.checkinTime || "—"}</strong></div>
        <hr style="margin:8px 0; border:none; border-top:1px solid var(--border);">
      `;

      passenger.groupMembers.forEach(member => {
        groupHTML += `
          <div class="ticket-row" style="font-size:12px; margin-top:4px;">
            <span>Person ${member.number}</span>
            <strong>${member.name} · ${member.category}</strong>
          </div>
        `;
      });

      scanResultBody.innerHTML = groupHTML;
      
      // Set fare for groups if alight-success
      if(resultType === "alight-success"){
        setText("fare-due", `₱${passenger.alightFare.toFixed(2)}`);
      }
    }
  } else {
    // Individual passenger - use original logic
    setText("scan-boarding", passenger.boardingStop || "—");
    setText("scan-discount", formatDiscountLabel(passenger.discount || selectedDiscount || "regular"));
    setHidden("fare-due-row", true);
    
    if(resultType === "duplicate-board"){
      if(head) head.classList.add("error");
      if(head?.querySelector("i")) head.querySelector("i").className = "fa-solid fa-triangle-exclamation";
      if(statusText) statusText.textContent = "Duplicate scan rejected";
      setText("scan-status", "Already checked in");
      setText("scan-time", passenger.checkinTime || "—");
    } else if(resultType === "board-success"){
      if(head) head.classList.remove("error");
      if(head?.querySelector("i")) head.querySelector("i").className = "fa-solid fa-circle-check";
      if(statusText) statusText.textContent = "Checked in successfully";
      setText("scan-status", "Checked in");
      setText("scan-time", passenger.checkinTime);
    } else if(resultType === "duplicate-alight"){
      if(head) head.classList.add("error");
      if(head?.querySelector("i")) head.querySelector("i").className = "fa-solid fa-triangle-exclamation";
      if(statusText) statusText.textContent = "Duplicate alight rejected";
      setText("scan-status", "Already alighted");
      setText("scan-time", passenger.alightedTime || passenger.checkinTime || "—");
    } else if(resultType === "never-boarded"){
      if(head) head.classList.add("error");
      if(head?.querySelector("i")) head.querySelector("i").className = "fa-solid fa-triangle-exclamation";
      if(statusText) statusText.textContent = "Ticket not boarded";
      setText("scan-status", "Not boarded");
      setText("scan-time", "—");
    } else if(resultType === "alight-success"){
      if(head) head.classList.remove("error");
      if(head?.querySelector("i")) head.querySelector("i").className = "fa-solid fa-circle-check";
      if(statusText) statusText.textContent = "Fare due calculated";
      setText("scan-status", "Alighted");
      setText("scan-time", passenger.alightedTime);
      setHidden("fare-due-row", false);
      setText("fare-due", `₱${passenger.alightFare.toFixed(2)}`);
    }

    setText("scan-name", passenger.name);
    setText("scan-dest", passenger.destination);
    setText("scan-seat", passenger.seat || "—");
  }

  // Common styling for all result types
  if(scanSuccessBadge) scanSuccessBadge.hidden = true;
  if(resultType === "board-success" || resultType === "alight-success"){
    if(scanSuccessBadge) scanSuccessBadge.hidden = false;
  }

  // Set header styling based on result type
  if(resultType.includes("error") || resultType.includes("duplicate") || resultType === "never-boarded"){
    if(head) head.classList.add("error");
  } else {
    if(head) head.classList.remove("error");
  }
}

/* ---------- Passenger list ---------- */
let currentFilter = "all";
let currentSearch = "";

function renderPassengerList(){
  const wrap = document.getElementById("passenger-list");
  let list = DB.manifest;
  if(currentFilter === "checked") list = list.filter(p => p.status === "checked");
  if(currentFilter === "pending") list = list.filter(p => p.status === "pending");
  if(currentSearch) list = list.filter(p => p.name.toLowerCase().includes(currentSearch.toLowerCase()));

  wrap.innerHTML = list.map(p => `
    <div class="passenger-card">
      <div class="passenger-avatar">${initials(p.name)}</div>
      <div class="passenger-body">
        <p class="passenger-name">${p.name}</p>
        <div class="passenger-meta">
          <span><i class="fa-solid fa-location-dot"></i> ${p.destination}</span>
          <span><i class="fa-solid fa-chair"></i> ${p.seat}</span>
          ${p.checkinTime ? `<span><i class="fa-solid fa-clock"></i> ${p.checkinTime}</span>` : ""}
        </div>
      </div>
      <div class="passenger-right">
        <p class="passenger-fare">₱${p.fare.toFixed(2)}</p>
        <span class="status-badge ${p.status === 'checked' ? 'status-badge--checked' : 'status-badge--pending'}">
          ${p.status === 'checked' ? 'Checked in' : 'Pending'}
        </span>
      </div>
    </div>
  `).join("") || `<p style="text-align:center;font-size:12.5px;color:var(--text-muted);padding:30px 0;">No passengers found.</p>`;
}

document.getElementById("passenger-search").addEventListener("input", (e)=>{
  currentSearch = e.target.value;
  renderPassengerList();
});

document.querySelectorAll(".filter-chip").forEach(chip=>{
  chip.addEventListener("click", ()=>{
    document.querySelectorAll(".filter-chip").forEach(c=>c.classList.remove("active"));
    chip.classList.add("active");
    currentFilter = chip.dataset.filter;
    renderPassengerList();
  });
});

/* ---------- Trip info timeline ---------- */
function renderTripInfoCaption(){
  const captionEl = document.getElementById("tripinfo-progress-caption");
  if(!captionEl) return;
  const currentIndex = DB.stops.findIndex(s => s.state === "current");
  const prevStop = DB.stops[Math.max(0, currentIndex - 1)]?.name || DB.stops[0]?.name || "Departure";
  const nextStop = DB.stops[currentIndex + 1]?.name || DB.stops[DB.stops.length - 1]?.name || "Destination";
  captionEl.textContent = `Passed ${prevStop} · Next stop: ${nextStop}`;
}

function renderTimeline(){
  const wrap = document.getElementById("stop-timeline");
  wrap.innerHTML = DB.stops.map(s => `
    <div class="timeline-item ${s.state}">
      <div class="timeline-dot"></div>
      <div class="timeline-body">
        <strong>${s.name}</strong>
        <span>${s.state === 'current' ? 'Arriving ' + s.time : s.time}</span>
      </div>
    </div>
  `).join("");
  renderTripInfoCaption();
}

/* ---------- Emergency modal ---------- */
const emergencyModal = document.getElementById("emergency-modal");
const emergencySentModal = document.getElementById("emergency-sent-modal");

document.getElementById("emergency-open").addEventListener("click", ()=>{
  emergencyModal.classList.add("show");
});
document.getElementById("emergency-cancel").addEventListener("click", ()=>{
  emergencyModal.classList.remove("show");
});
document.getElementById("emergency-confirm").addEventListener("click", ()=>{
  emergencyModal.classList.remove("show");
  setTimeout(()=> emergencySentModal.classList.add("show"), 320);
});
document.getElementById("emergency-close").addEventListener("click", ()=>{
  emergencySentModal.classList.remove("show");
  showToast("Emergency team notified");
});

/* ---------- Dark mode ---------- */
const darkToggle = document.getElementById("dark-toggle");
darkToggle.addEventListener("change", ()=>{
  const theme = darkToggle.checked ? "dark" : "light";
  document.getElementById("app").dataset.theme = theme;
});

/* ---------- Live dashboard simulation ---------- */
const locationPool = [
  "Passing Barangay Alae", "Approaching Sumilao", "Along Sayre Highway",
  "Passing Libona Crossing", "Nearing Agora Terminal",
];
function tickDashboard(){
  if(Math.random() > 0.7){
    DB.location = locationPool[Math.floor(Math.random()*locationPool.length)];
    document.getElementById("dash-location").textContent = DB.location;
  }
  dashProgress = dashProgress >= 96 ? 96 : dashProgress + 1;
  document.getElementById("dash-progress").style.width = dashProgress + "%";
  document.getElementById("tripinfo-progress").style.width = dashProgress + "%";
  renderTripInfoCaption();
}

/* ---------- Init ---------- */
function init(){
  loadOccupancyState();
  renderDashboard();
  renderMiniCheckins();
  renderTimeline();
  setInterval(tickDashboard, 4000);
  setInterval(loadOccupancyState, 2000); // Sync occupancy every 2s
}
init();
goTo("dashboard");