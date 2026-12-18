import { api } from "../api.js";
import { applyPreferences, refreshSession } from "../state.js";
import { t } from "../i18n/index.js";
import { esc, renderIcons } from "../utils/dom.js";
import { sound } from "../utils/sound.js";
import { showToast } from "../utils/toast.js";
import { renderWorkspaceShell } from "../components/nav.js";

function renderSwitchRow(id, label, checked) {
  return `
    <label class="cq-switch-row" for="${id}">
      <span>${esc(label)}</span>
      <span class="cq-switch">
        <input type="checkbox" id="${id}" ${checked ? "checked" : ""} />
        <span class="cq-switch-track" aria-hidden="true"></span>
      </span>
    </label>
  `;
}

export async function renderSettings(root, navigate) {
  root.innerHTML = renderWorkspaceShell(t("settings.title"), `<div class="panel">${t("common.loading")}</div>`);

  let s;
  try {
    const res = await api.get("/api/settings");
    s = res.settings || {};
  } catch (err) {
    root.innerHTML = renderWorkspaceShell(t("settings.title"), `<div class="form-error">${esc(err.message)}</div>`);
    return;
  }

  const paint = () => {
    const html = `
      <div class="panel-header" style="margin-bottom:22px;">
        <div>
          <div class="section-kicker"><i data-lucide="sliders"></i><span>Конфигурация</span></div>
          <h2 style="font-size:1.7rem;">${esc(t("settings.title"))}</h2>
        </div>
      </div>

      <div class="grid-2">
        <section class="panel form-stack">
          <h3 class="panel-title">${esc(t("settings.appearance"))}</h3>
          <label class="form-field">
            <span class="form-label">${esc(t("settings.theme"))}</span>
            <select class="select" id="set-theme">
              <option value="dark" ${s.theme === "dark" ? "selected" : ""}>${esc(t("settings.themeDark"))}</option>
              <option value="light" ${s.theme === "light" ? "selected" : ""}>${esc(t("settings.themeLight"))}</option>
              <option value="system" ${s.theme === "system" ? "selected" : ""}>${esc(t("settings.themeSystem"))}</option>
            </select>
          </label>
          <label class="form-field">
            <span class="form-label">${esc(t("settings.language"))}</span>
            <select class="select" id="set-lang">
              <option value="ru" ${s.language === "ru" ? "selected" : ""}>Русский</option>
              <option value="en" ${s.language === "en" ? "selected" : ""}>English</option>
              <option value="uz" ${s.language === "uz" ? "selected" : ""}>O'zbekcha</option>
            </select>
          </label>
        </section>

        <section class="panel form-stack">
          <h3 class="panel-title">${esc(t("settings.audio"))}</h3>
          ${renderSwitchRow("set-music", t("settings.music"), s.music_enabled)}
          ${renderSwitchRow("set-sfx", t("settings.sfx"), s.sfx_enabled)}
          <label class="form-field">
            <span class="form-label">${esc(t("settings.volume"))}: <strong id="vol-label" class="tabular-nums">${Math.round((s.master_volume ?? 0.6) * 100)}%</strong></span>
            <input type="range" id="set-volume" min="0" max="1" step="0.05" value="${s.master_volume ?? 0.6}" />
          </label>
        </section>

        <section class="panel form-stack">
          <h3 class="panel-title">${esc(t("settings.accessibility"))}</h3>
          ${renderSwitchRow("set-motion", t("settings.reducedMotion"), s.reduced_motion)}
          ${renderSwitchRow("set-contrast", t("settings.highContrast"), s.high_contrast)}
          <label class="form-field">
            <span class="form-label">${esc(t("settings.textScale"))}</span>
            <select class="select" id="set-text-scale">
              <option value="normal" ${s.text_scale === "normal" ? "selected" : ""}>${esc(t("settings.scaleNormal"))}</option>
              <option value="large" ${s.text_scale === "large" ? "selected" : ""}>${esc(t("settings.scaleLarge"))}</option>
            </select>
          </label>
        </section>

        <section class="panel form-stack">
          <h3 class="panel-title">${esc(t("settings.privacy"))}</h3>
          ${renderSwitchRow("set-pub-prof", t("settings.publicProfile"), s.public_profile)}
          ${renderSwitchRow("set-show-lb", t("settings.showLeaderboard"), s.show_in_leaderboard)}
        </section>

        <section class="panel form-stack">
          <h3 class="panel-title">${esc(t("settings.changePassword"))}</h3>
          <form id="pw-form" class="form-stack">
            <label class="form-field">
              <span class="form-label">${esc(t("settings.currentPassword"))}</span>
              <input class="input" type="password" name="current_password" required />
            </label>
            <label class="form-field">
              <span class="form-label">${esc(t("settings.newPassword"))}</span>
              <input class="input" type="password" name="new_password" required minlength="6" />
            </label>
            <button type="submit" class="btn btn-secondary">${esc(t("settings.changePassword"))}</button>
          </form>
        </section>

        <section class="panel form-stack" style="border-color:rgba(251,113,133,0.38);">
          <h3 class="panel-title" style="color:var(--danger);">${esc(t("settings.deleteAccount"))}</h3>
          <p style="font-size:0.86rem;color:var(--text-secondary);">${esc(t("settings.deleteWarning"))}</p>
          <form id="del-acc-form" class="form-stack">
            <label class="form-field">
              <span class="form-label">${esc(t("settings.confirmByPassword"))}</span>
              <input class="input" type="password" name="password" required />
            </label>
            <button type="submit" class="btn btn-danger">${esc(t("settings.deleteAccount"))}</button>
          </form>
        </section>
      </div>
    `;

    root.innerHTML = renderWorkspaceShell(t("settings.title"), html);
    renderIcons(root);

    const savePatch = async (patch, rerender = false) => {
      try {
        const res = await api.patch("/api/settings", patch);
        s = res.settings;
        applyPreferences(s);
        await refreshSession();
        sound.syncMusic();
        showToast(t("settings.saved"), "", "success", 2200);
        if (rerender) paint();
      } catch (err) {
        showToast("Error", err.message, "error");
      }
    };

    document.getElementById("set-theme")?.addEventListener("change", (e) => savePatch({ theme: e.target.value }));
    document.getElementById("set-lang")?.addEventListener("change", (e) => savePatch({ language: e.target.value }, true));
    document.getElementById("set-music")?.addEventListener("change", (e) => savePatch({ music_enabled: e.target.checked }));
    document.getElementById("set-sfx")?.addEventListener("change", (e) => savePatch({ sfx_enabled: e.target.checked }));
    document.getElementById("set-volume")?.addEventListener("input", (e) => {
      const lbl = document.getElementById("vol-label");
      if (lbl) lbl.textContent = `${Math.round(Number(e.target.value) * 100)}%`;
    });
    document.getElementById("set-volume")?.addEventListener("change", (e) => savePatch({ master_volume: Number(e.target.value) }));
    document.getElementById("set-motion")?.addEventListener("change", (e) => savePatch({ reduced_motion: e.target.checked }));
    document.getElementById("set-contrast")?.addEventListener("change", (e) => savePatch({ high_contrast: e.target.checked }));
    document.getElementById("set-text-scale")?.addEventListener("change", (e) => savePatch({ text_scale: e.target.value }));
    document.getElementById("set-pub-prof")?.addEventListener("change", (e) => savePatch({ public_profile: e.target.checked }));
    document.getElementById("set-show-lb")?.addEventListener("change", (e) => savePatch({ show_in_leaderboard: e.target.checked }));

    document.getElementById("pw-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await api.post("/api/settings/password", {
          current_password: String(fd.get("current_password") || ""),
          new_password: String(fd.get("new_password") || ""),
        });
        e.target.reset();
        showToast("Пароль обновлён", "Новый пароль активен.", "success");
      } catch (err) {
        showToast("Ошибка", err.message, "error");
      }
    });

    document.getElementById("del-acc-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await api.del("/api/settings/account", { password: String(fd.get("password") || "") });
        await refreshSession();
        showToast("Аккаунт удалён", "", "info");
        navigate("/");
      } catch (err) {
        showToast("Ошибка", err.message, "error");
      }
    });
  };

  paint();
}
