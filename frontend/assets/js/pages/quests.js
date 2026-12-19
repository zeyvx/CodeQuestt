import { api } from "../api.js";
import { state, refreshSession } from "../state.js";
import { t, localizedField } from "../i18n/index.js";
import { esc, renderIcons } from "../utils/dom.js";
import { celebrateRewards, showToast } from "../utils/toast.js";
import { renderWorkspaceShell } from "../components/nav.js";

export async function renderQuests(root) {
  root.innerHTML = renderWorkspaceShell(t("nav.quests"), `<div class="panel">${t("common.loading")}</div>`);

  const loadAndRender = async () => {
    let dailyRes, weeklyRes;
    try {
      [dailyRes, weeklyRes] = await Promise.all([
        api.get("/api/quests/daily"),
        api.get("/api/quests/weekly"),
      ]);
    } catch (err) {
      root.innerHTML = renderWorkspaceShell(t("nav.quests"), `<div class="form-error">${esc(err.message)}</div>`);
      return;
    }

    const streak = state.user?.profile?.streak_days || 0;
    const renderList = (list) => list.map((q) => {
      const pct = Math.min(100, Math.round((q.progress / q.target_value) * 100));
      return `
        <div class="panel" style="display:flex;flex-direction:column;gap:10px;border-color:${q.completed && !q.claimed ? "rgba(52,211,153,0.48)" : "var(--border)"};">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <div>
              <h4 style="font-size:1.04rem;">${esc(localizedField(q, "title"))}</h4>
              <p style="font-size:0.86rem;color:var(--text-secondary);">${esc(q.description_ru)}</p>
            </div>
            ${q.claimed
              ? `<span style="color:var(--success);font-weight:700;font-size:0.86rem;">Получено</span>`
              : q.completed
                ? `<button class="btn btn-success btn-sm" data-claim-q="${q.id}">${esc(t("dashboard.claimReward"))}</button>`
                : `<span class="tabular-nums" style="font-family:var(--font-mono);color:var(--cyan);font-weight:600;">+${q.xp_reward} XP · +${q.coin_reward} BC</span>`
            }
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
          <div class="meta-line tabular-nums"><span>Прогресс: ${q.progress} / ${q.target_value} (${pct}%)</span></div>
        </div>
      `;
    }).join("");

    const html = `
      <section class="panel" style="margin-bottom:24px;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;border-color:var(--border-strong);">
        <div>
          <div class="section-kicker"><i data-lucide="flame"></i><span>Ежедневная серия практики · ${streak} дн.</span></div>
          <h2 style="font-size:1.65rem;margin-top:2px;">${esc(t("nav.quests"))}</h2>
        </div>
        ${!dailyRes.daily_reward_claimed
          ? `<button class="btn btn-primary" id="claim-daily-practice-btn">Забрать ежедневный бонус (+10 XP · +3 BC)</button>`
          : `<button class="btn btn-secondary" disabled>Ежедневный бонус сегодня получен</button>`
        }
      </section>

      <div class="grid-2">
        <div>
          <h3 style="margin-bottom:14px;">${esc(t("dashboard.dailyQuests"))}</h3>
          <div class="form-stack">${renderList(dailyRes.quests || [])}</div>
        </div>
        <div>
          <h3 style="margin-bottom:14px;">${esc(t("dashboard.weeklyChallenge"))}</h3>
          <div class="form-stack">${renderList(weeklyRes.quests || [])}</div>
        </div>
      </div>
    `;

    root.innerHTML = renderWorkspaceShell(t("nav.quests"), html);
    renderIcons(root);

    document.getElementById("claim-daily-practice-btn")?.addEventListener("click", async () => {
      try {
        const res = await api.post("/api/quests/daily-reward");
        celebrateRewards(res);
        await refreshSession();
        loadAndRender();
      } catch (err) {
        showToast("Ошибка", err.message, "error");
      }
    });

    root.querySelectorAll("[data-claim-q]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const qid = btn.getAttribute("data-claim-q");
        btn.disabled = true;
        btn.classList.add("is-loading");
        try {
          const res = await api.post(`/api/quests/${qid}/claim`);
          celebrateRewards(res);
          await refreshSession();
          loadAndRender();
        } catch (err) {
          showToast("Ошибка", err.message, "error");
          btn.disabled = false;
          btn.classList.remove("is-loading");
        }
      });
    });
  };

  await loadAndRender();
}
