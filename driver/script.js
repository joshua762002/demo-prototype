/* ============================================================
   CommutAI — Driver App
   All data below is 100% simulated in-memory (no backend/API).
   ============================================================ */

/* ---------- Fake data store ---------- */
const DRIVER = { name: "Ricardo Ramos", id: "DRV-00201", bus: "Bus 014", plate: "KRT-2291" };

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

// Driver demo supports both directions by reversing the sequence.
// Direction is persisted so passenger/conductor can render the same direction.
function getRouteDirection(){
  return localStorage.getItem("commutai-route-direction") || "manilo-to-agora";
}
function setRouteDirection(dir){
  localStorage.setItem("commutai-route-direction", dir);
}

function buildStopsFromSequence(seq){
  return seq.map((name, i) => {
    const at = (i === 0) ? 0 : Math.round((i / (seq.length - 1)) * 100);
    return { name, at };
  });
}

let STOPS = (() => {
  const dir = getRouteDirection();
  const seq = dir === "agora-to-manilo" ? [...STOPS_SEQ_MANILO_TO_AGORA].reverse() : STOPS_SEQ_MANILO_TO_AGORA;
  return buildStopsFromSequence(seq);
})();


const firstNames = ["Maria","Jose","Ana","Pedro","Rosa","Carlos","Liza","Mark","Grace","Nathan","Erica","Paolo","Divine","Ronnel","Kristine","Allan","Joy","Ferdinand","Angel","Renz"];
const lastNames = ["Santos","Reyes","Cruz","Bautista","Garcia","Torres","Flores","Ramos","Aquino","Mendoza","Villanueva","Castro","Gonzales","Del Rosario","Pascual"];
const destinations = ["Agora Terminal", "Sumilao", "Libona Crossing"];
const passengerTypes = ["Regular","Regular","Regular","Student","Senior Citizen"];

const WAITING_LOCATIONS = STOPS.map(s => s.name);
const WAITING_REQUESTS_KEY = "commutai-waiting-requests";
const OCCUPANCY_STATE_KEY = "commutai-occupancy-state";

let waitingRequests = [];

function loadOccupancyState(){
  try {
    const stored = localStorage.getItem(OCCUPANCY_STATE_KEY);
    if(stored){
      const state = JSON.parse(stored);
      trip.passengers = state.passengers || trip.passengers;
      trip.seats = state.seats || trip.seats;
      trip.standing = state.standing || trip.standing;
      trip.capacity = state.capacity || trip.capacity;
      trip.standingCapacity = state.standingCapacity || trip.standingCapacity;
      trip.totalCapacity = state.totalCapacity || trip.totalCapacity;
    }
  } catch (_) {}
}

function saveOccupancyState(){
  try {
    const state = {
      passengers: trip.passengers,
      seats: trip.seats,
      standing: trip.standing,
      capacity: trip.capacity,
      standingCapacity: trip.standingCapacity,
      totalCapacity: trip.totalCapacity,
      updatedAt: Date.now()
    };
    localStorage.setItem(OCCUPANCY_STATE_KEY, JSON.stringify(state));
  } catch (_) {}
}

function loadWaitingRequests(){
  try {
    const stored = localStorage.getItem(WAITING_REQUESTS_KEY);
    waitingRequests = stored ? JSON.parse(stored) : [];
  } catch (_) {
    waitingRequests = [];
  }
}

function saveWaitingRequests(){
  localStorage.setItem(WAITING_REQUESTS_KEY, JSON.stringify(waitingRequests));
}

function saveTripState(){
  try {
    const state = {
      status: trip.status,
      progress: trip.progress,
      direction: getRouteDirection()
    };
    localStorage.setItem("commutai-trip-state", JSON.stringify(state));
  } catch (_) {}
}

