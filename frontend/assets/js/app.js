import { refreshSession, subscribe, state, applyPreferences } from "./state.js";
import { initPwa } from "./components/pwa.js?v=8";
import { navigate, renderCurrentRoute } from "./router.js?v=8";

document.addEventListener("click", (e) => {
  const link = e.target.closest("a[data-link]");
  if (!link) return;
  const href = link.getAttribute("href");
  if (!href || href.startsWith("http") || href.startsWith("#")) return;
  e.preventDefault();
  navigate(href);
});

window.addEventListener("popstate", () => {
  renderCurrentRoute();
});

subscribe(() => {
  // Keep HUD notifications/title synchronized if needed without breaking arena state
  const badge = document.querySelector("#notif-toggle-btn .notif-count");
  if (badge) {
    if (state.unreadNotifications > 0) {
      badge.textContent = String(state.unreadNotifications);
      badge.style.display = "grid";
    } else {
      badge.style.display = "none";
    }
  }
});

async function boot() {
  applyPreferences(null);
  initPwa();
  await refreshSession();
  await renderCurrentRoute();
}

boot();
