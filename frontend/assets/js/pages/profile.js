import { api } from "../api.js";
import { state, refreshSession } from "../state.js";
import { t, localizedField } from "../i18n/index.js";
import { esc, formatDuration, formatNum, rarityLabel, renderIcons } from "../utils/dom.js";
import { renderRobotSvg } from "../utils/robotSvg.js";
import { showToast } from "../utils/toast.js";
import { renderPublicShell, renderWorkspaceShell } from "../components/nav.js";

export async function renderProfile(root, targetUsername = null) {
  const isPublicLookup = Boolean(targetUsername);
  const shell = (title, html) => (state.user ? renderWorkspaceShell(title, html) : renderPublicShell(title, html));
  root.innerHTML = shell(t("nav.profile"), `<div class="panel">${t("common.loading")}</div>`);

  let activeTab = "overview";

  if (isPublicLookup) {
    try {
      const pub = await api.get(`/api/profile/${encodeURIComponent(targetUsername)}`);
      const inner = `
        <div class="${state.user ? "" : "public-page-container public-page-narrow"}">
          <section class="panel dashboard-hero-card">
            <div class="robot-pedestal" style="width:132px;height:132px;">
              <div class="robot-idle-wrap">
                ${renderRobotSvg(pub.robot || {}, 112)}
              </div>
            </div>
            <div>
              <div class="meta-line">
                <span>@${esc(pub.username)}</span>
                <span class="meta-sep">·</span>
                <span>Уровень ${pub.level}</span>
                <span class="meta-sep">·</span>
                <span style="color:var(--cyan);font-weight:700;">${esc(pub.rank)}</span>
              </div>
              <h2 style="font-size:1.75rem;margin:6px 0;">${esc(pub.display_name || pub.username)}</h2>
              <p style="color:var(--text-secondary);">${esc(pub.bio || "Игрок CODEQUEST")}</p>
            </div>
            <div class="kpi-card" style="min-width:165px;text-align:center;">
              <div class="kpi-label">Всего XP</div>
              <div class="kpi-value tabular-nums" style="color:var(--cyan);">${formatNum(pub.xp)}</div>
            </div>
          </section>

          <section class="kpi-grid">
            <div class="kpi-card"><div class="kpi-label">Миссии</div><div class="kpi-value tabular-nums">${pub.stats.missions_completed}</div></div>
            <div class="kpi-card"><div class="kpi-label">Звёзды</div><div class="kpi-value tabular-nums" style="color:var(--warning);">${pub.stats.total_stars}</div></div>
            <div class="kpi-card"><div class="kpi-label">Достижения</div><div class="kpi-value tabular-nums">${pub.stats.achievements_count}</div></div>
            <div class="kpi-card"><div class="kpi-label">Скины</div><div class="kpi-value tabular-nums">${pub.stats.skins_owned}</div></div>
          </section>

          <section class="panel">
            <h3 class="panel-title" style="margin-bottom:14px;">Открытые достижения (${pub.achievements.length})</h3>
            <div class="ach-grid">
              ${pub.achievements.map((a) => `
                <div class="ach-card rarity-frame-${esc(a.rarity || "common")}">
                  <div class="ach-icon-box"><i data-lucide="${esc(a.icon_name || "award")}"></i></div>
                  <div>
                    <div class="rarity-${esc(a.rarity)}" style="font-size:0.78rem;font-weight:700;">${esc(rarityLabel(a.rarity))}</div>
                    <div style="font-weight:600;">${esc(localizedField(a, "title"))}</div>
                  </div>
                </div>
              `).join("") || `<p style="color:var(--text-secondary);">Достижений пока нет.</p>`}
            </div>
          </section>
        </div>
      `;
      root.innerHTML = shell(`@${pub.username}`, inner);
      renderIcons(root);
    } catch (err) {
      root.innerHTML = shell("Профиль", `<div class="form-error">${esc(err.message)}</div>`);
    }
    return;
  }

  const loadOwn = async () => {
    let profData, achData, invData, actData;
    try {
      [profData, achData, invData, actData] = await Promise.all([
        api.get("/api/profile"),
        api.get("/api/achievements/user"),
        api.get("/api/inventory"),
        api.get("/api/progress/activity"),
      ]);
    } catch (err) {
      root.innerHTML = renderWorkspaceShell(t("nav.profile"), `<div class="form-error">${esc(err.message)}</div>`);
      return;
    }

    const u = profData.user;
    const p = u.profile || {};
    const st = profData.stats || {};
    const achs = achData.achievements || [];
    const inv = invData.items || [];
    const acts = actData.activity || [];

    const html = `
      <section class="panel dashboard-hero-card">
        <div class="robot-pedestal" style="width:132px;height:132px;">
          <div class="robot-idle-wrap">
            ${renderRobotSvg(u.equipped_robot || {}, 112)}
          </div>
        </div>
        <div>
          <div class="meta-line">
            <span>@${esc(u.username)}</span>
            <span class="meta-sep">·</span>
            <span>Уровень ${p.level}</span>
            <span class="meta-sep">·</span>
            <span style="color:var(--cyan);font-weight:700;">${esc(p.rank || p.rank_title)}</span>
          </div>
          <h2 style="font-size:1.75rem;margin:6px 0;">${esc(p.display_name || u.username)}</h2>
          <p style="color:var(--text-secondary);font-size:0.92rem;">${esc(p.bio || "Добавьте описание о себе ниже.")}</p>
        </div>
        <div style="display:flex;gap:10px;flex-direction:column;">
          <a href="/u/${encodeURIComponent(u.username)}" data-link class="btn btn-secondary btn-sm">Публичный профиль</a>
          <a href="/inventory" data-link class="btn btn-primary btn-sm">Настроить робота</a>
        </div>
      </section>

      <div style="margin-bottom:20px;">
        <div class="segmented">
          <button class="seg-btn ${activeTab === "overview" ? "active" : ""}" data-ptab="overview">Обзор</button>
          <button class="seg-btn ${activeTab === "achievements" ? "active" : ""}" data-ptab="achievements">Достижения (${achs.length})</button>
          <button class="seg-btn ${activeTab === "inventory" ? "active" : ""}" data-ptab="inventory">Роботы (${inv.length})</button>
          <button class="seg-btn ${activeTab === "activity" ? "active" : ""}" data-ptab="activity">Активность</button>
          <button class="seg-btn ${activeTab === "stats" ? "active" : ""}" data-ptab="stats">Статистика</button>
        </div>
      </div>

      ${_renderTabBody(activeTab, p, st, achs, inv, acts)}
    `;

    root.innerHTML = renderWorkspaceShell(t("nav.profile"), html);
    renderIcons(root);

    root.querySelectorAll("[data-ptab]").forEach((b) => {
      b.addEventListener("click", () => {
        activeTab = b.getAttribute("data-ptab");
        loadOwn();
      });
    });

    const editForm = document.getElementById("profile-edit-form");
    editForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(editForm);
      try {
        await api.patch("/api/profile", {
          display_name: String(fd.get("display_name") || "").trim(),
          bio: String(fd.get("bio") || "").trim(),
        });
        showToast("Профиль обновлён", "Данные сохранены.", "success");
        await refreshSession();
        loadOwn();
      } catch (err) {
        showToast("Ошибка", err.message, "error");
      }
    });
  };

  await loadOwn();
}

