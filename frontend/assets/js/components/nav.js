import { api } from "../api.js";
import { state, refreshSession } from "../state.js";
import { t } from "../i18n/index.js";
import { esc, formatNum, renderIcons } from "../utils/dom.js";
import { renderRobotSvg } from "../utils/robotSvg.js";
import { showToast } from "../utils/toast.js";
import { renderOfflineBanner } from "./pwa.js";

let activeNotifOutsideHandler = null;
let activeNotifKeyHandler = null;

function _clearNotifListeners() {
  if (activeNotifOutsideHandler) {
    document.removeEventListener("click", activeNotifOutsideHandler);
    activeNotifOutsideHandler = null;
  }
  if (activeNotifKeyHandler) {
    document.removeEventListener("keydown", activeNotifKeyHandler);
    activeNotifKeyHandler = null;
  }
}

export function renderPublicShell(pageTitle, innerHtml) {
  const isAuth = Boolean(state.user);
  const path = state.currentPath || "/";
  const isActive = (to) => (to === "/" ? path === "/" : path === to || path.startsWith(to + "/"));

  return `
    ${renderOfflineBanner()}
    <header class="public-header">
      <div class="public-header-inner">
        <a href="/" data-link class="brand-lockup">
          <span class="brand-mark" aria-hidden="true"><i data-lucide="cpu"></i></span>
          <span class="brand-wordmark">CODEQUEST</span>
        </a>
        <nav class="public-nav-links" aria-label="Навигация">
          <a href="/" data-link class="public-nav-link ${isActive("/") ? "active" : ""}">${t("nav.home")}</a>
          <a href="/worlds" data-link class="public-nav-link ${isActive("/worlds") ? "active" : ""}">${t("nav.worlds")}</a>
          <a href="/shop" data-link class="public-nav-link ${isActive("/shop") ? "active" : ""}">${t("nav.shop")}</a>
          <a href="/leaderboard" data-link class="public-nav-link ${isActive("/leaderboard") ? "active" : ""}">${t("nav.leaderboard")}</a>
        </nav>
        <div class="public-header-cta">
          ${isAuth
            ? `<a href="/dashboard" data-link class="btn btn-primary btn-sm">${t("nav.dashboard")}</a>`
            : `<a href="/login" data-link class="btn btn-ghost btn-sm">${t("nav.login")}</a>
               <a href="/register" data-link class="btn btn-primary btn-sm">${t("nav.register")}</a>`
          }
          <button type="button" class="icon-btn mobile-menu-btn" id="public-menu-toggle" aria-label="Меню навигации" aria-expanded="false">
            <i data-lucide="menu"></i>
          </button>
        </div>
      </div>
      <nav class="public-mobile-nav" id="public-mobile-nav" aria-label="Мобильная навигация">
        <a href="/" data-link class="public-mobile-link ${isActive("/") ? "active" : ""}">${t("nav.home")}</a>
        <a href="/worlds" data-link class="public-mobile-link ${isActive("/worlds") ? "active" : ""}">${t("nav.worlds")}</a>
        <a href="/shop" data-link class="public-mobile-link ${isActive("/shop") ? "active" : ""}">${t("nav.shop")}</a>
        <a href="/leaderboard" data-link class="public-mobile-link ${isActive("/leaderboard") ? "active" : ""}">${t("nav.leaderboard")}</a>
      </nav>
    </header>
    <main class="route-enter">${innerHtml}</main>
  `;
}

