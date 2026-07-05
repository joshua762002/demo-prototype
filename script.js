const buttons = document.querySelectorAll('.role-card');

// Always clear any stored session when landing on the role-select page.
// This lets the user freely pick any role every time.
// Each role app's logout already calls clearAuth() and redirects here,
// so this is the correct place to reset state.
localStorage.removeItem('commutaiCurrentRole');
localStorage.removeItem('commutaiLastPage');

function toAbsUrl(relative) {
  try {
    return new URL(relative, window.location.href).toString();
  } catch {
    return relative;
  }
}

buttons.forEach((button) => {
  button.addEventListener('click', () => {
    const target = button.dataset.target; // e.g. "conductor/index.html"
    const role   = button.dataset.role;

    if (role)   localStorage.setItem('commutaiCurrentRole', role);
    if (target) window.location.href = toAbsUrl(target);
  });
});
