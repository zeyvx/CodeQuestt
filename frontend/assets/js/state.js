import { api } from "./api.js";
import { setLang } from "./i18n/index.js";

const listeners = new Set();

export const state = {
  user: null,
  bootstrapped: false,
  online: navigator.onLine,
  currentPath: window.location.pathname || "/",
  unreadNotifications: 0,
};

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notifyState() {
  for (const fn of listeners) {
    try {
      fn(state);
    } catch {
      // ignore listener error
    }
  }
}

export function applyPreferences(settings) {
  const s = settings || {
    theme: localStorage.getItem("cq_theme") || "dark",
    language: localStorage.getItem("cq_lang") || "ru",
    reduced_motion: 0,
    high_contrast: 0,
    text_scale: "normal",
  };

  let theme = s.theme || "dark";
  if (theme === "system") {
    theme = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }
  document.documentElement.setAttribute("data-theme", theme);
  document.body?.setAttribute("data-theme", theme);
  localStorage.setItem("cq_theme", s.theme || "dark");

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute("content", theme === "light" ? "#F5F4EF" : "#0B0C10");
  }

  document.documentElement.setAttribute("data-contrast", s.high_contrast ? "high" : "normal");
  document.documentElement.setAttribute("data-text-scale", s.text_scale === "large" ? "large" : "normal");
  document.documentElement.setAttribute("data-reduced-motion", s.reduced_motion ? "true" : "false");

  if (s.language) {
    setLang(s.language);
  }
}

export async function refreshSession() {
  try {
    const res = await api.get("/api/auth/me");
    state.user = res.authenticated ? res.user : null;
    state.unreadNotifications = state.user?.unread_notifications || 0;
    if (state.user?.settings) {
      applyPreferences(state.user.settings);
    } else {
      applyPreferences(null);
    }
  } catch {
    state.user = null;
  } finally {
    state.bootstrapped = true;
    notifyState();
  }
}

export function setUser(userObj) {
  state.user = userObj;
  state.unreadNotifications = userObj?.unread_notifications || 0;
  if (userObj?.settings) {
    applyPreferences(userObj.settings);
  }
  notifyState();
}