function _renderTabBody(tab, p, st, achs, inv, acts) {
  if (tab === "achievements") {
    return `
      <div class="ach-grid">
        ${achs.map((a) => `
          <div class="ach-card rarity-frame-${esc(a.rarity || "common")}">
            <div class="ach-icon-box"><i data-lucide="${esc(a.icon_name || "award")}"></i></div>
            <div>
              <div class="rarity-${esc(a.rarity)}" style="font-size:0.78rem;font-weight:700;">${esc(rarityLabel(a.rarity))}</div>
              <div style="font-weight:600;">${esc(localizedField(a, "title"))}</div>
              <div style="font-size:0.82rem;color:var(--text-secondary);">${esc(a.description_ru)}</div>
            </div>
          </div>
        `).join("") || `<div class="panel">Пока нет открытых достижений.</div>`}
      </div>
    `;
  }
  if (tab === "inventory") {
    return `
      <div class="skin-grid">
        ${inv.map((s) => `
          <div class="skin-card rarity-frame-${esc(s.rarity || "common")}">
            <div class="skin-preview-box"><div class="robot-idle-wrap">${renderRobotSvg(s, 108)}</div></div>
            <div>
              <div class="rarity-${esc(s.rarity)}" style="font-size:0.8rem;font-weight:700;">${esc(rarityLabel(s.rarity))}</div>
              <h4 style="margin-top:2px;">${esc(s.name)}</h4>
            </div>
          </div>
        `).join("")}
      </div>
    `;
  }
  if (tab === "activity") {
    return `
      <div class="panel form-stack" style="gap:10px;">
        ${acts.map((a) => `
          <div style="padding:11px 14px;background:var(--bg-secondary);border:1px solid var(--border);border-radius:var(--radius-sm);display:flex;justify-content:space-between;gap:12px;">
            <div>
              <div style="font-weight:600;font-size:0.9rem;">${esc(a.title)}</div>
              <div style="font-size:0.8rem;color:var(--text-secondary);">${esc(a.details || a.detail || "")} · ${esc(a.created_at)}</div>
            </div>
            <div style="font-family:var(--font-mono);font-size:0.82rem;color:var(--cyan);white-space:nowrap;">
              ${a.xp_delta ? `+${a.xp_delta} XP` : ""} ${a.coin_delta ? `${a.coin_delta > 0 ? "+" : ""}${a.coin_delta} BC` : ""}
            </div>
          </div>
        `).join("") || `<p style="color:var(--text-secondary);">Записей активности пока нет.</p>`}
      </div>
    `;
  }
  if (tab === "stats") {
    return `
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">Пройдено миссий</div><div class="kpi-value tabular-nums">${st.missions_completed} / ${st.total_missions}</div></div>
        <div class="kpi-card"><div class="kpi-label">Идеальных прохождений</div><div class="kpi-value tabular-nums">${st.perfect_runs}</div></div>
        <div class="kpi-card"><div class="kpi-label">Всего попыток</div><div class="kpi-value tabular-nums">${st.total_attempts}</div></div>
        <div class="kpi-card"><div class="kpi-label">Время обучения</div><div class="kpi-value tabular-nums">${formatDuration(st.study_seconds)}</div></div>
      </div>
    `;
  }
  return `
    <div class="grid-2">
      <div class="panel">
        <h3 class="panel-title" style="margin-bottom:14px;">Редактировать профиль</h3>
        <form id="profile-edit-form" class="form-stack">
          <label class="form-field">
            <span class="form-label">Отображаемое имя</span>
            <input class="input" type="text" name="display_name" required minlength="2" maxlength="32" value="${esc(p.display_name || "")}" />
          </label>
          <label class="form-field">
            <span class="form-label">О себе</span>
            <textarea class="textarea" name="bio" rows="3" maxlength="240">${esc(p.bio || "")}</textarea>
          </label>
          <button type="submit" class="btn btn-primary">${esc(t("common.save"))}</button>
        </form>
      </div>
      <div class="panel">
        <h3 class="panel-title" style="margin-bottom:14px;">Краткая сводка</h3>
        <div class="form-stack" style="gap:12px;font-size:0.95rem;">
          <div style="display:flex;justify-content:space-between;"><span>Уровень</span><strong class="tabular-nums">${p.level} (${esc(p.rank || p.rank_title)})</strong></div>
          <div style="display:flex;justify-content:space-between;"><span>Всего XP</span><strong class="tabular-nums" style="color:var(--cyan);">${formatNum(p.xp)} XP</strong></div>
          <div style="display:flex;justify-content:space-between;"><span>ByteCoins</span><strong class="tabular-nums" style="color:var(--warning);">${formatNum(p.byte_coins)} BC</strong></div>
          <div style="display:flex;justify-content:space-between;"><span>Собрано звёзд</span><strong class="tabular-nums" style="color:var(--warning);">${st.total_stars} ★</strong></div>
          <div style="display:flex;justify-content:space-between;"><span>Серия дней</span><strong class="tabular-nums">${st.streak_days} дн.</strong></div>
        </div>
      </div>
    </div>
  `;
}