function renderRouteStops(listId){
  const wrap = document.getElementById(listId);
  if(!wrap) return;
  
  wrap.innerHTML = STOPS.map(s => {
    const isDone = trip.progress > s.at;
    const isCurrent = !isDone && (STOPS.indexOf(s) === 0 || trip.progress >= (STOPS[STOPS.indexOf(s)-1]?.at ?? 0));
    
    // Count waiting passengers at this stop
    const waitingAtStop = waitingRequests.filter(r => 
      r.status === "waiting" && r.stop === s.name
    ).length;
    
    const waitingBadge = waitingAtStop > 0 
      ? `<span class="stop-waiting-badge">${waitingAtStop} waiting</span>` 
      : '<span class="stop-waiting-badge stop-waiting-badge--none">0 waiting</span>';
    
    return `
    <div class="stop-item ${isDone ? 'done' : isCurrent ? 'current' : ''}">
      <div class="stop-dot"></div>
      <div class="stop-body" style="display: flex; justify-content: space-between; align-items: center; width: 100%;">
        <div>
          <strong>${s.name}</strong>
          <span>${s.at}% of route</span>
        </div>
        ${waitingBadge}
      </div>
    </div>`;
  }).join("");
}


function buildManifest(count){
  const list = [];
  for(let i=0;i<count;i++){
    list.push({
      id: "PSG-" + (2000+i),
      name: `${firstNames[Math.floor(Math.random()*firstNames.length)]} ${lastNames[Math.floor(Math.random()*lastNames.length)]}`,
      destination: destinations[Math.floor(Math.random()*destinations.length)],
      type: passengerTypes[Math.floor(Math.random()*passengerTypes.length)],
      status: Math.random() > 0.4 ? "checked" : "pending",
    });
  }
  return list;
}

const DB = {
  manifest: buildManifest(22),
  notifications: [
    { type:"info", icon:"fa-users", title:"Passenger boarding completed", text:"12 passengers boarded at Manolo Fortich Terminal.", time:"8 min ago" },
    { type:"info", icon:"fa-flag-checkered", title:"Trip completed", text:"Your 12:40 PM trip to Cagayan de Oro was completed.", time:"1 hr ago" },
    { type:"warn", icon:"fa-clock", title:"Schedule delay", text:"Next departure delayed by 5 minutes due to terminal congestion.", time:"2 hr ago" },
  ],
  history: [
    { date:"Jul 2, 2026", route:"Manolo Fortich ⇄ Cagayan de Oro", dep:"12:40 PM", arr:"1:35 PM", passengers:38, occupancy:"84%", duration:"55 min", status:"Completed" },
    { date:"Jul 2, 2026", route:"Manolo Fortich ⇄ Cagayan de Oro", dep:"9:15 AM", arr:"10:12 AM", passengers:41, occupancy:"91%", duration:"57 min", status:"Completed" },
    { date:"Jul 1, 2026", route:"Manolo Fortich ⇄ Cagayan de Oro", dep:"3:00 PM", arr:"3:55 PM", passengers:29, occupancy:"83%", duration:"55 min", status:"Completed" },
    { date:"Jun 30, 2026", route:"Manolo Fortich ⇄ Cagayan de Oro", dep:"7:30 AM", arr:"8:24 PM", passengers:35, occupancy:"78%", duration:"54 min", status:"Completed" },
  ],
};

let trip = {
  status: "Waiting", // Waiting | In Transit
  progress: 0,
  seconds: 0,
  distanceTotal: 28.4,
  etaTotalMin: 55,
  passengers: 0,
  seats: 25,
  standing: 0,
  standingCapacity: 10,
  capacity: 25,
  totalCapacity: 35,
  speed: 0,
  traffic: "Light",
  todaysTrips: 2,
};
let sharedPassengerLocation = null;
let tripInterval = null;
let idleNavInterval = null;

