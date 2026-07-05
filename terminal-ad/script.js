/* ============================================================
   CommutAI — Terminal Administrator Dashboard
   All data is simulated in-memory. No backend/API/database.
   ============================================================ */

/* ---------- Fake data store ---------- */
const DB = {
  vehicles: [
    { no: "Bus 014", plate: "KRT-2291", driver: "R. Ramos", status: "moving", passengers: 33, seats: 2, eta: "12 min", gps: true },
  ],

  schedules: [
    { time: "2:10 PM", route: "Manolo Fortich ⇄ Agora", vehicle: "Bus 014", status: "ontime" },
  ],

  notifications: [
    { type:"info", icon:"fa-bus", title:"Bus 014 arrived", text:"Bus 014 has arrived and is now boarding passengers.", time:"2 min ago" },
    { type:"info", icon:"fa-circle-check", title:"Trip completed", text:"Bus 014's route to Cagayan de Oro was completed.", time:"41 min ago" },
  ],

  zones: [
    { name: "Boarding Zone A", pct: 74 },
    { name: "Boarding Zone B", pct: 88 },
    { name: "Ticketing Area", pct: 45 },
    { name: "Waiting Lounge", pct: 60 },
    { name: "Drop-off Bay", pct: 22 },
  ],

  activity: [
    { type:"", text:"Bus 014 checked in 3 new passengers", time:"Just now" },
    { type:"warn", text:"Zone B occupancy crossed 85%", time:"4 min ago" },
    { type:"", text:"Bus 014 is now departing from Bay 4", time:"11 min ago" },
    { type:"", text:"Daily report auto-generated", time:"1 hr ago" },
  ],
};

let kpi = { vehicles: 1, passengers: 248, occupancy: 94, trips: 8, revenue: 16120 };
let monitor = { count: 184, occupancy: 61, wait: 6 };

/* ---------- Navigation ---------- */
function goToView(name){
  document.querySelectorAll(".side-link[data-view]").forEach(b => b.classList.toggle("active", b.dataset.view === name));
  document.querySelectorAll(".view[data-view]").forEach(v => v.classList.toggle("active", v.dataset.view === name));
}
document.querySelectorAll("[data-view]").forEach(el=>{
  el.addEventListener("click", ()=> goToView(el.dataset.view));
});

