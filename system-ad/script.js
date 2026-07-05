/* ============================================================
   Fraud Detection & Analysis System
   ============================================================ */

let fraudAlerts = [];
let fraudScores = {};

function calculateFraudScore(user) {
  let score = 0;
  const userId = user.id || user.name;
  
  // Check for duplicate ID submissions
  const discountRequests = getDiscountRequests();
  const userRequests = discountRequests.filter(r => r.name === user.name);
  if(userRequests.length > 1) score += 25; // Multiple submissions
  
  // Check for rapid submissions (within 1 hour)
  const recentRequests = userRequests.filter(r => {
    const diff = Date.now() - r.submittedAt;
    return diff < 3600000; // 1 hour
  });
  if(recentRequests.length > 1) score += 30; // Rapid resubmission
  
  // Check for ID type switching (claimed multiple discount types)
  const uniqueTypes = new Set(userRequests.map(r => r.type));
  if(uniqueTypes.size > 1) score += 40; // Switching ID types
  
  // Check for missing image uploads
  const noImageRequests = userRequests.filter(r => !r.hasImage);
  if(noImageRequests.length > 0 && noImageRequests.length === userRequests.length) {
    score += 20; // Never uploaded image
  }
  
  // Check for rejected submissions followed by resubmission
  const rejectedThenResubmit = userRequests.filter((r, idx) => {
    if(idx === 0) return false;
    const prevRequest = userRequests[idx - 1];
    return prevRequest.status === "Rejected" && r.status !== "Rejected";
  });
  if(rejectedThenResubmit.length > 0) score += 15; // Resubmitting after rejection
  
  fraudScores[userId] = score;
  return score;
}

function generateFraudAlert(user, reason, severity = "medium") {
  const alert = {
    id: `ALERT-${Date.now()}`,
    userId: user.id,
    userName: user.name,
    reason,
    severity, // low, medium, high, critical
    timestamp: Date.now(),
    resolved: false,
    resolvedBy: null,
    action: null,
  };
  
  fraudAlerts.unshift(alert);
  if(fraudAlerts.length > 50) fraudAlerts.pop(); // Keep last 50
  
  return alert;
}

function detectFraudPatterns() {
  const alerts = [];
  const discountRequests = getDiscountRequests();
  
  // Pattern 1: Duplicate submissions with different names but similar patterns
  const requestsByName = {};
  discountRequests.forEach(req => {
    if(!requestsByName[req.type]) requestsByName[req.type] = [];
    requestsByName[req.type].push(req);
  });
  
  // Pattern 2: Rapid bulk submissions
  const timeWindows = {};
  discountRequests.forEach(req => {
    const hour = Math.floor(req.submittedAt / 3600000);
    timeWindows[hour] = (timeWindows[hour] || 0) + 1;
  });
  
  for(const [hour, count] of Object.entries(timeWindows)) {
    if(count > 5) {
      alerts.push({
        pattern: "bulk_submission",
        count,
        severity: "high",
        message: `${count} ID submissions within 1 hour detected`,
      });
    }
  }
  
  // Pattern 3: Impossible travel (same person checking in at multiple locations)
  const busyPassengers = {};
  DB.users.forEach(user => {
    const requests = discountRequests.filter(r => r.name === user.name);
    if(requests.length > 2) {
      busyPassengers[user.name] = requests.length;
    }
  });
  
  return alerts;
}

function analyzeFraudRisk(requests) {
  const analysis = {
    totalRequests: requests.length,
    approved: requests.filter(r => r.status === "Approved").length,
    rejected: requests.filter(r => r.status === "Rejected").length,
    pending: requests.filter(r => r.status === "Pending approval").length,
    withoutImages: requests.filter(r => !r.hasImage).length,
    highRiskUsers: [],
    suspiciousPatterns: [],
  };
  
  // Identify high-risk users
  const userStats = {};
  requests.forEach(req => {
    if(!userStats[req.name]) {
      userStats[req.name] = { count: 0, types: new Set(), rejected: 0 };
    }
    userStats[req.name].count++;
    userStats[req.name].types.add(req.type);
    if(req.status === "Rejected") userStats[req.name].rejected++;
  });
  
  for(const [name, stats] of Object.entries(userStats)) {
    const riskLevel = calculateUserRiskLevel(stats, requests.filter(r => r.name === name));
    if(riskLevel > 50) {
      analysis.highRiskUsers.push({
        name,
        submissions: stats.count,
        idTypes: Array.from(stats.types),
        rejected: stats.rejected,
        riskScore: riskLevel,
      });
    }
  }
  
  // Detect suspicious patterns
  analysis.suspiciousPatterns = detectFraudPatterns();
  
  return analysis;
}

function calculateUserRiskLevel(stats, userRequests) {
  let risk = 0;
  
  // Multiple submissions = higher risk
  if(stats.count > 2) risk += 20;
  if(stats.count > 4) risk += 30;
  
  // Switching ID types = very suspicious
  if(stats.types.size > 1) risk += 40;
  
  // Rejected submissions = concerning
  if(stats.rejected > 0) risk += stats.rejected * 15;
  
  // Missing images = red flag
  const noImageCount = userRequests.filter(r => !r.hasImage).length;
  if(noImageCount > 0) risk += noImageCount * 10;
  
  // Rapid resubmissions
  const sorted = userRequests.sort((a, b) => a.submittedAt - b.submittedAt);
  for(let i = 1; i < sorted.length; i++) {
    const timeDiff = sorted[i].submittedAt - sorted[i-1].submittedAt;
    if(timeDiff < 3600000) { // Less than 1 hour
      risk += 25;
    }
  }
  
  return Math.min(100, risk);
}