function renderWaitingPanel(panelId, listId, countId){
  const listEl = document.getElementById(listId);
  const countEl = document.getElementById(countId);
  if(!listEl || !countEl) return;
  const waiting = waitingRequests.filter(r => r.status === "waiting");
  countEl.textContent = `${waiting.length} waiting`;
  if(waiting.length === 0){
    listEl.innerHTML = `<p class="waiting-empty">No passengers are waiting right now.</p>`;
    return;
  }
  listEl.innerHTML = waiting.map(r => `
    <div class="waiting-item">
      <div class="waiting-item-left">
        <span class="waiting-icon"><i class="fa-solid fa-hand-wave"></i></span>
        <div class="waiting-item-body">
          <p class="waiting-item-name">${r.name}</p>
          <p class="waiting-item-stop">Waiting at ${r.stop}</p>
        </div>
      </div>
    </div>
  `).join("");
}

function renderWaitingPanels(){
  renderWaitingPanel("waiting-panel-dashboard", "waiting-list-dashboard", "waiting-count-dashboard");
  renderWaitingPanel("waiting-panel-active", "waiting-list-active", "waiting-count-active");
  renderRouteStops("dashboard-route-stops-list");
  renderRouteStops("active-route-stops-list");
}


function addWaitingRequest(){
  if(waitingRequests.filter(r => r.status === "waiting").length >= 4) return;
  const name = `${firstNames[Math.floor(Math.random()*firstNames.length)]} ${lastNames[Math.floor(Math.random()*lastNames.length)]}`;
  const stop = WAITING_LOCATIONS[Math.floor(Math.random()*WAITING_LOCATIONS.length)];
  const id = `WRQ-${Math.floor(Math.random()*90000+10000)}`;
  waitingRequests.unshift({ id, name, stop, status: "waiting", requestedAt: Date.now() });
  saveWaitingRequests();
  renderWaitingPanels();
  pushNotification("info", "fa-hand", "Passenger waiting", `${name} is waiting at ${stop}.`);
}

document.addEventListener("click", (e) => {
  const pickup = e.target.closest("[data-pickup]");
  if(!pickup) return;
  e.preventDefault();
  pickupWaitingRequest(pickup.dataset.pickup);
});

function pickupWaitingRequest(id){
  const request = waitingRequests.find(r => r.id === id);
  if(!request) return;
  request.status = "picked";
  waitingRequests = waitingRequests.filter(r => r.status === "waiting");
  renderWaitingPanels();
  showToast(`${request.name} marked picked up`);
  pushNotification("info", "fa-users", "Passenger picked up", `${request.name} was picked up at ${request.stop}.`);
}


/* ---------- Navigation ---------- */
function goTo(screenName){
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  const target = document.querySelector(`.screen[data-screen="${screenName}"]`);
  if(target){ target.classList.add("active"); target.scrollTop = 0; }

  const tabsWithNav = ["dashboard","navigation","notifications","profile"];
  const bottomNav = document.getElementById("bottom-nav");
  bottomNav.style.display = tabsWithNav.includes(screenName) ? "flex" : "none";
  document.querySelectorAll(".nav-item").forEach(item=>{
    item.classList.toggle("active", item.dataset.nav === screenName);
  });

  if(screenName === "passengers") renderPassengerOverview();
  if(screenName === "history") renderHistory();
  if(screenName === "notifications") renderNotifications();
  if(screenName === "navigation") renderStopList();
}

