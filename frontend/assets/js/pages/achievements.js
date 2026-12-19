import { api } from "../api.js";
import { t, localizedField } from "../i18n/index.js";
import { esc, rarityLabel, renderIcons } from "../utils/dom.js";
import { renderWorkspaceShell } from "../components/nav.js";

export async function renderAchievements(root) {
  let filterStatus = "all";
  root.innerHTML = renderWorkspaceShell(t("nav.achievements"), `<div class="panel">${t("common.loading")}</div>`);

  let data;
  try {
    data = await api.get("/api/achievements");
  } catch (err) {
    root.innerHTML = renderWorkspaceShell(t("nav.achievements"), `<div class="form-error">${esc(err.message)}</div>`);
    return;
  }

  const pct = data.total > 0 ? Math.round((data.unlocked_count / data.total) * 100) : 0;

  const paint = () => {
    const list = (data.achievements || []).filter((a) => {
      if (filterStatus === "unlocked") return a.unlocked;
      if (filterStatus === "locked") return !a.unlocked;
      return true;
    });

    const html = `
      <section class="panel" style="margin-bottom:22px;">
        <div class="panel-header" style="flex-wrap:wrap;margin-bottom:14px;">
          <div>
            <div class="section-kicker"><i data-lucide="award"></i><span>Зал трофеев</span></div>
            <h2 style="font-size:1.7rem;">${esc(t("nav.achievements"))}</h2>
            <p style="color:var(--text-secondary);">Открыто ${data.unlocked_count} из ${data.total} достижений (${pct}%)</p>
          </div>
          <div class="segmented">
            <button class="seg-btn ${filterStatus === "all" ? "active" : ""}" data-ach-filter="all">Все (${data.total})</button>
            <button class="seg-btn ${filterStatus === "unlocked" ? "active" : ""}" data-ach-filter="unlocked">Открытые (${data.unlocked_count})</button>
            <button class="seg-btn ${filterStatus === "locked" ? "active" : ""}" data-ach-filter="locked">Закрытые</button>
          </div>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
      </section>

      <div class="ach-grid">
        ${list.map((a) => `
          <article class="ach-card rarity-frame-${esc(a.rarity)} ${a.unlocked ? "" : "locked"}">
            <div class="ach-icon-box" style="color:${a.unlocked ? "var(--cyan)" : "var(--text-muted)"};">
              <i data-lucide="${esc(a.unlocked ? (a.icon_name || "award") : "lock")}"></i>
            </div>
            <div style="min-width:0;">
              <div class="meta-line">
                <span class="rarity-${esc(a.rarity)}" style="font-weight:700;">${esc(rarityLabel(a.rarity))}</span>
                <span class="meta-sep">·</span>
                <span class="tabular-nums">+${a.xp_reward} XP · +${a.coin_reward} BC</span>
              </div>
              <h3 style="font-size:1rem;margin:4px 0;">${esc(localizedField(a, "title"))}</h3>
              <p style="font-size:0.84rem;color:var(--text-secondary);">${esc(a.description_ru)}</p>
              ${a.unlocked && a.unlocked_at ? `<div style="font-size:0.76rem;color:var(--success);margin-top:6px;">Получено: ${esc(a.unlocked_at)}</div>` : ""}
            </div>
          </article>
        `).join("")}
      </div>
    `;

    root.innerHTML = renderWorkspaceShell(t("nav.achievements"), html);
    renderIcons(root);

    root.querySelectorAll("[data-ach-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        filterStatus = btn.getAttribute("data-ach-filter");
        paint();
      });
    });
  };

  paint();
}