export function renderWorkspaceShell(pageTitle, innerHtml, options = {}) {
  const u = state.user;
  const p = u?.profile || {};
  const path = state.currentPath;
  const isArena = Boolean(options.isArena);
  const sfxEnabled = u?.settings ? Boolean(u.settings.sfx_enabled) : true;

  const navLinks = [
    { to: "/dashboard", icon: "layout-dashboard", label: t("nav.dashboard") },
    { to: "/worlds", icon: "globe-2", label: t("nav.worlds") },
    { to: "/shop", icon: "shopping-bag", label: t("nav.shop") },
    { to: "/inventory", icon: "cpu", label: t("nav.inventory") },
    { to: "/quests", icon: "compass", label: t("nav.quests") },
    { to: "/achievements", icon: "award", label: t("nav.achievements") },
    { to: "/leaderboard", icon: "trophy", label: t("nav.leaderboard") },
    { to: "/profile", icon: "user", label: t("nav.profile") },
    { to: "/settings", icon: "settings", label: t("nav.settings") },
  ];

  if (u?.role === "admin") {
    navLinks.push({ to: "/admin", icon: "shield", label: t("nav.admin") });
  }

  const isActive = (to) => path === to || (to !== "/dashboard" && path.startsWith(to + "/"));

  return `
    ${renderOfflineBanner()}
    <div class="sidebar-backdrop" id="sidebar-backdrop"></div>
    <div class="app-shell">
      <aside class="sidebar" id="app-sidebar">
        <div class="sidebar-brand">
          <a href="/dashboard" data-link class="brand-lockup">
            <span class="brand-mark" aria-hidden="true"><i data-lucide="cpu"></i></span>
            <span class="brand-wordmark">CODEQUEST</span>
          </a>
          <button class="icon-btn mobile-menu-btn" id="close-sidebar-btn" aria-label="Закрыть меню">
            <i data-lucide="x"></i>
          </button>
        </div>

        <nav class="sidebar-nav" aria-label="Основное меню">
          ${navLinks
            .map(
              (item) => `
              <a href="${item.to}" data-link class="nav-item ${isActive(item.to) ? "active" : ""}">
                <i data-lucide="${item.icon}"></i>
                <span>${esc(item.label)}</span>
              </a>
            `
            )
            .join("")}
        </nav>

        <div class="sidebar-footer">
          <button class="btn btn-ghost btn-sm" id="logout-btn" style="justify-content:flex-start;color:var(--danger);">
            <i data-lucide="log-out"></i>
            <span>${t("nav.logout")}</span>
          </button>
        </div>
      </aside>

      <div class="main-column">
        <header class="topbar">
          <div class="topbar-left">
            <button class="icon-btn mobile-menu-btn" id="open-sidebar-btn" aria-label="Открыть меню">
              <i data-lucide="menu"></i>
            </button>
            <h1 class="topbar-page-title">${esc(pageTitle)}</h1>
          </div>

          <div class="topbar-right">
            <div class="hud-metric-strip">
              <div class="hud-metric">
                <span class="hud-metric-label">${t("common.level")}</span>
                <span class="hud-metric-val tabular-nums">${p.level || 1}</span>
                <span class="meta-sep">·</span>
                <span>${esc(p.rank || p.rank_title || "Rookie")}</span>
              </div>
              <div class="hud-metric">
                <span class="hud-metric-label">${t("common.xp")}</span>
                <span class="hud-metric-val tabular-nums">${formatNum(p.xp || 0)}</span>
              </div>
              <div class="hud-metric">
                <span class="hud-metric-label">${t("common.coins")}</span>
                <span class="hud-metric-val tabular-nums" style="color:var(--warning);">${formatNum(p.byte_coins || 0)}</span>
              </div>
            </div>

            <button class="icon-btn" id="quick-mute-btn" title="Звук" aria-label="Переключить звук">
              <i data-lucide="${sfxEnabled ? "volume-2" : "volume-x"}"></i>
            </button>

            <button class="icon-btn" id="notif-toggle-btn" title="Уведомления" aria-label="Уведомления">
              <i data-lucide="bell"></i>
              ${state.unreadNotifications > 0 ? `<span class="notif-count tabular-nums">${state.unreadNotifications}</span>` : ""}
            </button>

            <a href="/profile" data-link class="topbar-avatar-link" title="${esc(p.display_name || u?.username)}">
              ${renderRobotSvg(u?.equipped_robot || {}, 34, { animated: false })}
            </a>
          </div>
        </header>

        <div id="notif-popover-host"></div>
        <main class="page-content route-enter ${isArena ? "page-content-arena" : ""}">
          ${innerHtml}
        </main>
      </div>
    </div>

    <nav class="mobile-bottom-nav" aria-label="Быстрая навигация">
      <a href="/dashboard" data-link class="mobile-bottom-link ${isActive("/dashboard") ? "active" : ""}">
        <i data-lucide="layout-dashboard"></i><span>${t("nav.dashboard")}</span>
      </a>
      <a href="/worlds" data-link class="mobile-bottom-link ${isActive("/worlds") ? "active" : ""}">
        <i data-lucide="globe-2"></i><span>${t("nav.worlds")}</span>
      </a>
      <a href="/shop" data-link class="mobile-bottom-link ${isActive("/shop") ? "active" : ""}">
        <i data-lucide="shopping-bag"></i><span>${t("nav.shop")}</span>
      </a>
      <a href="/quests" data-link class="mobile-bottom-link ${isActive("/quests") ? "active" : ""}">
        <i data-lucide="compass"></i><span>${t("nav.quests")}</span>
      </a>
      <a href="/profile" data-link class="mobile-bottom-link ${isActive("/profile") ? "active" : ""}">
        <i data-lucide="user"></i><span>${t("nav.profile")}</span>
      </a>
    </nav>
  `;
}

