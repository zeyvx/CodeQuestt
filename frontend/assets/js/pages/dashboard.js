import { api } from "../api.js";
import { state, refreshSession } from "../state.js";
import { t, localizedField } from "../i18n/index.js";
import { esc, formatNum, renderIcons } from "../utils/dom.js";
import { renderRobotSvg } from "../utils/robotSvg.js";
import { renderWorkspaceShell } from "../components/nav.js";
import { maybeShowOnboarding } from "../components/onboarding.js";
import { celebrateRewards, showToast } from "../utils/toast.js";

let skillChartInstance = null;

export function cleanupDashboard() {
  if (skillChartInstance) {
    skillChartInstance.destroy();
    skillChartInstance = null;
  }
}

export async function renderDashboard(root, navigate) {
  root.innerHTML = renderWorkspaceShell(t("nav.dashboard"), `
    <div class="panel" style="display:flex;flex-direction:column;gap:14px;">
      <div class="skeleton-line" style="width:36%;"></div>
      <div class="skeleton-line" style="width:62%;height:26px;"></div>
      <div class="skeleton-line" style="width:100%;height:12px;"></div>
    </div>
  `);

  let overview, dailyRes, weeklyRes, activityRes;
  try {
    [overview, dailyRes, weeklyRes, activityRes] = await Promise.all([
      api.get("/api/progress"),
      api.get("/api/quests/daily"),
      api.get("/api/quests/weekly"),
      api.get("/api/progress/activity"),
    ]);
  } catch (err) {
    root.innerHTML = renderWorkspaceShell(t("nav.dashboard"), `<div class="form-error">${esc(err.message)}</div>`);
    return;
  }

  const u = state.user;
  const s = overview.summary;
  const cont = overview.continue_mission;
  const skills = overview.skills || [];
  const daily = dailyRes.quests || [];
  const weekly = weeklyRes.quests || [];
  const activity = activityRes.activity || [];

  const html = `
    <section class="panel dashboard-hero-card">
      <div class="robot-pedestal" style="width:132px;height:132px;">
        <div class="robot-idle-wrap">
          ${renderRobotSvg(u?.equipped_robot || {}, 112)}
        </div>
      </div>

      <div>
        <div class="meta-line">
          <span>${esc(t("common.level"))} ${s.level}</span>
          <span class="meta-sep">·</span>
          <span style="color:var(--cyan);font-weight:700;">${esc(s.rank)}</span>
          <span class="meta-sep">·</span>
          <span>${esc(t("common.streak"))}: ${s.streak_days} ${esc(t("common.days"))}</span>
        </div>
        <h2 style="font-size:1.75rem;margin:6px 0 12px;">${esc(t("dashboard.welcome"))}, ${esc(u?.profile?.display_name || u?.username)}!</h2>
        <div class="progress-track" style="max-width:460px;">
          <div class="progress-fill" style="width:${s.progress_percent}%;"></div>
        </div>
        <div class="meta-line" style="margin-top:8px;">
          <span class="tabular-nums">${formatNum(s.xp)} XP</span>
          <span class="meta-sep">·</span>
          <span class="tabular-nums">До уровня ${s.level + 1}: ${formatNum(Math.max(0, (s.xp || 0) - (s.current_level_xp || 0)))} / ${formatNum(Math.max(1, (s.next_level_xp || 80) - (s.current_level_xp || 0)))} XP (${s.progress_percent}%)</span>
        </div>
      </div>

      ${cont ? `
        <div class="dashboard-hero-cta">
          <div class="meta-line"><span>Мир ${cont.world_order}</span><span class="meta-sep">·</span><span>Миссия ${cont.order_index}</span></div>
          <div class="dashboard-hero-cta-title">${esc(localizedField(cont, "title"))}</div>
          <a href="/arena/${cont.level_id}" data-link class="btn btn-primary">
            <i data-lucide="play"></i>
            <span>${esc(t("dashboard.continueJourney"))}</span>
          </a>
        </div>
      ` : ""}
    </section>

    <section class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">${esc(t("dashboard.missionsDone"))}</div>
        <div class="kpi-value tabular-nums">${s.missions_completed} / ${s.total_missions}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${esc(t("dashboard.worldsOpen"))}</div>
        <div class="kpi-value tabular-nums">${s.worlds_unlocked} / 10</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${esc(t("common.coins"))}</div>
        <div class="kpi-value tabular-nums" style="color:var(--warning);">${formatNum(s.byte_coins)} BC</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${esc(t("nav.achievements"))}</div>
        <div class="kpi-value tabular-nums" style="color:var(--cyan);">${s.achievements_count} / ${s.achievements_total ?? s.achievements_count}</div>
      </div>
    </section>

    <div class="dashboard-split">
      <div class="form-stack">
        <section class="panel">
          <div class="panel-header">
            <h3 class="panel-title">${esc(t("dashboard.dailyQuests"))}</h3>
            ${!dailyRes.daily_reward_claimed
              ? `<button class="btn btn-success btn-sm" id="claim-daily-btn">Бонус дня (+10 XP · +3 BC)</button>`
              : `<span class="meta-line" style="color:var(--success);font-weight:600;">Бонус дня получен</span>`
            }
          </div>
          <div class="form-stack" style="gap:12px;">
            ${daily.map((q) => _renderQuestRow(q)).join("")}
          </div>
        </section>

        <section class="panel">
          <div class="panel-header">
            <h3 class="panel-title">${esc(t("dashboard.weeklyChallenge"))}</h3>
            <a href="/quests" data-link class="btn btn-ghost btn-sm">Все задания</a>
          </div>
          <div class="form-stack" style="gap:12px;">
            ${weekly.map((q) => _renderQuestRow(q)).join("")}
          </div>
        </section>

        <section class="panel">
          <div class="panel-header">
            <h3 class="panel-title">${esc(t("dashboard.skillTree"))}</h3>
          </div>
          <div class="skill-tree-row">
            ${skills.map((sk) => `
              <div class="skill-node ${sk.percent >= 80 ? "mastered" : ""}">
                <div style="font-weight:600;font-size:0.9rem;">${esc(sk.name)}</div>
                <div class="progress-track"><div class="progress-fill" style="width:${sk.percent}%;"></div></div>
                <div class="meta-line tabular-nums"><span>${sk.completed}/${sk.total}</span><span class="meta-sep">·</span><span>${sk.percent}%</span></div>
              </div>
            `).join("")}
          </div>
        </section>
      </div>

      <div class="form-stack">
        <section class="panel">
          <div class="panel-header">
            <h3 class="panel-title">${esc(t("dashboard.skillAnalytics"))}</h3>
          </div>
          <div style="height:260px;position:relative;">
            <canvas id="skills-chart"></canvas>
          </div>
        </section>

        <section class="panel">
          <div class="panel-header">
            <h3 class="panel-title">${esc(t("dashboard.recentActivity"))}</h3>
          </div>
          ${activity.length === 0
            ? `<p style="color:var(--text-secondary);font-size:0.9rem;">Пройдите первую миссию, чтобы увидеть историю прогресса.</p>`
            : `<div class="form-stack" style="gap:10px;">
                ${activity.slice(0, 8).map((a) => `
                  <div style="padding:11px 13px;background:var(--bg-secondary);border:1px solid var(--border);border-radius:var(--radius-sm);display:flex;justify-content:space-between;gap:10px;">
                    <div style="min-width:0;">
                      <div style="font-weight:600;font-size:0.88rem;">${esc(a.title)}</div>
                      <div style="font-size:0.78rem;color:var(--text-secondary);">${esc(a.details || a.detail || "")}</div>
                    </div>
                    <div style="font-size:0.8rem;font-family:var(--font-mono);white-space:nowrap;color:var(--cyan);">
                      ${a.xp_delta ? `+${a.xp_delta} XP` : ""} ${a.coin_delta ? `${a.coin_delta > 0 ? "+" : ""}${a.coin_delta} BC` : ""}
                    </div>
                  </div>
                `).join("")}
              </div>`
          }
        </section>
      </div>
    </div>
  `;

  root.innerHTML = renderWorkspaceShell(t("nav.dashboard"), html);
  renderIcons(root);
  _renderSkillChart(skills);
  maybeShowOnboarding(navigate);

  if (window.gsap && document.documentElement.getAttribute("data-reduced-motion") !== "true") {
    window.gsap.from(".kpi-card", { y: 12, opacity: 0, stagger: 0.05, duration: 0.3, ease: "power2.out", clearProps: "transform" });
  }

  document.getElementById("claim-daily-btn")?.addEventListener("click", async () => {
    try {
      const res = await api.post("/api/quests/daily-reward");
      celebrateRewards(res);
      await refreshSession();
      renderDashboard(root, navigate);
    } catch (err) {
      showToast("Ошибка", err.message, "error");
    }
  });

  root.querySelectorAll("[data-claim-quest]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const qid = btn.getAttribute("data-claim-quest");
      try {
        const res = await api.post(`/api/quests/${qid}/claim`);
        celebrateRewards(res);
        await refreshSession();
        renderDashboard(root, navigate);
      } catch (err) {
        showToast("Задание", err.message, "error");
      }
    });
  });
}

