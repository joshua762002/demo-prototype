const AUTH_KEY = 'commutaiCurrentRole';
const PAGE_KEY = 'commutaiLastPage';

// Root (where role-select index.html lives). We anchor to the current origin,
// then append the repo-relative path from the current page.
// This avoids incorrect string concatenation when a role app loads auth.js via ../auth.js.
function getRepoRootIndexUrl() {
  // origin + any relative path segments that lead to the repo root index.html
  // Example:
  // - conductor/index.html -> origin + /index.html
  // - driver/index.html    -> origin + /index.html
  const origin = window.location.origin;
  return origin + '/index.html';
}


function setRole(role) {
  if (!role) return;
  localStorage.setItem(AUTH_KEY, role);
}

function clearAuth() {
  localStorage.removeItem(AUTH_KEY);
  localStorage.removeItem(PAGE_KEY);
}

function getRole() {
  return localStorage.getItem(AUTH_KEY);
}

function getLastPage() {
  return localStorage.getItem(PAGE_KEY);
}

function getRootUrl() {
  return getRepoRootIndexUrl();
}


function detectPageRole() {
  const parts = window.location.pathname.split('/').filter(Boolean);
  if (parts.length >= 2) {
    return parts[parts.length - 2];
  }
  return null;
}

function attachAuthSubmit() {
  // Persist the current role when the user submits a login form inside a role app.
  // We no longer store PAGE_KEY here — the index page no longer uses it for redirects.
  document.addEventListener('submit', (event) => {
    const form = event.target.closest('form.auth-form');
    if (!form) return;
    const role = getRole() || detectPageRole();
    if (role) setRole(role);
  });
}


function attachLogoutHandlers() {
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-logout]');
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    clearAuth();
    if (button.dataset.toast) {
      const toast = document.getElementById('toast');
      if (toast) {
        toast.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${button.dataset.toast}`;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 2400);
      }
    }
    window.location.href = getRootUrl();
  });
}

function attachAuthSync() {
  window.addEventListener('storage', (event) => {
    if (event.key === AUTH_KEY && event.newValue === null) {
      const root = getRootUrl();
      if (!window.location.href.endsWith('index.html')) {
        window.location.href = root;
      }
    }
  });
}

function initAuth() {
  attachAuthSubmit();
  attachLogoutHandlers();
  attachAuthSync();
}

initAuth();