export function bindShellEvents(navigate) {
  const sidebar = document.getElementById("app-sidebar");
  const backdrop = document.getElementById("sidebar-backdrop");
  const toggleSidebar = (open) => {
    sidebar?.classList.toggle("open", open);
    backdrop?.classList.toggle("open", open);
  };

  document.getElementById("open-sidebar-btn")?.addEventListener("click", () => toggleSidebar(true));
  document.getElementById("close-sidebar-btn")?.addEventListener("click", () => toggleSidebar(false));
  backdrop?.addEventListener("click", () => toggleSidebar(false));

  const pubToggle = document.getElementById("public-menu-toggle");
  const pubNav = document.getElementById("public-mobile-nav");
  if (pubToggle && pubNav) {
    pubToggle.addEventListener("click", () => {
      const open = pubNav.classList.toggle("open");
      pubToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    pubNav.querySelectorAll("a[data-link]").forEach((lnk) => {
      lnk.addEventListener("click", () => {
        pubNav.classList.remove("open");
        pubToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  document.getElementById("logout-btn")?.addEventListener("click", async () => {
    try {
      await api.post("/api/auth/logout");
    } catch { /* ignore */ }
    await refreshSession();
    navigate("/");
  });

  document.getElementById("quick-mute-btn")?.addEventListener("click", async () => {
    if (!state.user?.settings) return;
    const next = !state.user.settings.sfx_enabled;
    try {
      await api.patch("/api/settings", { sfx_enabled: next });
      await refreshSession();
    } catch { /* ignore */ }
  });

  const notifBtn = document.getElementById("notif-toggle-btn");
  const host = document.getElementById("notif-popover-host");
  _clearNotifListeners();
  if (notifBtn && host) {
    const closeNotif = () => {
      host.innerHTML = "";
      _clearNotifListeners();
    };
    const attachDismiss = () => {
      _clearNotifListeners();
      activeNotifOutsideHandler = (ev) => {
        if (!host.contains(ev.target) && !notifBtn.contains(ev.target)) {
          closeNotif();
        }
      };
      activeNotifKeyHandler = (ev) => {
        if (ev.key === "Escape") closeNotif();
      };
      setTimeout(() => {
        if (host.innerHTML.trim() !== "") {
          document.addEventListener("click", activeNotifOutsideHandler);
          document.addEventListener("keydown", activeNotifKeyHandler);
        }
      }, 0);
    };

    notifBtn.addEventListener("click", async () => {
      if (host.innerHTML.trim() !== "") {
        closeNotif();
        return;
      }
      host.innerHTML = `<div class="popover-panel"><p style="color:var(--text-secondary);">Загрузка уведомлений...</p></div>`;
      attachDismiss();
      try {
        const res = await api.get("/api/notifications");
        const list = res.notifications || [];
        state.unreadNotifications = res.unread_count || 0;
        host.innerHTML = `
          <div class="popover-panel">
            <div class="panel-header" style="margin-bottom:12px;">
              <strong style="font-size:0.95rem;">Уведомления</strong>
              <div style="display:flex;gap:8px;">
                <button class="btn btn-ghost btn-sm" id="notif-read-all">Прочитать все</button>
                <button class="icon-btn" id="notif-close" style="width:30px;height:30px;" aria-label="Закрыть"><i data-lucide="x"></i></button>
              </div>
            </div>
            ${list.length === 0
              ? `<p style="color:var(--text-secondary);font-size:0.88rem;">Новых уведомлений пока нет.</p>`
              : `<div class="form-stack" style="gap:10px;">
                  ${list.map((n) => `
                    <div data-notif-id="${n.id}" style="padding:10px 12px;border-radius:var(--radius-sm);background:var(--bg-secondary);border:1px solid ${n.is_read ? "var(--border)" : "var(--border-strong)"};display:flex;justify-content:space-between;gap:10px;align-items:flex-start;">
                      <div style="min-width:0;">
                        <div style="font-weight:600;font-size:0.86rem;">${esc(n.title)}</div>
                        <div style="font-size:0.8rem;color:var(--text-secondary);margin-top:2px;">${esc(n.message || n.body || "")}</div>
                      </div>
                      <button class="btn btn-ghost btn-sm" data-del-notif="${n.id}" title="Удалить" style="padding:4px 6px;min-height:28px;">
                        <i data-lucide="trash-2"></i>
                      </button>
                    </div>
                  `).join("")}
                </div>`
            }
          </div>
        `;
        renderIcons(host);
        document.getElementById("notif-close")?.addEventListener("click", closeNotif);
        document.getElementById("notif-read-all")?.addEventListener("click", async () => {
          try {
            await api.patch("/api/notifications/read-all");
            await refreshSession();
            closeNotif();
          } catch (err) {
            showToast("Ошибка", err.message || "Не удалось обновить уведомления.", "error");
          }
        });
        host.querySelectorAll("[data-del-notif]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const id = btn.getAttribute("data-del-notif");
            try {
              await api.del(`/api/notifications/${id}`);
              await refreshSession();
              host.querySelector(`[data-notif-id="${id}"]`)?.remove();
            } catch (err) {
              showToast("Ошибка", err.message || "Не удалось удалить уведомление.", "error");
            }
          });
        });
      } catch {
        host.innerHTML = `<div class="popover-panel"><p class="form-error">Не удалось загрузить уведомления.</p></div>`;
      }
    });
  }
}