/* ---------- Toast ---------- */
function showToast(msg){
  const toast = document.getElementById("toast");
  toast.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${msg}`;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(()=> toast.classList.remove("show"), 2400);
}

/* ---------- Sidebar collapse / mobile toggle ---------- */
const sidebar = document.getElementById("sidebar");
document.getElementById("sidebar-toggle").addEventListener("click", ()=>{
  if(window.innerWidth <= 860){
    sidebar.classList.toggle("mobile-open");
  } else {
    sidebar.classList.toggle("collapsed");
  }
});

/* ---------- Dark mode ---------- */
function setTheme(dark){
  document.body.dataset.theme = dark ? "dark" : "light";
  document.getElementById("dark-toggle").checked = dark;
}
document.getElementById("dark-toggle").addEventListener("change", (e)=> setTheme(e.target.checked));
document.getElementById("dark-toggle-btn").addEventListener("click", ()=>{
  const isDark = document.body.dataset.theme === "dark";
  setTheme(!isDark);
});

/* ---------- Live clock ---------- */
function tickClock(){
  const now = new Date();
  const str = now.toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });
  document.getElementById("live-clock").textContent = str;
  const billboardClock = document.getElementById("billboard-clock");
  if(billboardClock) billboardClock.textContent = str;
}

/* ---------- KPI render ---------- */
function renderKPIs(){
  document.getElementById("kpi-vehicles").textContent = kpi.vehicles;
  document.getElementById("kpi-passengers").textContent = kpi.passengers.toLocaleString();
  document.getElementById("kpi-occupancy").textContent = kpi.occupancy + "%";
  document.getElementById("kpi-trips").textContent = kpi.trips;
  document.getElementById("kpi-revenue").textContent = "₱" + kpi.revenue.toLocaleString();
}

function tickKPIs(){
  // Single bus: max 35 passengers per trip, ~8 trips per day
  // Increment passengers only if not exceeding realistic daily max (~280)
  if(kpi.passengers < 280){
    kpi.passengers += Math.floor(Math.random() * 2);
  }
  kpi.revenue += Math.floor(Math.random() * 2) * 65; // Base fare ₱65
  kpi.occupancy = Math.max(70, Math.min(100, kpi.occupancy + (Math.random() > 0.5 ? 1 : -1)));
  // Trips increment less frequently (1 bus can't do many simultaneous trips)
  if(Math.random() > 0.95 && kpi.trips < 10) kpi.trips += 1;
  renderKPIs();
}

/* ---------- Activity feed ---------- */
function renderActivity(){
  const wrap = document.getElementById("activity-list");
  wrap.innerHTML = DB.activity.map(a => `
    <div class="activity-item ${a.type}">
      <div class="activity-dot"></div>
      <div class="activity-text"><strong>${a.text}</strong><span>${a.time}</span></div>
    </div>
  `).join("");
}

/* ---------- Vehicles ---------- */
let vehicleFilter = "all";
function renderVehicles(){
  const wrap = document.getElementById("vehicle-grid");
  const list = vehicleFilter === "all" ? DB.vehicles : DB.vehicles.filter(v => v.status === vehicleFilter);
  wrap.innerHTML = list.map((v,i) => `
    <div class="vehicle-card">
      <div class="vehicle-card-top">
        <span class="vehicle-no">${v.no}</span>
        <span class="vehicle-status vehicle-status--${v.status}">${capitalize(v.status)}</span>
      </div>
      <p class="vehicle-driver"><i class="fa-solid fa-id-badge"></i> ${v.driver} · ${v.plate}</p>
      <div class="vehicle-stats">
        <div class="vehicle-stat"><span>Passengers</span><strong>${v.passengers}</strong></div>
        <div class="vehicle-stat"><span>Seats Free</span><strong>${v.seats}</strong></div>
        <div class="vehicle-stat"><span>ETA</span><strong>${v.eta}</strong></div>
        <div class="vehicle-stat"><span>Capacity</span><strong>${v.passengers + v.seats}</strong></div>
      </div>
      <div class="vehicle-gps">
        <span><span class="gps-dot" style="background:${v.gps ? 'var(--success)' : 'var(--text-muted)'}"></span>${v.gps ? 'GPS active' : 'GPS offline'}</span>
        <span>${v.status === 'moving' ? Math.floor(Math.random()*20)+25 + ' km/h' : ''}</span>
      </div>
      ${v.status === 'moving' ? `<div class="vehicle-move"><div class="vehicle-move-fill" style="width:${(v.passengers/(v.passengers+v.seats)*100).toFixed(0)}%"></div></div>` : ''}
    </div>
  `).join("") || `<p style="color:var(--text-muted);font-size:13px;">No vehicles match this filter.</p>`;
}
function capitalize(s){ return s.charAt(0).toUpperCase() + s.slice(1); }

document.querySelectorAll("[data-vfilter]").forEach(chip=>{
  chip.addEventListener("click", ()=>{
    document.querySelectorAll("[data-vfilter]").forEach(c=>c.classList.remove("active"));
    chip.classList.add("active");
    vehicleFilter = chip.dataset.vfilter;
    renderVehicles();
  });
});

function tickVehicles(){
  DB.vehicles.forEach(v=>{
    if(v.status === "moving" || v.status === "boarding"){
      if(Math.random() > 0.6 && v.seats > 0){ v.seats--; v.passengers++; }
      else if(Math.random() > 0.85 && v.passengers > 0){ v.seats++; v.passengers--; }
    }
  });
  renderVehicles();
}

/* ---------- Terminal display billboard ---------- */
function renderBillboard(){
  const wrap = document.getElementById("billboard-body");
  wrap.innerHTML = DB.vehicles.slice(0,6).map(v => `
    <tr>
      <td>${v.no}</td>
      <td>${v.status === 'idle' ? '—' : 'Cagayan de Oro'}</td>
      <td>${v.eta}</td>
      <td>${v.seats}</td>
      <td><span class="billboard-status billboard-status--${v.status === 'moving' ? 'ontime' : v.status === 'boarding' ? 'boarding' : 'delayed'}">
        ${v.status === 'moving' ? 'On Time' : v.status === 'boarding' ? 'Boarding' : 'Idle'}
      </span></td>
    </tr>
  `).join("");
}

const announcements = [
  "Route Manolo Fortich ⇄ Agora has an added trip at 5:30 PM today.",
  "Please keep the boarding area clear for arriving passengers.",
  "Bus 014 is now boarding at Gate 1.",
  "Terminal information desk is located near Gate 2.",
];
function rotateAnnouncement(){
  const el = document.getElementById("billboard-announcement");
  if(el) el.textContent = announcements[Math.floor(Math.random()*announcements.length)];
}

const weatherPool = [
  { icon:"fa-cloud-sun", text:"29°C Partly cloudy" },
  { icon:"fa-sun", text:"32°C Sunny" },
  { icon:"fa-cloud-showers-heavy", text:"25°C Light rain" },
];
function rotateBillboardWeather(){
  const el = document.getElementById("billboard-weather");
  if(!el) return;
  const w = weatherPool[Math.floor(Math.random()*weatherPool.length)];
  el.innerHTML = `<i class="fa-solid ${w.icon}"></i> ${w.text}`;
}

/* ---------- Passenger monitoring ---------- */
function renderMonitoring(){
  document.getElementById("mon-count").textContent = monitor.count;
  document.getElementById("mon-occupancy").textContent = monitor.occupancy + "%";
  document.getElementById("mon-occupancy-bar").style.width = monitor.occupancy + "%";
  document.getElementById("mon-wait").textContent = monitor.wait + " min";

  const crowdEl = document.getElementById("mon-crowd");
  let level = "Low", cls = "low";
  if(monitor.occupancy >= 80){ level = "High"; cls = "high"; }
  else if(monitor.occupancy >= 55){ level = "Moderate"; cls = ""; }
  crowdEl.textContent = level;
  crowdEl.className = "monitor-tag " + cls;
}

function renderZones(){
  const wrap = document.getElementById("zone-list");
  wrap.innerHTML = DB.zones.map(z => `
    <div class="zone-row">
      <span class="zone-name">${z.name}</span>
      <div class="zone-bar"><div class="zone-bar-fill" style="width:${z.pct}%"></div></div>
      <span class="zone-pct">${z.pct}%</span>
    </div>
  `).join("");
}

function tickMonitoring(){
  monitor.count = Math.max(60, Math.min(400, monitor.count + Math.floor(Math.random()*20 - 9)));
  monitor.occupancy = Math.max(20, Math.min(97, monitor.occupancy + Math.floor(Math.random()*7 - 3)));
  monitor.wait = Math.max(2, Math.min(18, monitor.wait + (Math.random() > 0.5 ? 1 : -1)));
  DB.zones.forEach(z => z.pct = Math.max(10, Math.min(98, z.pct + Math.floor(Math.random()*11 - 5))));
  renderMonitoring();
  renderZones();
}

/* ---------- Schedules ---------- */
function renderSchedules(){
  const wrap = document.getElementById("schedule-list");
  wrap.innerHTML = DB.schedules.map(s => `
    <div class="schedule-card">
      <span class="schedule-time">${s.time}</span>
      <div class="schedule-route"><strong>${s.route}</strong><span>Assigned vehicle below</span></div>
      <span class="schedule-vehicle">${s.vehicle}</span>
      <span class="billboard-status billboard-status--${s.status === 'ontime' ? 'ontime' : s.status === 'boarding' ? 'boarding' : 'delayed'} schedule-status">
        ${capitalize(s.status === 'ontime' ? 'On time' : s.status)}
      </span>
    </div>
  `).join("");
}

/* ---------- Reports ---------- */
const reportData = {
  daily:   { title: "Daily Report — July 1, 2026",  trips: 8, passengers: 248,  occupancy: "94%", revenue: "₱16,120" },
  weekly:  { title: "Weekly Report — Jun 25–Jul 1, 2026", trips: 54, passengers: 1710, occupancy: "91%", revenue: "₱111,150" },
  monthly: { title: "Monthly Report — June 2026",   trips: 228, passengers: 7332, occupancy: "92%", revenue: "₱476,580" },
};
function renderReport(kind){
  const r = reportData[kind];
  document.getElementById("report-title").textContent = r.title;
  document.getElementById("report-trips").textContent = r.trips.toLocaleString();
  document.getElementById("report-passengers").textContent = r.passengers.toLocaleString();
  document.getElementById("report-occupancy").textContent = r.occupancy;
  document.getElementById("report-revenue").textContent = r.revenue;
}
document.querySelectorAll("[data-rfilter]").forEach(chip=>{
  chip.addEventListener("click", ()=>{
    document.querySelectorAll("[data-rfilter]").forEach(c=>c.classList.remove("active"));
    chip.classList.add("active");
    renderReport(chip.dataset.rfilter);
  });
});
document.getElementById("btn-download").addEventListener("click", ()=> showToast("Report downloaded (simulated)"));
document.getElementById("btn-export").addEventListener("click", ()=> showToast("Exported to CSV (simulated)"));
document.getElementById("btn-print").addEventListener("click", ()=> showToast("Sending to printer (simulated)"));

/* ---------- Notifications ---------- */
function renderNotifications(){
  const wrap = document.getElementById("notif-list");
  wrap.innerHTML = DB.notifications.map(n => `
    <div class="notif-card">
      <div class="notif-icon notif-icon--${n.type}"><i class="fa-solid ${n.icon}"></i></div>
      <div class="notif-body"><strong>${n.title}</strong><span>${n.text}</span></div>
      <span class="notif-time">${n.time}</span>
    </div>
  `).join("");
  document.getElementById("side-badge").textContent = DB.notifications.length;
}

/* ---------- Charts ---------- */
let chartTrend, chartOccupancy, chartArrivals;
function initCharts(){
  // Safety check: ensure Chart.js library is loaded
  if(typeof Chart === 'undefined'){
    console.error('Chart.js library not loaded. Charts will not display.');
    return;
  }

  try {
    const style = getComputedStyle(document.documentElement);
    const green = "#2E7D32", yellow = "#F9A825", orange = "#FB8C00", lightGreen = "#A5D6A7";

    Chart.defaults.font.family = "Manrope, sans-serif";
    Chart.defaults.color = "#6B7A75";

    chartTrend = new Chart(document.getElementById("chart-passenger-trend"), {
      type: "line",
      data: {
        labels: ["Wed","Thu","Fri","Sat","Sun","Mon","Tue"],
        datasets: [{
          label: "Passengers",
          data: [224, 238, 256, 271, 262, 241, 248],
          borderColor: green,
          backgroundColor: "rgba(46,125,50,0.12)",
          fill: true,
          tension: 0.4,
          pointRadius: 4,
          pointBackgroundColor: green,
        }]
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: false, grid: { color: "rgba(0,0,0,0.05)" } }, x: { grid: { display: false } } }
      }
    });

    chartOccupancy = new Chart(document.getElementById("chart-occupancy"), {
      type: "doughnut",
      data: {
        labels: ["Occupied", "Free"],
        datasets: [{ data: [94, 6], backgroundColor: [green, "#E4EEE4"], borderWidth: 0 }]
      },
      options: { responsive: true, plugins: { legend: { position: "bottom" } }, cutout: "68%" }
    });

    chartArrivals = new Chart(document.getElementById("chart-arrivals"), {
      type: "bar",
      data: {
        labels: ["6AM","8AM","10AM","12PM","2PM","4PM","6PM"],
        datasets: [{ label: "Arrivals", data: [8, 14, 11, 17, 20, 15, 9], backgroundColor: yellow, borderRadius: 6 }]
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: { y: { grid: { color: "rgba(0,0,0,0.05)" } }, x: { grid: { display: false } } }
      }
    });
    
    console.log('Terminal admin charts initialized successfully');
  } catch(err) {
    console.error('Error initializing terminal charts:', err);
  }
}

function tickCharts(){
  if(!chartTrend || !chartOccupancy || !chartArrivals) return; // Safety check
  
  // passenger trend: nudge last value
  const trendData = chartTrend.data.datasets[0].data;
  trendData[trendData.length - 1] = kpi.passengers;
  chartTrend.update();

  // occupancy donut
  chartOccupancy.data.datasets[0].data = [kpi.occupancy, 100 - kpi.occupancy];
  chartOccupancy.update();

  // arrivals: random small nudge
  const arrData = chartArrivals.data.datasets[0].data;
  const idx = Math.floor(Math.random() * arrData.length);
  arrData[idx] = Math.max(2, arrData[idx] + Math.floor(Math.random()*3 - 1));
  chartArrivals.update();
}

/* ---------- Init ---------- */
function init(){
  renderKPIs();
  renderActivity();
  renderVehicles();
  renderBillboard();
  renderMonitoring();
  renderZones();
  renderSchedules();
  renderReport("daily");
  renderNotifications();
  initCharts();
  tickClock();

  setInterval(tickClock, 1000);
  setInterval(tickKPIs, 5000);
  setInterval(tickVehicles, 4000);
  setInterval(renderBillboard, 4000);
  setInterval(rotateAnnouncement, 8000);
  setInterval(rotateBillboardWeather, 12000);
  setInterval(tickMonitoring, 3500);
  setInterval(tickCharts, 6000);
}
init();