function _renderQuestRow(q) {
  const pct = Math.min(100, Math.round((q.progress / q.target_value) * 100));
  return `
    <div style="padding:12px 14px;background:var(--bg-secondary);border:1px solid var(--border);border-radius:var(--radius-md);display:flex;flex-direction:column;gap:8px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
        <div>
          <div style="font-weight:600;font-size:0.92rem;">${esc(localizedField(q, "title"))}</div>
          <div style="font-size:0.82rem;color:var(--text-secondary);">${esc(q.description_ru)}</div>
        </div>
        ${q.claimed
          ? `<span style="font-size:0.8rem;color:var(--success);font-weight:600;">${esc(t("dashboard.claimed"))}</span>`
          : q.completed
            ? `<button class="btn btn-success btn-sm" data-claim-quest="${q.id}">${esc(t("dashboard.claimReward"))}</button>`
            : `<span class="tabular-nums" style="font-size:0.82rem;color:var(--cyan);">+${q.xp_reward} XP · +${q.coin_reward} BC</span>`
        }
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
      <div class="meta-line tabular-nums"><span>${q.progress} / ${q.target_value}</span></div>
    </div>
  `;
}

function _renderSkillChart(skills) {
  const canvas = document.getElementById("skills-chart");
  if (!canvas || !window.Chart) return;
  if (skillChartInstance) {
    skillChartInstance.destroy();
    skillChartInstance = null;
  }
  const isLight = document.documentElement.getAttribute("data-theme") === "light";
  skillChartInstance = new window.Chart(canvas, {
    type: "bar",
    data: {
      labels: skills.map((s) => s.name),
      datasets: [
        {
          label: "Освоение (%)",
          data: skills.map((s) => s.percent),
          backgroundColor: isLight ? "#5B3DF5" : "#7C5CFF",
          hoverBackgroundColor: "#22D3EE",
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          beginAtZero: true,
          max: 100,
          ticks: { color: isLight ? "#484E61" : "#A1A7BB" },
          grid: { color: isLight ? "rgba(20,22,31,0.08)" : "rgba(255,255,255,0.07)" },
        },
        x: {
          ticks: { color: isLight ? "#484E61" : "#A1A7BB" },
          grid: { display: false },
        },
      },
      plugins: {
        legend: { display: false },
      },
    },
  });
}