function showToast(msg){
  const toast = document.getElementById("toast");
  toast.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${msg}`;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(()=> toast.classList.remove("show"), 2600);
}

document.addEventListener("click", (e)=>{
  const el = e.target.closest("[data-nav]");
  if(!el || el.tagName === "FORM" || el.disabled) return;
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

/* ---------- Splash → Login ---------- */
window.addEventListener("load", ()=>{
  loadWaitingRequests();
  setTimeout(()=>{ goTo("login"); }, 2200);
});

/* ---------- Dashboard render ---------- */
function loadSharedPassengerLocation(){
  try {
    const stored = localStorage.getItem("commutai-passenger-location");
    sharedPassengerLocation = stored ? JSON.parse(stored) : null;
  } catch (_) {
    sharedPassengerLocation = null;
  }
}

function renderDashboard(){
  document.getElementById("dash-passengers").textContent = trip.passengers;
  document.getElementById("dash-seats").textContent = trip.seats;
  document.getElementById("dash-trips").textContent = trip.todaysTrips;

  // Standing card — real-time
  const standingEl = document.getElementById("dash-standing");
  if(standingEl) standingEl.textContent = trip.standing;

  const pill = document.getElementById("trip-status-pill");
  pill.innerHTML = `<i class="fa-solid fa-circle blink"></i> ${trip.status}`;
  pill.className = "pill" + (trip.status === "In Transit" ? " pill-live" : "");

  const waitingBadge = document.getElementById("waiting-badge-dashboard");
  const waitingName  = document.getElementById("waiting-passenger-name");
  const waitingStop  = document.getElementById("waiting-passenger-stop");
  const waiting = waitingRequests.filter(r => r.status === "waiting");
  waitingBadge.textContent = `${waiting.length} waiting`;

  if(waiting.length > 0){
    waitingName.textContent = `${waiting.length} passenger${waiting.length === 1 ? '' : 's'} waiting`;
    waitingStop.textContent = waiting[0].placeName || waiting[0].stop || "Location pending";
  } else {
    waitingName.textContent = "No waiting passengers";
    waitingStop.textContent = "No active requests";
  }

  const startBtn = document.getElementById("btn-start-trip");
  const endBtn = document.getElementById("btn-end-trip");
  if(trip.status === "In Transit"){
    startBtn.setAttribute("disabled", "true");
    endBtn.removeAttribute("disabled");
    endBtn.removeAttribute("data-toast");
  } else {
    startBtn.removeAttribute("disabled");
    endBtn.setAttribute("disabled", "true");
    endBtn.setAttribute("data-toast", "No active trip to end");
  }
  renderWaitingPanels();
}

/* ---------- Start trip flow ---------- */
document.getElementById("confirm-start-trip").addEventListener("click", ()=>{
  startTrip();
  goTo("activetrip");
  showToast("Trip started");
});
document.getElementById("btn-end-trip").addEventListener("click", ()=>{
  if(trip.status === "In Transit"){ endTrip(); }
});
document.getElementById("btn-end-trip-2").addEventListener("click", ()=>{
  endTrip();
  goTo("dashboard");
});

function startTrip(){
  trip.status = "In Transit";
  trip.progress = 0;
  trip.seconds = 0;
  trip.passengers = 8; // initial boarding
  trip.seats = trip.capacity - trip.passengers;
  trip.standing = 0;
  trip.speed = 0;
  trip.traffic = "Light";
  renderDashboard();
  renderActiveTrip();
  saveTripState();

  clearInterval(tripInterval);
  tripInterval = setInterval(tickTrip, 1000);
  pushNotification("info", "fa-users", "Passenger boarding completed", `${trip.passengers} passengers boarded at ${STOPS[0].name}.`);
}


function endTrip(silentComplete){
  clearInterval(tripInterval);
  const wasProgress = trip.progress;
  const occupancyPct = Math.round((trip.passengers / trip.totalCapacity) * 100);

  // log to trip history
  const now = new Date();
  const depTime = now.toLocaleTimeString("en-PH", { hour:"2-digit", minute:"2-digit" });
  DB.history.unshift({
    date: now.toLocaleDateString("en-PH", { month:"short", day:"numeric", year:"numeric" }),
    route: "Manolo Fortich ⇄ Agora",
    dep: "2:10 PM",

    arr: depTime,
    passengers: trip.passengers,
    occupancy: occupancyPct + "%",
    duration: formatTimer(trip.seconds),
    status: wasProgress >= 100 ? "Completed" : "Ended early",
  });

  trip.todaysTrips += 1;
  trip.status = "Waiting";
  trip.progress = 0;
  trip.passengers = 0;
  trip.seats = trip.capacity;
  trip.standing = 0;
  trip.speed = 0;

  // Toggle route direction for next trip
  const currentDir = getRouteDirection();
  const newDir = currentDir === "manilo-to-agora" ? "agora-to-manilo" : "manilo-to-agora";
  setRouteDirection(newDir);

  // Rebuild stops with new direction
  const seq = newDir === "agora-to-manilo" ? [...STOPS_SEQ_MANILO_TO_AGORA].reverse() : STOPS_SEQ_MANILO_TO_AGORA;
  STOPS = buildStopsFromSequence(seq);

  // Reset stop-fired flags
  STOPS.forEach(s => {
    delete s._fired;
    delete s._passedFired;
  });

  // Clear passed / picked waiting requests from database
  waitingRequests = waitingRequests.filter(r => r.status === "waiting");
  saveWaitingRequests();
  saveTripState();

  renderDashboard();

  if(!silentComplete){
    showToast("Trip ended - Route direction switched");
  }
  pushNotification("info", "fa-flag-checkered", "Trip completed", `Your trip has been marked complete. Next trip: ${newDir === "manilo-to-agora" ? "Manolo Fortich → Agora" : "Agora → Manolo Fortich"}`);
}


/* ---------- Active trip ticking ---------- */
function tickTrip(){
  trip.seconds += 1;
  document.getElementById("trip-timer").textContent = formatTimer(trip.seconds);

  // progress advances ~1.1% per second (~90s full demo trip)
  trip.progress = Math.min(100, trip.progress + (100/90));
  trip.speed = Math.max(0, Math.min(62, trip.speed + (Math.random()>0.5?4:-4)));
  trip.traffic = trip.speed < 20 ? "Heavy" : trip.speed < 38 ? "Moderate" : "Light";

  const distLeft = Math.max(0, trip.distanceTotal * (1 - trip.progress/100));
  const etaLeft = Math.max(0, Math.round(trip.etaTotalMin * (1 - trip.progress/100)));

  // Load real-time occupancy from conductor scans
  loadOccupancyState();

  renderActiveTrip(distLeft, etaLeft);
  renderDashboard();
  renderWaitingPanels();

  // stop-crossing events (approaching)
  const crossed = STOPS.find(s => Math.abs(s.at - trip.progress) < 1.2 && s.at !== 0);
  if(crossed && !crossed._fired){
    crossed._fired = true;
    if(crossed.at < 100){
      pushNotification("info", "fa-location-dot", "Next stop approaching", `Arriving at ${crossed.name} shortly.`);
    }
  }

  // stop-passing events
  let updatedPassed = false;
  const now = Date.now();
  STOPS.forEach(s => {
    if(s.at !== 0 && s.at < 100 && trip.progress > s.at && !s._passedFired){
      s._passedFired = true;
      
      waitingRequests = waitingRequests.map(r => {
        if(r.status === "waiting" && r.stop === s.name){
          updatedPassed = true;
          return { ...r, status: "passed", passedAt: now };
        }
        return r;
      });
      
      if(updatedPassed){
        pushNotification("info", "fa-circle-chevron-right", "Stop passed", `Passed ${s.name}. Waiting passengers have been notified.`);
      }
    }
  });
  
  if(updatedPassed){
    saveWaitingRequests();
  }

  saveTripState();


  if(trip.progress >= 100){
    pushNotification("info", "fa-building-shield", "Terminal arrival", "Bus has arrived at Agora Terminal, Cagayan de Oro.");
    endTrip(true);
    STOPS.forEach(s => s._fired = false);
    goTo("dashboard");
  }
}

function formatTimer(totalSeconds){
  const m = String(Math.floor(totalSeconds/60)).padStart(2,"0");
  const s = String(totalSeconds%60).padStart(2,"0");
  return `${m}:${s}`;
}

function currentStopInfo(){
  let current = STOPS[0], next = STOPS[1];
  for(let i=0;i<STOPS.length-1;i++){
    if(trip.progress >= STOPS[i].at && trip.progress < STOPS[i+1].at){
      current = STOPS[i]; next = STOPS[i+1]; break;
    }
  }
  if(trip.progress >= 100){ current = STOPS[STOPS.length-1]; next = null; }
  return { current, next };
}

function renderActiveTrip(distLeft, etaLeft){
  const { current, next } = currentStopInfo();
  document.getElementById("active-progress").style.width = trip.progress + "%";
  document.getElementById("active-location").textContent = trip.progress >= 100 ? "Arrived" : `Near ${current.name}`;
  document.getElementById("active-nextstop").textContent = next ? `Next: ${next.name}` : "Final stop";
  document.getElementById("active-eta").textContent = (etaLeft ?? Math.round(trip.etaTotalMin*(1-trip.progress/100))) + " min";
  document.getElementById("active-distance").textContent = (distLeft ?? trip.distanceTotal*(1-trip.progress/100)).toFixed(1) + " km";
  document.getElementById("active-speed").textContent = Math.round(trip.speed) + " km/h";
  document.getElementById("active-occupancy").textContent = Math.round((trip.passengers/trip.totalCapacity)*100) + "%";
  document.getElementById("active-passengers").textContent = trip.passengers;
  document.getElementById("active-traffic").textContent = trip.traffic;

  // move bus along active-trip svg path
  const path = document.getElementById("active-path");
  const bus = document.getElementById("active-bus");
  if(path && bus){
    const len = path.getTotalLength();
    const pt = path.getPointAtLength(len * (trip.progress/100));
    bus.setAttribute("cx", pt.x);
    bus.setAttribute("cy", pt.y);
  }
}

/* ---------- Route navigation screen ---------- */
function renderStopList(){
  const wrap = document.getElementById("nav-stop-list");
  wrap.innerHTML = STOPS.map(s => {
    const isDone = trip.progress > s.at;
    const isCurrent = !isDone && (STOPS.indexOf(s) === 0 || trip.progress >= (STOPS[STOPS.indexOf(s)-1]?.at ?? 0));
    
    // Count waiting passengers at this stop
    const waitingAtStop = waitingRequests.filter(r => 
      r.status === "waiting" && r.stop === s.name
    ).length;
    
    const waitingBadge = waitingAtStop > 0 
      ? `<span class="stop-waiting-badge">${waitingAtStop} waiting</span>` 
      : '';
    
    return `
    <div class="stop-item ${isDone ? 'done' : isCurrent ? 'current' : ''}">
      <div class="stop-dot"></div>
      <div class="stop-body">
        <strong>${s.name}</strong>
        <span>${s.at}% of route</span>
        ${waitingBadge}
      </div>
    </div>`;
  }).join("");

  document.getElementById("nav-progress-pct").textContent = Math.round(trip.progress) + "%";
  document.getElementById("nav-progress-bar").style.width = trip.progress + "%";

  const path = document.getElementById("nav-path");
  const bus = document.getElementById("nav-bus");
  if(path && bus){
    const len = path.getTotalLength();
    const pt = path.getPointAtLength(len * (trip.progress/100));
    bus.setAttribute("cx", pt.x);
    bus.setAttribute("cy", pt.y);
  }
}

/* idle animation for nav bus when no trip is active, so the screen isn't static */
let idleProgress = 0;
function tickIdleNav(){
  if(trip.status === "In Transit") return; // real trip data drives it instead
  idleProgress = (idleProgress + 1) % 100;
  const path = document.getElementById("nav-path");
  const bus = document.getElementById("nav-bus");
  if(path && bus && document.querySelector('.screen[data-screen="navigation"]').classList.contains("active")){
    const len = path.getTotalLength();
    const pt = path.getPointAtLength(len * (idleProgress/100));
    bus.setAttribute("cx", pt.x);
    bus.setAttribute("cy", pt.y);
  }
}

/* ---------- Passenger overview ---------- */
let passengerSearch = "";
function renderPassengerOverview(){
  const checkedCount = trip.passengers;
  const seniors = Math.round(checkedCount * 0.14);
  const students = Math.round(checkedCount * 0.27);
  const regular = Math.max(0, checkedCount - seniors - students);

  document.getElementById("ov-total").textContent = trip.totalCapacity;
  document.getElementById("ov-checked").textContent = checkedCount;
  document.getElementById("ov-seats").textContent = trip.seats;
  document.getElementById("ov-occupancy").textContent = Math.round((checkedCount/trip.totalCapacity)*100) + "%";
  document.getElementById("ov-seniors").textContent = seniors;
  document.getElementById("ov-students").textContent = students;
  document.getElementById("ov-regular").textContent = regular;

  renderPassengerList();
}

function renderPassengerList(){
  const wrap = document.getElementById("passenger-list");
  let list = DB.manifest;
  if(passengerSearch){
    list = list.filter(p => p.name.toLowerCase().includes(passengerSearch.toLowerCase()));
  }
  wrap.innerHTML = list.map(p => `
    <div class="passenger-card">
      <div class="passenger-avatar">${p.name.split(" ").map(n=>n[0]).slice(0,2).join("")}</div>
      <div class="passenger-body">
        <p class="passenger-name">${p.name}</p>
        <p class="passenger-meta">${p.type} · To ${p.destination}</p>
      </div>
      <span class="status-badge ${p.status === 'checked' ? 'status-badge--checked' : 'status-badge--pending'}">
        ${p.status === 'checked' ? 'Checked in' : 'Pending'}
      </span>
    </div>
  `).join("") || `<p style="text-align:center;font-size:12.5px;color:var(--text-muted);padding:20px 0;">No passengers found.</p>`;
}
document.getElementById("passenger-search").addEventListener("input", (e)=>{
  passengerSearch = e.target.value;
  renderPassengerList();
});

/* ---------- Notifications ---------- */
function pushNotification(type, icon, title, text){
  DB.notifications.unshift({ type, icon, title, text, time: "Just now" });
  if(DB.notifications.length > 10) DB.notifications.pop();
  refreshNavBadge();
  if(document.querySelector('.screen[data-screen="notifications"]').classList.contains("active")){
    renderNotifications();
  }
  showToast(title);
}
function renderNotifications(){
  const wrap = document.getElementById("notif-list");
  wrap.innerHTML = DB.notifications.map((n,i) => `
    <div class="notif-card" style="animation-delay:${i*50}ms">
      <div class="notif-icon notif-icon--${n.type}"><i class="fa-solid ${n.icon}"></i></div>
      <div class="notif-body">
        <p class="notif-title">${n.title}</p>
        <p class="notif-text">${n.text}</p>
        <span class="notif-time">${n.time}</span>
      </div>
    </div>
  `).join("");
}
function refreshNavBadge(){
  const badge = document.getElementById("nav-badge");
  badge.textContent = DB.notifications.length;
  badge.style.display = DB.notifications.length ? "flex" : "none";
}

const ambientNotifPool = [
  { type:"info", icon:"fa-clock", title:"Schedule reminder", text:"Next scheduled departure is coming up soon." },
];
function maybeAmbientNotification(){
  if(trip.status !== "In Transit" && Math.random() > 0.85){
    const n = ambientNotifPool[Math.floor(Math.random()*ambientNotifPool.length)];
    pushNotification(n.type, n.icon, n.title, n.text);
  }
}

/* ---------- Emergency report ---------- */
const emergencyModal = document.getElementById("emergency-modal");
const emergencySentModal = document.getElementById("emergency-sent-modal");
const emergencyLocations = [
  "Along Sayre Highway, Brgy. Alae, Manolo Fortich",
  "Near Sumilao Junction, Manolo Fortich",
  "Along Libona Crossing, Manolo Fortich",
  "Approaching Agora Terminal, Cagayan de Oro",
];
let pendingEmergencyType = null;

document.querySelectorAll(".emergency-tile").forEach(tile=>{
  tile.addEventListener("click", ()=>{
    pendingEmergencyType = tile.dataset.emergency;
    document.getElementById("emergency-type-label").textContent = pendingEmergencyType.toLowerCase();
    document.getElementById("emergency-detail-type").textContent = pendingEmergencyType;
    document.getElementById("emergency-detail-location").textContent = emergencyLocations[Math.floor(Math.random()*emergencyLocations.length)];
    document.getElementById("emergency-detail-time").textContent = new Date().toLocaleString("en-PH", { hour:"2-digit", minute:"2-digit", month:"short", day:"numeric" });
    document.getElementById("emergency-detail-driver").textContent = DRIVER.name;
    document.getElementById("emergency-detail-bus").textContent = DRIVER.bus;
    emergencyModal.classList.add("show");
  });
});
document.getElementById("emergency-cancel").addEventListener("click", ()=> emergencyModal.classList.remove("show"));
document.getElementById("emergency-confirm").addEventListener("click", ()=>{
  emergencyModal.classList.remove("show");
  setTimeout(()=> emergencySentModal.classList.add("show"), 300);
  pushNotification("danger", "fa-triangle-exclamation", "Emergency reported", `${pendingEmergencyType} reported to Terminal Administrator.`);
});
document.getElementById("emergency-close").addEventListener("click", ()=>{
  emergencySentModal.classList.remove("show");
});

/* ---------- Trip history ---------- */
let historySearch = "";
let historyFilter = "all";
function renderHistory(){
  const wrap = document.getElementById("history-list");
  let list = DB.history;
  if(historySearch) list = list.filter(h => h.route.toLowerCase().includes(historySearch.toLowerCase()));
  if(historyFilter === "today") list = list.filter(h => h.date === DB.history[0]?.date);
  // "week" filter: simplistic — show all (demo dataset only spans a few days)
  wrap.innerHTML = list.map(h => `
    <div class="history-card">
      <div class="history-top">
        <span class="history-route">${h.route}</span>
        <span class="history-status">${h.status}</span>
      </div>
      <div class="history-meta">
        <span><i class="fa-solid fa-calendar"></i> ${h.date}</span>
        <span><i class="fa-solid fa-clock"></i> ${h.dep} – ${h.arr}</span>
      </div>
      <div class="history-stats">
        <span>Passengers <strong>${h.passengers}</strong></span>
        <span>Occupancy <strong>${h.occupancy}</strong></span>
        <span>Duration <strong>${h.duration}</strong></span>
      </div>
    </div>
  `).join("") || `<p style="text-align:center;font-size:12.5px;color:var(--text-muted);padding:20px 0;">No trips found.</p>`;
}
document.getElementById("history-search").addEventListener("input", (e)=>{
  historySearch = e.target.value;
  renderHistory();
});
document.querySelectorAll("[data-hfilter]").forEach(chip=>{
  chip.addEventListener("click", ()=>{
    document.querySelectorAll("[data-hfilter]").forEach(c=>c.classList.remove("active"));
    chip.classList.add("active");
    historyFilter = chip.dataset.hfilter;
    renderHistory();
  });
});

/* ---------- Dark mode ---------- */
const darkToggle = document.getElementById("dark-toggle");
darkToggle.addEventListener("change", ()=>{
  document.getElementById("app").dataset.theme = darkToggle.checked ? "dark" : "light";
});

/* ---------- Font size ---------- */
document.getElementById("font-size-select").addEventListener("change", (e)=>{
  document.documentElement.style.setProperty("--base-font-size", e.target.value + "px");
  showToast("Font size updated");
});

/* ---------- Init ---------- */
function init(){
  loadOccupancyState();
  renderDashboard();
  renderNotifications();
  refreshNavBadge();
  renderStopList();
  document.getElementById("bottom-nav").style.display = "none"; // hidden until dashboard

  setInterval(tickIdleNav, 200);
  setInterval(maybeAmbientNotification, 9000);
  setInterval(addWaitingRequest, 10000);
  setInterval(() => {
    loadWaitingRequests();
    loadOccupancyState(); // Sync occupancy state every 2s
    renderDashboard(); // Refresh dashboard to update "Next waiting passenger"
    renderWaitingPanels();
  }, 2000); // Sync with passenger app every 2s
}
init();
