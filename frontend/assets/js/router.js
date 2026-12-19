import { state } from "./state.js";
import { renderLanding, cleanupLanding } from "./pages/landing.js";
import { renderLogin, renderRegister } from "./pages/auth.js";
import { renderDashboard, cleanupDashboard } from "./pages/dashboard.js";
import { renderWorldsMap, renderWorldDetails, renderLevelDetails } from "./pages/worlds.js";
import { renderArena, cleanupArena } from "./pages/arena.js";
import { renderShop } from "./pages/shop.js";
import { renderInventory } from "./pages/inventory.js";
import { renderProfile } from "./pages/profile.js";
import { renderAchievements } from "./pages/achievements.js";
import { renderQuests } from "./pages/quests.js";
import { renderLeaderboard } from "./pages/leaderboard.js";
import { renderSettings } from "./pages/settings.js";
import { renderAdmin } from "./pages/admin.js";
import { renderPublicShell, bindShellEvents } from "./components/nav.js";

const AUTH_REQUIRED = [
  "/dashboard",
  "/inventory",
  "/profile",
  "/achievements",
  "/quests",
  "/settings",
];

function resolveRouteGroup(path) {
  if (path === "/") return "landing";
  if (path === "/dashboard") return "dashboard";
  if (path.startsWith("/worlds") || path.startsWith("/levels")) return "worlds";
  if (path.startsWith("/arena")) return "arena";
  if (path === "/shop" || path === "/inventory") return "shop";
  if (path === "/leaderboard" || path.startsWith("/profile") || path.startsWith("/u/") || path === "/achievements" || path === "/quests") return "social";
  return "default";
}

export function navigate(path) {
  if (path !== window.location.pathname) {
    window.history.pushState({}, "", path);
  }
  state.currentPath = path;
  renderCurrentRoute();
  window.scrollTo({ top: 0, behavior: "instant" });
}

export async function renderCurrentRoute() {
  cleanupArena();
  cleanupLanding();
  cleanupDashboard();
  if (window.gsap) {
    try {
      window.gsap.killTweensOf("#app *");
    } catch { /* ignore */ }
  }

  const root = document.getElementById("app");
  if (!root) return;

  const path = window.location.pathname || "/";
  state.currentPath = path;
  document.body.setAttribute("data-route-group", resolveRouteGroup(path));

  const needsAuth =
    AUTH_REQUIRED.includes(path) ||
    path.startsWith("/levels/") ||
    path.startsWith("/arena/");

  if (needsAuth && !state.user) {
    navigate("/login");
    return;
  }

  if ((path === "/login" || path === "/register") && state.user) {
    navigate("/dashboard");
    return;
  }

  if (path === "/") {
    await renderLanding(root, navigate);
  } else if (path === "/login") {
    renderLogin(root, navigate);
  } else if (path === "/register") {
    renderRegister(root, navigate);
  } else if (path === "/dashboard") {
    await renderDashboard(root, navigate);
  } else if (path === "/worlds") {
    await renderWorldsMap(root);
  } else if (/^\/worlds\/(\d+)$/.test(path)) {
    const [, wid] = path.match(/^\/worlds\/(\d+)$/);
    await renderWorldDetails(root, Number(wid));
  } else if (/^\/levels\/(\d+)$/.test(path)) {
    const [, lid] = path.match(/^\/levels\/(\d+)$/);
    await renderLevelDetails(root, Number(lid));
  } else if (/^\/arena\/(\d+)$/.test(path)) {
    const [, lid] = path.match(/^\/arena\/(\d+)$/);
    await renderArena(root, Number(lid), navigate);
  } else if (path === "/shop") {
    await renderShop(root);
  } else if (path === "/inventory") {
    await renderInventory(root);
  } else if (path === "/profile") {
    await renderProfile(root, null);
  } else if (/^\/u\/([a-zA-Z0-9_]+)$/.test(path)) {
    const [, uname] = path.match(/^\/u\/([a-zA-Z0-9_]+)$/);
    await renderProfile(root, uname);
  } else if (path === "/achievements") {
    await renderAchievements(root);
  } else if (path === "/quests") {
    await renderQuests(root);
  } else if (path === "/leaderboard") {
    await renderLeaderboard(root);
  } else if (path === "/settings") {
    await renderSettings(root, navigate);
  } else if (path === "/admin") {
    await renderAdmin(root, navigate);
  } else {
    root.innerHTML = renderPublicShell("404", `
      <div class="auth-wrap">
        <div class="auth-card" style="text-align:center;">
          <h1 style="font-size:3rem;margin-bottom:8px;color:var(--cyan);">404</h1>
          <p style="color:var(--text-secondary);margin-bottom:22px;">Страница не найдена.</p>
          <a href="/" data-link class="btn btn-primary">На главную</a>
        </div>
      </div>
    `);
  }

  bindShellEvents(navigate);
}