function renderFraudDashboard() {
  const discountRequests = getDiscountRequests();
  const analysis = analyzeFraudRisk(discountRequests);
  
  // Update fraud stats
  const fraudStatsEl = document.getElementById("fraud-stats");
  if(fraudStatsEl) {
    fraudStatsEl.innerHTML = `
      <div class="fraud-stat-card">
        <span class="fraud-stat-label">Total Requests</span>
        <strong class="fraud-stat-value">${analysis.totalRequests}</strong>
      </div>
      <div class="fraud-stat-card">
        <span class="fraud-stat-label">High Risk</span>
        <strong class="fraud-stat-value fraud-stat-high">${analysis.highRiskUsers.length}</strong>
      </div>
      <div class="fraud-stat-card">
        <span class="fraud-stat-label">Flagged Patterns</span>
        <strong class="fraud-stat-value fraud-stat-warning">${analysis.suspiciousPatterns.length}</strong>
      </div>
      <div class="fraud-stat-card">
        <span class="fraud-stat-label">No Image Uploads</span>
        <strong class="fraud-stat-value">${analysis.withoutImages}</strong>
      </div>
    `;
  }
  
  // Render high-risk users
  const riskUsersEl = document.getElementById("fraud-high-risk-users");
  if(riskUsersEl) {
    if(analysis.highRiskUsers.length === 0) {
      riskUsersEl.innerHTML = '<p style="color:var(--text-muted); font-size:13px;">No high-risk users detected.</p>';
    } else {
      riskUsersEl.innerHTML = analysis.highRiskUsers.map(user => `
        <div class="fraud-risk-card fraud-risk-card--${getSeverityClass(user.riskScore)}">
          <div class="fraud-risk-header">
            <div>
              <strong>${user.name}</strong>
              <span style="font-size:11px; color:var(--text-muted); display:block; margin-top:2px;">
                ${user.submissions} submissions · ${user.idTypes.join(", ")} · ${user.rejected} rejected
              </span>
            </div>
            <span class="fraud-risk-badge fraud-risk-badge--${getSeverityClass(user.riskScore)}">
              ${user.riskScore}% risk
            </span>
          </div>
          <div style="margin-top:12px; padding-top:12px; border-top:1px solid var(--border-light); display:flex; gap:8px;">
            <button class="btn-outline" data-block-user="${user.name}"><i class="fa-solid fa-ban"></i> Block</button>
            <button class="btn-ghost-block" data-flag-user="${user.name}" style="margin-top:0; width:auto; padding:11px 16px;">
              <i class="fa-solid fa-flag"></i> Flag
            </button>
          </div>
        </div>
      `).join("");
    }
  }
  
  // Render suspicious patterns
  const patternsEl = document.getElementById("fraud-patterns");
  if(patternsEl) {
    if(analysis.suspiciousPatterns.length === 0) {
      patternsEl.innerHTML = '<p style="color:var(--text-muted); font-size:13px;">No suspicious patterns detected.</p>';
    } else {
      patternsEl.innerHTML = analysis.suspiciousPatterns.map(pattern => `
        <div class="fraud-pattern-card fraud-pattern-card--${pattern.severity}">
          <div style="display:flex; align-items:center; gap:8px; margin-bottom:8px;">
            <i class="fa-solid fa-triangle-exclamation" style="color:#FB8C00;"></i>
            <strong>${pattern.message}</strong>
          </div>
          <span style="font-size:11px; color:var(--text-muted);">Pattern: ${pattern.pattern} | Severity: ${pattern.severity}</span>
        </div>
      `).join("");
    }
  }
}

/* ---------- Fake data store ---------- */
const DB = {
  users: [
    { id:"USR-1001", name:"Juan Dela Cruz", email:"juan.delacruz@gmail.com", role:"Passenger", status:"Active" },
    { id:"USR-1002", name:"Maria Santos", email:"maria.santos@gmail.com", role:"Passenger", status:"Active" },
    { id:"USR-1003", name:"Pedro Reyes", email:"pedro.reyes@gmail.com", role:"Staff", status:"Active" },
    { id:"USR-1004", name:"Ana Bautista", email:"ana.bautista@gmail.com", role:"Passenger", status:"Suspended" },
    { id:"USR-1005", name:"Carlos Torres", email:"carlos.torres@gmail.com", role:"Passenger", status:"Active" },
    { id:"USR-1006", name:"Liza Flores", email:"liza.flores@gmail.com", role:"Staff", status:"Active" },
  ],
  drivers: [
    { id:"DRV-201", name:"Ricardo Ramos", license:"N01-23-456789", vehicle:"Bus 014", phone:"0917 234 5678", status:"On Duty" },
  ],
  conductors: [
    { id:"CDR-301", name:"Marites Uy", employeeId:"CDR-00214", vehicle:"Bus 014", phone:"0917 998 1122", status:"On Duty" },
  ],
  vehicles: [
    // Enforced single-bus configuration (System Admin)
    // 25 seats + 10 standing = total capacity 35
    { id:"VHC-403", vehicleNo:"Bus 014", plate:"KRT-2291", driver:"Ricardo Ramos", capacity:25, standingCapacity:10, status:"Active" },
  ],
  routes: [
    // Enforced single route (Manolo Fortich ⇄ Agora)
    { id:"RTE-501", origin:"Manolo Fortich", destination:"Agora", stops:"Dicklum, San Miguel, Lunocan, Alae, Mambatangan, Puerto, Tablon, Cugman, Gusa, Lapasan", distance:"28.4", duration:"55 min" },
  ],

  terminals: [
    { id:"TRM-601", name:"Manolo Fortich Central Terminal", location:"Poblacion, Manolo Fortich", capacity:450, status:"Operational" },
    { id:"TRM-602", name:"Agora Terminal", location:"Cagayan de Oro City", capacity:900, status:"Operational" },
  ],
};

