import { api } from "../api.js";
import { state } from "../state.js";
import { t } from "../i18n/index.js";
import { esc, formatNum, renderIcons } from "../utils/dom.js";
import { renderRobotSvg } from "../utils/robotSvg.js";
import { renderPublicShell, renderWorkspaceShell } from "../components/nav.js?v=7";

function shell(title, html) {
  return state.user ? renderWorkspaceShell(title, html) : renderPublicShell(title, html);
}

export async function renderLeaderboard(root) {
  let period = "global";
  root.innerHTML = shell(t("nav.leaderboard"), `<div class="panel">${t("common.loading")}</div>`);

  const loadAndRender = async () => {
    let data;
    try {
      data = await api.get(`/api/leaderboard?period=${period}`);
    } catch (err) {
      root.innerHTML = shell(t("nav.leaderboard"), `<div class="form-error">${esc(err.message)}</div>`);
      return;
    }

    const entries = data.entries || [];
    const topThree = entries.slice(0, 3);

    const inner = `
      <div class="${state.user ? "" : "public-page-container public-page-narrow"}">
        <div class="panel-header" style="flex-wrap:wrap;margin-bottom:22px;">
          <div>
            <div class="section-kicker"><i data-lucide="trophy"></i><span>Зал славы</span></div>
            <h2 style="font-size:1.7rem;">${esc(t("nav.leaderboard"))}</h2>
            <p style="color:var(--text-secondary);">Реальный рейтинг игроков по опыту, уровню и достижениям.</p>
          </div>
          <div class="segmented">
            <button class="seg-btn ${period === "global" ? "active" : ""}" data-lb-period="global">За всё время</button>
            <button class="seg-btn ${period === "weekly" ? "active" : ""}" data-lb-period="weekly">За 7 дней</button>
            <button class="seg-btn ${period === "monthly" ? "active" : ""}" data-lb-period="monthly">За 30 дней</button>
          </div>
        </div>

        ${topThree.length > 0 ? `
          <section class="podium-grid">
            ${topThree.map((e) => `
              <a href="/u/${encodeURIComponent(e.username)}" data-link class="podium-card rank-${e.position}">
                <div class="meta-line">
                  <strong style="font-size:1.1rem;color:${e.position === 1 ? "var(--warning)" : e.position === 2 ? "var(--cyan)" : "var(--secondary)"};">#${e.position}</strong>
                  <span class="meta-sep">·</span>
                  <span>Ур. ${e.level}</span>
                </div>
                <div class="robot-pedestal" style="width:96px;height:96px;">
                  <div class="robot-idle-wrap">
                    ${renderRobotSvg(e, 80)}
                  </div>
                </div>
                <div>
                  <div style="font-weight:700;font-size:1.06rem;">${esc(e.display_name || e.username)} ${e.is_me ? "(Вы)" : ""}</div>
                  <div style="font-size:0.8rem;color:var(--text-secondary);">@${esc(e.username)} · ${esc(e.rank_title)}</div>
                </div>
                <div class="tabular-nums" style="font-family:var(--font-mono);font-weight:700;color:var(--cyan);">${formatNum(e.score_xp)} XP</div>
              </a>
            `).join("")}
          </section>
        ` : ""}

        <div class="panel data-table-wrap">
          ${entries.length === 0
            ? `<div class="empty-state"><i data-lucide="trophy"></i><p>Пока нет записей в этой таблице лидеров.</p></div>`
            : `<table class="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Игрок</th>
                    <th>Уровень</th>
                    <th>Ранг</th>
                    <th>Достижения</th>
                    <th>XP</th>
                  </tr>
                </thead>
                <tbody>
                  ${entries.map((e) => `
                    <tr style="${e.is_me ? "background:var(--primary-soft);" : ""}">
                      <td class="tabular-nums"><strong>${e.position}</strong></td>
                      <td>
                        <a href="/u/${encodeURIComponent(e.username)}" data-link style="display:flex;align-items:center;gap:12px;">
                          ${renderRobotSvg(e, 38, { animated: false })}
                          <div>
                            <div style="font-weight:600;">${esc(e.display_name || e.username)} ${e.is_me ? "(Вы)" : ""}</div>
                            <div style="font-size:0.78rem;color:var(--text-secondary);">@${esc(e.username)}</div>
                          </div>
                        </a>
                      </td>
                      <td class="tabular-nums">${e.level}</td>
                      <td>${esc(e.rank_title)}</td>
                      <td class="tabular-nums">${e.achievements_count}</td>
                      <td class="tabular-nums" style="font-family:var(--font-mono);color:var(--cyan);font-weight:700;">${formatNum(e.score_xp)} XP</td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>`
          }
        </div>
      </div>
    `;

    root.innerHTML = shell(t("nav.leaderboard"), inner);
    renderIcons(root);

    root.querySelectorAll("[data-lb-period]").forEach((btn) => {
      btn.addEventListener("click", () => {
        period = btn.getAttribute("data-lb-period");
        loadAndRender();
      });
    });
  };

  await loadAndRender();
}