let counters = { users:1007, drivers:205, conductors:304, vehicles:407, routes:505, terminals:605 };

/* ---------- Entity configuration (drives generic CRUD UI) ---------- */
const ENTITY_CONFIG = {
  users: {
    label: "User",
    idPrefix: "USR",
    avatar: e => initials(e.name),
    title: e => e.name,
    subtitle: e => e.email,
    statusKey: "status",
    fields: [ {key:"role", label:"Role"}, {key:"email", label:"Email"} ],
    form: [
      {key:"name", label:"Full name", type:"text"},
      {key:"email", label:"Email", type:"text"},
      {key:"role", label:"Role", type:"select", options:["Passenger","Staff"]},
      {key:"status", label:"Status", type:"select", options:["Active","Suspended"]},
    ],
  },
  drivers: {
    label: "Driver",
    idPrefix: "DRV",
    avatar: e => initials(e.name),
    title: e => e.name,
    subtitle: e => e.license,
    statusKey: "status",
    fields: [ {key:"vehicle", label:"Assigned vehicle"}, {key:"phone", label:"Phone"} ],
    form: [
      {key:"name", label:"Full name", type:"text"},
      {key:"license", label:"License number", type:"text"},
      {key:"vehicle", label:"Assigned vehicle", type:"text"},
      {key:"phone", label:"Phone number", type:"text"},
      {key:"status", label:"Status", type:"select", options:["On Duty","Off Duty"]},
    ],
  },
  conductors: {
    label: "Conductor",
    idPrefix: "CDR",
    avatar: e => initials(e.name),
    title: e => e.name,
    subtitle: e => e.employeeId,
    statusKey: "status",
    fields: [ {key:"vehicle", label:"Assigned vehicle"}, {key:"phone", label:"Phone"} ],
    form: [
      {key:"name", label:"Full name", type:"text"},
      {key:"employeeId", label:"Employee ID", type:"text"},
      {key:"vehicle", label:"Assigned vehicle", type:"text"},
      {key:"phone", label:"Phone number", type:"text"},
      {key:"status", label:"Status", type:"select", options:["On Duty","Off Duty"]},
    ],
  },
  vehicles: {
    label: "Vehicle",
    idPrefix: "VHC",
    avatar: e => "\uf207",
    iconMode: true,
    title: e => e.vehicleNo,
    subtitle: e => e.plate,
    statusKey: "status",
    // Enforced single-bus config: 25 seats + 10 standing
    fields: [
      {key:"driver", label:"Driver"},
      {key:"capacity", label:"Seats"},
      {key:"standingCapacity", label:"Standing spots"},
    ],
    form: [
      {key:"vehicleNo", label:"Vehicle number", type:"text"},
      {key:"plate", label:"Plate number", type:"text"},
      {key:"driver", label:"Driver", type:"text"},
      {key:"capacity", label:"Seats (fixed 25)", type:"text"},
      {key:"standingCapacity", label:"Standing spots (fixed 10)", type:"text"},
      {key:"status", label:"Status", type:"select", options:["Active","Maintenance","Idle"]},
    ],
  },

  routes: {
    label: "Route",
    idPrefix: "RTE",
    avatar: e => "\uf4d7",
    iconMode: true,
    title: e => `${e.origin} → ${e.destination}`,
    subtitle: e => e.stops,
    statusKey: null,
    fields: [ {key:"distance", label:"Distance"}, {key:"duration", label:"Est. time"} ],
    form: [
      {key:"origin", label:"Origin", type:"text"},
      {key:"destination", label:"Destination", type:"text"},
      {key:"stops", label:"Stops (comma-separated)", type:"text"},
      {key:"distance", label:"Distance", type:"text"},
      {key:"duration", label:"Estimated time", type:"text"},
    ],
  },
  terminals: {
    label: "Terminal",
    idPrefix: "TRM",
    avatar: e => "\uf1ad",
    iconMode: true,
    title: e => e.name,
    subtitle: e => e.location,
    statusKey: "status",
    fields: [ {key:"capacity", label:"Passenger capacity"} ],
    form: [
      {key:"name", label:"Terminal name", type:"text"},
      {key:"location", label:"Location", type:"text"},
      {key:"capacity", label:"Passenger capacity", type:"text"},
      {key:"status", label:"Status", type:"select", options:["Operational","Maintenance"]},
    ],
  },
};

function initials(name){ return name.split(" ").map(n=>n[0]).slice(0,2).join("").toUpperCase(); }

function getSeverityClass(riskScore) {
  if(riskScore >= 80) return "critical";
  if(riskScore >= 60) return "high";
  if(riskScore >= 40) return "medium";
  return "low";
}

/* ---------- Navigation ---------- */
function goToView(name){
  document.querySelectorAll(".side-link[data-view]").forEach(b => b.classList.toggle("active", b.dataset.view === name));
  document.querySelectorAll(".view[data-view]").forEach(v => v.classList.toggle("active", v.dataset.view === name));
}
document.querySelectorAll(".side-link[data-view]").forEach(el=>{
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

/* ---------- Sidebar toggle ---------- */
const sidebar = document.getElementById("sidebar");
document.getElementById("sidebar-toggle").addEventListener("click", ()=>{
  if(window.innerWidth <= 860) sidebar.classList.toggle("mobile-open");
  else sidebar.classList.toggle("collapsed");
});

/* ---------- Dark mode ---------- */
function setTheme(dark){
  document.body.dataset.theme = dark ? "dark" : "light";
  document.getElementById("dark-toggle").checked = dark;
}
document.getElementById("dark-toggle").addEventListener("change", (e)=> setTheme(e.target.checked));
document.getElementById("dark-toggle-btn").addEventListener("click", ()=>{
  setTheme(document.body.dataset.theme !== "dark");
});

/* ---------- Live clock ---------- */
function tickClock(){
  const str = new Date().toLocaleTimeString("en-PH", { hour:"2-digit", minute:"2-digit", second:"2-digit", hour12:true });
  document.getElementById("live-clock").textContent = str;
}

/* ---------- KPI + dashboard render ---------- */
let kpi = { users:18204, passengers:16940, drivers:1, vehicles:1, trips:512, revenue:612480 };
function renderKPIs(){
  document.getElementById("kpi-users").textContent = kpi.users.toLocaleString();
  document.getElementById("kpi-passengers").textContent = kpi.passengers.toLocaleString();
  document.getElementById("kpi-drivers").textContent = kpi.drivers;
  document.getElementById("kpi-vehicles").textContent = kpi.vehicles;
  document.getElementById("kpi-trips").textContent = kpi.trips;
  document.getElementById("kpi-revenue").textContent = "₱" + kpi.revenue.toLocaleString();
}
function tickKPIs(){
  // Increment passengers slightly (cumulative system-wide registrations)
  kpi.users += Math.floor(Math.random()*2);
  kpi.passengers += Math.floor(Math.random()*2);
  kpi.revenue += Math.floor(Math.random()*2)*65; // Base fare ₱65
  // Trips for single bus: realistic increment
  if(Math.random() > 0.95 && kpi.trips < 600) kpi.trips += 1;
  renderKPIs();
}

const notifications = [
  { type:"info", icon:"fa-user-plus", title:"New user registered", text:"Ana Bautista created a passenger account.", time:"3 min ago" },
  { type:"warn", icon:"fa-triangle-exclamation", title:"Vehicle flagged", text:"Bus 014 flagged for maintenance review.", time:"14 min ago" },
  { type:"danger", icon:"fa-ban", title:"Account suspended", text:"An account was suspended for policy violation.", time:"27 min ago" },
  { type:"info", icon:"fa-route", title:"Route confirmed", text:"Manolo Fortich ⇄ Cagayan de Oro is the active route in service.", time:"1 hr ago" },
];
function renderNotifications(){
  document.getElementById("notif-list").innerHTML = notifications.map(n => `
    <div class="notif-card">
      <div class="notif-icon notif-icon--${n.type}"><i class="fa-solid ${n.icon}"></i></div>
      <div class="notif-body"><strong>${n.title}</strong><span>${n.text}</span></div>
    </div>
  `).join("");
}

function getDiscountRequests(){
  try { return JSON.parse(localStorage.getItem("commutai-discount-requests") || "[]"); } catch { return []; }
}

function saveDiscountRequests(list){
  localStorage.setItem("commutai-discount-requests", JSON.stringify(list));
}

function getVerificationLabel(type){
  if(type === "student") return "Student";
  if(type === "senior") return "Senior Citizen";
  if(type === "pwd") return "PWD";
  return "General";
}

function renderDiscountRequests(){
  const list = getDiscountRequests();
  const wrap = document.getElementById("discount-requests-list");
  if(wrap){
    if(!list.length){
      wrap.innerHTML = '<p style="color:var(--text-muted); font-size:13px;">No verification requests right now.</p>';
    } else {
      wrap.innerHTML = list.slice(0, 3).map(req => `
        <div class="notif-card" style="margin-bottom:10px;">
          <div class="notif-icon notif-icon--info"><i class="fa-solid fa-id-card"></i></div>
          <div class="notif-body">
            <strong>${req.name} · ${getVerificationLabel(req.type)}</strong>
            <span>Expiry: ${req.expiryDate} · Status: ${req.status}</span>
            <span>${req.hasImage ? `Image: ${req.imageName || "uploaded"}` : "No image uploaded"}</span>
            <div style="display:flex; gap:8px; margin-top:8px;">
              <button class="btn-outline" data-approve-request="${req.id}">Approve</button>
              <button class="btn-ghost-block" data-reject-request="${req.id}" style="margin-top:0; width:auto; padding:11px 16px;">Deny</button>
            </div>
          </div>
        </div>
      `).join("");
    }
  }

  const queueWrap = document.getElementById("verification-list");
  const reviewWrap = document.getElementById("verification-review");
  const countWrap = document.getElementById("verification-count");
  if(countWrap){ countWrap.textContent = `${list.length} ${list.length === 1 ? "request" : "requests"}`; }

  if(queueWrap){
    if(!list.length){
      queueWrap.innerHTML = '<div class="verification-card"><p style="color:var(--text-muted); font-size:13px;">No verification requests queued.</p></div>';
    } else {
      const selected = list.find(req => req.id === selectedVerificationId) || list[0];
      selectedVerificationId = selected ? selected.id : null;
      queueWrap.innerHTML = list.map(req => {
        const statusClass = req.status === "Approved" ? "approved" : req.status === "Rejected" ? "rejected" : "pending";
        return `
          <button class="verification-card ${req.id === selectedVerificationId ? "active" : ""}" data-select-verification="${req.id}">
            <div class="verification-card-head">
              <div>
                <strong class="verification-card-title">${req.name}</strong>
                <span class="verification-card-meta">${getVerificationLabel(req.type)} · ${req.expiryDate}</span>
              </div>
              <span class="verification-badge verification-badge--${statusClass}">${req.status || "Pending approval"}</span>
            </div>
            <div class="verification-card-meta">${req.hasImage ? "ID image uploaded" : "No image uploaded"}</div>
          </button>
        `;
      }).join("");
    }
  }

  if(reviewWrap){
    const selected = list.find(req => req.id === selectedVerificationId) || list[0] || null;
    if(!selected){
      reviewWrap.innerHTML = '<div class="verification-preview"><div class="verification-preview-placeholder">Select a request to review it.</div></div>';
      return;
    }

    reviewWrap.innerHTML = `
      <div class="verification-preview">
        ${selected.imageDataUrl ? `<img src="${selected.imageDataUrl}" alt="${selected.name} ID preview">` : '<div class="verification-preview-placeholder">No uploaded image</div>'}
      </div>
      <div class="verification-detail-list">
        <div class="verification-detail-row"><span>Passenger</span><strong>${selected.name}</strong></div>
        <div class="verification-detail-row"><span>ID type</span><strong>${getVerificationLabel(selected.type)}</strong></div>
        <div class="verification-detail-row"><span>Status</span><strong>${selected.status || "Pending approval"}</strong></div>
        <div class="verification-detail-row"><span>Expiry</span><strong>${selected.expiryDate}</strong></div>
        <div class="verification-detail-row"><span>Image</span><strong>${selected.hasImage ? (selected.imageName || "Uploaded") : "Not provided"}</strong></div>
      </div>
      <div class="verification-actions">
        <button class="btn-outline" data-approve-request="${selected.id}"><i class="fa-solid fa-circle-check"></i> Approve</button>
        <button class="btn-outline" data-reject-request="${selected.id}"><i class="fa-solid fa-circle-xmark"></i> Deny</button>
      </div>
    `;
  }
}

const logLevels = ["info","info","info","warn","error"];
const logMessages = [
  "Auth service processed 14 login requests",
  "GPS sync completed for 64 vehicles",
  "Passenger check-in event received (Bus 014)",
  "High memory usage on tracking worker #2",
  "Failed to reach terminal display CAM-07",
  "Scheduled report generation completed",
  "New route configuration deployed",
];
let logEntries = [];
function pushLog(){
  const level = logLevels[Math.floor(Math.random()*logLevels.length)];
  const msg = logMessages[Math.floor(Math.random()*logMessages.length)];
  const time = new Date().toLocaleTimeString("en-PH", { hour:"2-digit", minute:"2-digit", second:"2-digit", hour12:false });
  logEntries.unshift({ level, msg, time });
  if(logEntries.length > 12) logEntries.pop();
  renderLogs();
}
function renderLogs(){
  const wrap = document.getElementById("log-list");
  if(wrap){
    wrap.innerHTML = logEntries.map(l => `
      <div class="log-item"><span class="log-time">${l.time}</span><span class="log-level log-level--${l.level}">${l.level.toUpperCase()}</span><span>${l.msg}</span></div>
    `).join("");
  }
}

const activity = [
  { type:"", text:"System admin approved 2 new driver applications", time:"Just now" },
  { type:"warn", text:"Bus 014 taken offline for maintenance review", time:"14 min ago" },
  { type:"", text:"Weekly report auto-generated and archived", time:"1 hr ago" },
  { type:"danger", text:"Failed login attempt blocked (5x)", time:"2 hr ago" },
  { type:"", text:"Single-route service confirmed for Manolo Fortich ⇄ Cagayan de Oro", time:"Yesterday" },
];
function renderActivity(){
  document.getElementById("activity-list").innerHTML = activity.map(a => `
    <div class="activity-item ${a.type}">
      <div class="activity-dot"></div>
      <div class="activity-text"><strong>${a.text}</strong><span>${a.time}</span></div>
    </div>
  `).join("");
}

/* ---------- Generic entity grid rendering ---------- */
let searchState = {};
let filterState = { users: "all" };
let selectedVerificationId = null;

function renderGrid(type){
  const cfg = ENTITY_CONFIG[type];
  const wrap = document.getElementById("grid-" + type);
  if(!wrap) return;
  let list = DB[type];

  const query = (searchState[type] || "").toLowerCase();
  if(query){
    list = list.filter(e => JSON.stringify(e).toLowerCase().includes(query));
  }
  if(type === "users" && filterState.users !== "all"){
    list = list.filter(e => e.status === filterState.users);
  }

  wrap.innerHTML = list.map(e => `
    <div class="entity-card">
      <div class="entity-card-top">
        <div class="entity-avatar">${cfg.iconMode ? `<i class="fa-solid ${type==='vehicles'?'fa-bus':type==='routes'?'fa-route':'fa-building-shield'}"></i>` : cfg.avatar(e)}</div>
        <div class="entity-title"><strong>${cfg.title(e)}</strong><span>${cfg.subtitle(e)}</span></div>
        ${cfg.statusKey ? `<span class="entity-status entity-status--${(e[cfg.statusKey]||'').toLowerCase().replace(' ','')}">${e[cfg.statusKey]}</span>` : ""}
      </div>
      <div class="entity-fields">
        ${cfg.fields.map(f => {
          // Enforce fixed seats/standing values for the single-bus configuration.
          // This prevents editing to other capacities in the UI.
          const isSeats = type === "vehicles" && f.key === "capacity";
          const isStanding = type === "vehicles" && f.key === "standingCapacity";
          const value = isSeats ? 25 : isStanding ? 10 : (e[f.key] ?? "—");
          return `<div class="entity-field"><span>${f.label}</span><strong>${value}</strong></div>`;
        }).join("")}
      </div>

      <div class="entity-actions">
        <button class="btn-edit" data-edit="${type}:${e.id}"><i class="fa-solid fa-pen"></i> Edit</button>
        <button class="btn-delete" data-delete="${type}:${e.id}"><i class="fa-solid fa-trash"></i> Delete</button>
      </div>
    </div>
  `).join("") || `<p style="color:var(--text-muted); font-size:13px;">No records found.</p>`;
}

function renderAllGrids(){
  Object.keys(ENTITY_CONFIG).forEach(renderGrid);
}

/* Search bindings */
document.querySelectorAll(".entity-search").forEach(input=>{
  input.addEventListener("input", (e)=>{
    const type = input.dataset.entity;
    searchState[type] = e.target.value;
    renderGrid(type);
  });
});

/* Users status filter */
document.querySelectorAll("#users-filters .filter-chip").forEach(chip=>{
  chip.addEventListener("click", ()=>{
    document.querySelectorAll("#users-filters .filter-chip").forEach(c=>c.classList.remove("active"));
    chip.classList.add("active");
    filterState.users = chip.dataset.filter;
    renderGrid("users");
  });
});

/* ---------- Add / Edit modal ---------- */
const entityModal = document.getElementById("entity-modal");
const modalFields = document.getElementById("modal-fields");
const modalTitle = document.getElementById("modal-title");
const entityForm = document.getElementById("entity-form");
let modalState = { type: null, editingId: null };

function openModal(type, editingId){
  const cfg = ENTITY_CONFIG[type];
  modalState = { type, editingId };
  modalTitle.textContent = (editingId ? "Edit " : "Add ") + cfg.label;

  const record = editingId ? DB[type].find(e => e.id === editingId) : {};
  modalFields.innerHTML = cfg.form.map(f => {
    if(f.type === "select"){
      return `
        <label class="modal-field"><span>${f.label}</span>
          <select name="${f.key}">
            ${f.options.map(o => `<option ${record[f.key]===o?"selected":""}>${o}</option>`).join("")}
          </select>
        </label>`;
    }
    return `
      <label class="modal-field"><span>${f.label}</span>
        <input type="text" name="${f.key}" value="${record[f.key] ?? ""}" placeholder="Enter ${f.label.toLowerCase()}">
      </label>`;
  }).join("");

  entityModal.classList.add("show");
}
function closeModal(){ entityModal.classList.remove("show"); }

document.querySelectorAll("[data-add]").forEach(btn=>{
  btn.addEventListener("click", ()=> openModal(btn.dataset.add, null));
});
document.getElementById("modal-close").addEventListener("click", closeModal);
document.getElementById("modal-cancel").addEventListener("click", closeModal);

document.addEventListener("click", (e)=>{
  const editBtn = e.target.closest("[data-edit]");
  if(editBtn){
    const [type, id] = editBtn.dataset.edit.split(":");
    openModal(type, id);
  }

  const selectBtn = e.target.closest("[data-select-verification]");
  if(selectBtn){
    selectedVerificationId = selectBtn.dataset.selectVerification;
    renderDiscountRequests();
    return;
  }

  const approveBtn = e.target.closest("[data-approve-request]");
  if(approveBtn){
    const requests = getDiscountRequests().map(req => req.id === approveBtn.dataset.approveRequest ? { ...req, status: "Approved" } : req);
    saveDiscountRequests(requests);
    const approved = requests.find(req => req.id === approveBtn.dataset.approveRequest);
    if(approved){
      // Update the passenger verification in localStorage to mark as approved
      const verificationData = {
        type: approved.type,
        expiryDate: approved.expiryDate,
        status: "Approved",
        approvedAt: Date.now(),
      };
      localStorage.setItem("commutai-passenger-verification", JSON.stringify(verificationData));
      
      // Also update the generated QR data if it exists to reflect the new discount
      try {
        const generatedQR = JSON.parse(localStorage.getItem("commutai-generated-qr") || "{}");
        if(generatedQR && generatedQR.mainPassenger){
          const discountLabel = approved.type === "student" ? "Student" : 
                               approved.type === "senior" ? "Senior Citizen" : 
                               approved.type === "pwd" ? "PWD" : "Regular";
          generatedQR.mainPassenger.discount = discountLabel;
          localStorage.setItem("commutai-generated-qr", JSON.stringify(generatedQR));
        }
      } catch(e) {
        console.log("No existing generated QR to update");
      }
    }
    renderDiscountRequests();
    showToast("Verification approved ✓ Passenger discount updated");
  }

  const rejectBtn = e.target.closest("[data-reject-request]");
  if(rejectBtn){
    const requests = getDiscountRequests().map(req => req.id === rejectBtn.dataset.rejectRequest ? { ...req, status: "Rejected" } : req);
    saveDiscountRequests(requests);
    const rejected = requests.find(req => req.id === rejectBtn.dataset.rejectRequest);
    if(rejected){
      // Update the passenger verification to mark as rejected
      const verificationData = {
        type: rejected.type,
        expiryDate: rejected.expiryDate,
        status: "Rejected",
        rejectedAt: Date.now(),
      };
      localStorage.setItem("commutai-passenger-verification", JSON.stringify(verificationData));
    }
    renderDiscountRequests();
    showToast("Verification denied ✗ Passenger notified");
  }

  const blockBtn = e.target.closest("[data-block-user]");
  if(blockBtn){
    const userName = blockBtn.dataset.blockUser;
    const user = DB.users.find(u => u.name === userName);
    if(user){
      user.status = "Suspended";
      renderGrid("users");
      showToast(`${userName} has been blocked`);
      renderFraudDashboard();
    }
    return;
  }

  const flagBtn = e.target.closest("[data-flag-user]");
  if(flagBtn){
    const userName = flagBtn.dataset.flagUser;
    const reason = "High fraud risk score detected - manual review required";
    generateFraudAlert({name: userName}, reason, "high");
    showToast(`${userName} flagged for manual review`);
    renderFraudDashboard();
    return;
  }
});

entityForm.addEventListener("submit", (e)=>{
  e.preventDefault();
  const { type, editingId } = modalState;
  const cfg = ENTITY_CONFIG[type];
  const formData = new FormData(entityForm);
  const record = {};
  cfg.form.forEach(f => record[f.key] = formData.get(f.key));

  if(editingId){
    const idx = DB[type].findIndex(e => e.id === editingId);
    DB[type][idx] = { ...DB[type][idx], ...record };
    showToast(cfg.label + " updated");
  } else {
    counters[type] += 1;
    record.id = `${cfg.idPrefix}-${counters[type]}`;
    DB[type].push(record);
    showToast(cfg.label + " added");
  }
  renderGrid(type);
  closeModal();
});

/* ---------- Delete modal ---------- */
const deleteModal = document.getElementById("delete-modal");
let deleteTarget = null;

document.addEventListener("click", (e)=>{
  const delBtn = e.target.closest("[data-delete]");
  if(delBtn){
    const [type, id] = delBtn.dataset.delete.split(":");
    deleteTarget = { type, id };
    const cfg = ENTITY_CONFIG[type];
    const record = DB[type].find(x => x.id === id);
    document.getElementById("delete-copy").textContent = `This will remove ${cfg.title(record)} from the system. This action cannot be undone.`;
    deleteModal.classList.add("show");
  }
});
document.getElementById("delete-cancel").addEventListener("click", ()=> deleteModal.classList.remove("show"));
document.getElementById("delete-confirm").addEventListener("click", ()=>{
  if(deleteTarget){
    const { type, id } = deleteTarget;
    DB[type] = DB[type].filter(e => e.id !== id);
    renderGrid(type);
    showToast(ENTITY_CONFIG[type].label + " removed");
  }
  deleteModal.classList.remove("show");
});

/* ---------- Reports ---------- */
const reportData = {
  daily:   { title:"Daily Report — July 1, 2026", trips:8, passengers:248, vehicles:1, revenue:"₱16,120" },
  weekly:  { title:"Weekly Report — Jun 25–Jul 1, 2026", trips:54, passengers:1710, vehicles:1, revenue:"₱111,150" },
  monthly: { title:"Monthly Report — June 2026", trips:228, passengers:7332, vehicles:1, revenue:"₱476,580" },
};
function renderReport(kind){
  const r = reportData[kind];
  document.getElementById("report-title").textContent = r.title;
  document.getElementById("report-trips").textContent = r.trips.toLocaleString();
  document.getElementById("report-passengers").textContent = r.passengers.toLocaleString();
  document.getElementById("report-vehicles").textContent = r.vehicles;
  document.getElementById("report-revenue").textContent = r.revenue;
}
document.querySelectorAll("[data-rfilter]").forEach(chip=>{
  chip.addEventListener("click", ()=>{
    document.querySelectorAll("[data-rfilter]").forEach(c=>c.classList.remove("active"));
    chip.classList.add("active");
    renderReport(chip.dataset.rfilter);
  });
});
document.getElementById("btn-pdf").addEventListener("click", ()=> showToast("PDF export generated (simulated)"));
document.getElementById("btn-excel").addEventListener("click", ()=> showToast("Excel export generated (simulated)"));
document.getElementById("btn-print").addEventListener("click", ()=> showToast("Sending to printer (simulated)"));

/* ---------- Charts ---------- */
let chartPassengers, chartTrips, chartVehicles, chartOccupancy;
function initCharts(){
  // Safety check: ensure Chart.js library is loaded
  if(typeof Chart === 'undefined'){
    console.error('Chart.js library not loaded. Charts will not display.');
    return;
  }

  try {
    Chart.defaults.font.family = "Manrope, sans-serif";
    Chart.defaults.color = "#6B7A75";
    const green = "#2E7D32", yellow = "#F9A825", orange = "#FB8C00", danger="#D32F2F", muted="#E4EEE4";

    chartPassengers = new Chart(document.getElementById("chart-passengers"), {
      type: "line",
      data: { labels: ["Wed","Thu","Fri","Sat","Sun","Mon","Tue"],
        datasets: [{ data:[28,31,33,35,32,30,33], borderColor: green, backgroundColor:"rgba(46,125,50,0.12)", fill:true, tension:0.4, pointRadius:3 }] },
      options: { responsive:true, plugins:{legend:{display:false}}, scales:{ y:{grid:{color:"rgba(0,0,0,0.05)"}}, x:{grid:{display:false}} } }
    });

    chartTrips = new Chart(document.getElementById("chart-trips"), {
      type: "bar",
      data: { labels: ["Wed","Thu","Fri","Sat","Sun","Mon","Tue"],
        datasets: [{ data:[440,470,505,560,530,486,512], backgroundColor: yellow, borderRadius:6 }] },
      options: { responsive:true, plugins:{legend:{display:false}}, scales:{ y:{grid:{color:"rgba(0,0,0,0.05)"}}, x:{grid:{display:false}} } }
    });

    chartVehicles = new Chart(document.getElementById("chart-vehicles"), {
      type: "doughnut",
      data: { labels:["Active","Maintenance","Idle"], datasets:[{ data:[1,0,0], backgroundColor:[green, danger, muted], borderWidth:0 }] },
      options: { responsive:true, plugins:{legend:{position:"bottom"}}, cutout:"65%" }
    });

    chartOccupancy = new Chart(document.getElementById("chart-occupancy"), {
      type: "bar",
      data: { labels:["6AM","9AM","12PM","3PM","6PM","9PM"],
        datasets:[{ data:[65,82,91,94,95,74], backgroundColor: orange, borderRadius:6 }] },
      options: { responsive:true, plugins:{legend:{display:false}}, scales:{ y:{grid:{color:"rgba(0,0,0,0.05)"}, max:100}, x:{grid:{display:false}} } }
    });
    
    console.log('System admin charts initialized successfully');
  } catch(err) {
    console.error('Error initializing charts:', err);
  }
}
function tickCharts(){
  if(!chartPassengers || !chartTrips) return; // Safety check
  chartPassengers.data.datasets[0].data[6] = kpi.passengers;
  chartPassengers.update();
  chartTrips.data.datasets[0].data[6] = kpi.trips;
  chartTrips.update();
}

/* ---------- AI Monitoring simulation ---------- */
const aiCanvas = document.getElementById("ai-canvas");
const aiCtx = aiCanvas ? aiCanvas.getContext("2d") : null;
let aiBoxes = [];

function makeBoxes(count){
  const boxes = [];
  for(let i=0;i<count;i++){
    const w = 40 + Math.random()*30;
    const h = 70 + Math.random()*40;
    boxes.push({
      x: Math.random() * (aiCanvas.width - w),
      y: Math.random() * (aiCanvas.height - h) * 0.7 + aiCanvas.height*0.15,
      w, h,
      conf: (0.72 + Math.random()*0.27),
    });
  }
  return boxes;
}

function drawAIFeed(){
  if(!aiCtx) return;
  // background gradient "camera feed"
  const grad = aiCtx.createLinearGradient(0,0,0,aiCanvas.height);
  grad.addColorStop(0, "#16241A");
  grad.addColorStop(1, "#0A140C");
  aiCtx.fillStyle = grad;
  aiCtx.fillRect(0,0,aiCanvas.width, aiCanvas.height);

  // faint grid to suggest a floor / vanishing perspective
  aiCtx.strokeStyle = "rgba(165,214,167,0.08)";
  aiCtx.lineWidth = 1;
  for(let x=0; x<=aiCanvas.width; x+=40){
    aiCtx.beginPath(); aiCtx.moveTo(x,0); aiCtx.lineTo(x,aiCanvas.height); aiCtx.stroke();
  }
  for(let y=0; y<=aiCanvas.height; y+=40){
    aiCtx.beginPath(); aiCtx.moveTo(0,y); aiCtx.lineTo(aiCanvas.width,y); aiCtx.stroke();
  }

  // draw bounding boxes
  aiBoxes.forEach((b,i)=>{
    aiCtx.strokeStyle = "#F9A825";
    aiCtx.lineWidth = 2;
    aiCtx.strokeRect(b.x, b.y, b.w, b.h);
    aiCtx.fillStyle = "rgba(249,168,37,0.85)";
    const label = `person ${Math.round(b.conf*100)}%`;
    aiCtx.font = "11px monospace";
    const tw = aiCtx.measureText(label).width + 8;
    aiCtx.fillRect(b.x, b.y - 16, tw, 16);
    aiCtx.fillStyle = "#0A140C";
    aiCtx.fillText(label, b.x + 4, b.y - 4);
  });

  document.getElementById("ai-detect-count").textContent = `${aiBoxes.length} objects detected`;
}

let aiCount = 0, aiAccuracy = 0, aiConfidence = 0, aiFramerate = 0, aiOccupancy = 0;
function animateCounter(el, target, suffix){
  const current = parseFloat(el.textContent) || 0;
  const next = current + (target - current) * 0.25;
  el.textContent = (Math.abs(target-next) < 0.3 ? target : Math.round(next)) + suffix;
}

function tickAI(){
  const targetCount = 8 + Math.floor(Math.random()*14);
  const targetAccuracy = 91 + Math.random()*7;
  const targetConfidence = 85 + Math.random()*13;
  const targetFramerate = 20 + Math.floor(Math.random()*10);
  const targetOccupancy = Math.min(100, Math.round((targetCount/24)*100));

  aiBoxes = makeBoxes(targetCount);
  drawAIFeed();

  animateCounter(document.getElementById("ai-count"), targetCount, "");
  animateCounter(document.getElementById("ai-accuracy"), Math.round(targetAccuracy), "%");
  animateCounter(document.getElementById("ai-confidence"), Math.round(targetConfidence), "%");
  animateCounter(document.getElementById("ai-framerate"), targetFramerate, " fps");
  animateCounter(document.getElementById("ai-occupancy"), targetOccupancy, "%");
  document.getElementById("ai-fps-tag").textContent = targetFramerate + " FPS";

  const crowdEl = document.getElementById("ai-crowding");
  let level = "Low", cls = "low";
  if(targetOccupancy >= 75){ level = "High"; cls = "high"; }
  else if(targetOccupancy >= 45){ level = "Moderate"; cls = ""; }
  crowdEl.textContent = level;
  crowdEl.className = "ai-metric-value ai-metric-value--tag " + cls;

  // occasionally push a detection log line
  if(Math.random() > 0.5){
    aiLogEntries.unshift({
      time: new Date().toLocaleTimeString("en-PH", { hour:"2-digit", minute:"2-digit", second:"2-digit", hour12:false }),
      level: "info",
      msg: `Detected ${targetCount} passengers · confidence ${Math.round(targetConfidence)}%`,
    });
    if(aiLogEntries.length > 10) aiLogEntries.pop();
    renderAILogs();
  }
}

let aiLogEntries = [];
function renderAILogs(){
  const wrap = document.getElementById("ai-log-list");
  if(!wrap) return;
  wrap.innerHTML = aiLogEntries.map(l => `
    <div class="log-item"><span class="log-time">${l.time}</span><span class="log-level log-level--${l.level}">${l.level.toUpperCase()}</span><span>${l.msg}</span></div>
  `).join("");
}

/* ---------- Init ---------- */
function init(){
  renderKPIs();
  renderNotifications();
  renderDiscountRequests();
  renderActivity();
  renderFraudDashboard(); // Initialize fraud detection
  for(let i=0;i<5;i++) pushLog();
  renderAllGrids();
  renderReport("daily");
  initCharts();
  tickClock();

  setInterval(tickClock, 1000);
  setInterval(tickKPIs, 5000);
  setInterval(pushLog, 4500);
  setInterval(tickCharts, 6000);
  setInterval(tickAI, 2200);
  setInterval(renderFraudDashboard, 10000); // Update fraud dashboard every 10 seconds
  tickAI();
}
init();
