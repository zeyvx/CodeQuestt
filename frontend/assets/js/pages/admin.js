import { api } from "../api.js";
import { state, setUser } from "../state.js";
import { t } from "../i18n/index.js";
import { esc, formatNum, renderIcons } from "../utils/dom.js";
import { showToast } from "../utils/toast.js";
import { renderPublicShell, renderWorkspaceShell } from "../components/nav.js";

function shell(title, html) {
  return state.user ? renderWorkspaceShell(title, html) : renderPublicShell(title, html);
}

export async function renderAdmin(root, navigate) {
  if (!state.user || state.user.role !== "admin") {
    let status = { admin_exists: true, requires_token: false };
    try {
      status = await api.get("/api/auth/bootstrap-status");
    } catch { /* ignore */ }

    if (!status.admin_exists) {
      root.innerHTML = shell("Инициализация администратора", `
        <div class="auth-wrap">
          <div class="auth-card">
            <h2 style="margin-bottom:8px;">Создать первого администратора</h2>
            <p style="color:var(--text-secondary);font-size:0.9rem;margin-bottom:18px;">
              В системе пока нет администратора. Вы можете однократно назначить первого администратора для управления мирами, миссиями и магазином.
            </p>
            <form id="bootstrap-admin-form" class="form-stack">
              <div id="bs-err" class="form-error" style="display:none;"></div>
              <label class="form-field">
                <span class="form-label">Имя администратора</span>
                <input class="input" type="text" name="username" required pattern="[a-zA-Z0-9_]{3,24}" placeholder="admin_cq" />
              </label>
              <label class="form-field">
                <span class="form-label">Пароль (от 8 символов)</span>
                <input class="input" type="password" name="password" required minlength="8" />
              </label>
              ${status.requires_token ? `
                <label class="form-field">
                  <span class="form-label">Токен инициализации</span>
                  <input class="input" type="password" name="bootstrap_token" required />
                </label>
              ` : ""}
              <button type="submit" class="btn btn-primary">Инициализировать администратора</button>
            </form>
          </div>
        </div>
      `);
      renderIcons(root);
      document.getElementById("bootstrap-admin-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const errEl = document.getElementById("bs-err");
        try {
          const res = await api.post("/api/auth/bootstrap-admin", {
            username: String(fd.get("username") || "").trim(),
            password: String(fd.get("password") || ""),
            bootstrap_token: fd.get("bootstrap_token") ? String(fd.get("bootstrap_token")) : null,
          });
          setUser(res.user);
          showToast("Администратор создан", "Добро пожаловать в панель управления.", "success");
          renderAdmin(root, navigate);
        } catch (err) {
          errEl.textContent = err.message;
          errEl.style.display = "block";
        }
      });
      return;
    }

    root.innerHTML = shell("Доступ запрещён", `
      <div class="panel" style="max-width:560px;margin:40px auto;">
        <h2 style="margin-bottom:8px;">Требуются права администратора</h2>
        <p style="color:var(--text-secondary);margin-bottom:16px;">Эта страница доступна только администраторам платформы.</p>
        <a href="${state.user ? "/dashboard" : "/login"}" data-link class="btn btn-primary">Вернуться</a>
      </div>
    `);
    return;
  }

  let activeTab = "analytics";
  let userSearch = "";

  const loadAndRender = async () => {
    root.innerHTML = renderWorkspaceShell(t("nav.admin"), `<div class="panel">${t("common.loading")}</div>`);
    let analytics, usersRes, worldsRes, levelsRes, skinsRes;
    try {
      [analytics, usersRes, worldsRes, levelsRes, skinsRes] = await Promise.all([
        api.get("/api/admin/analytics"),
        api.get(`/api/admin/users?search=${encodeURIComponent(userSearch)}`),
        api.get("/api/admin/worlds"),
        api.get("/api/admin/levels"),
        api.get("/api/admin/skins"),
      ]);
    } catch (err) {
      root.innerHTML = renderWorkspaceShell(t("nav.admin"), `<div class="form-error">${esc(err.message)}</div>`);
      return;
    }

    const m = analytics.metrics || {};
    let bodyHtml = "";

    if (activeTab === "analytics") {
      bodyHtml = `
        <div class="kpi-grid">
          <div class="kpi-card"><div class="kpi-label">Пользователей</div><div class="kpi-value tabular-nums">${m.total_users}</div></div>
          <div class="kpi-card"><div class="kpi-label">Активных (7 дн.)</div><div class="kpi-value tabular-nums">${m.active_users_7d}</div></div>
          <div class="kpi-card"><div class="kpi-label">Пройдено миссий</div><div class="kpi-value tabular-nums">${m.completed_missions}</div></div>
          <div class="kpi-card"><div class="kpi-label">Всего запусков</div><div class="kpi-value tabular-nums">${m.total_attempts}</div></div>
        </div>
        <div class="grid-2">
          <div class="panel">
            <h3 class="panel-title" style="margin-bottom:12px;">Сложные миссии</h3>
            ${(analytics.hardest_levels || []).map((l) => `
              <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);font-size:0.88rem;">
                <span>${esc(l.title_ru)}</span>
                <span class="tabular-nums">${l.total_attempts} попыток · ${l.total_hints} подсказок</span>
              </div>
            `).join("")}
          </div>
          <div class="panel">
            <h3 class="panel-title" style="margin-bottom:12px;">Журнал действий администратора</h3>
            ${(analytics.audit_logs || []).slice(0, 8).map((a) => `
              <div style="padding:8px 0;border-bottom:1px solid var(--border);font-size:0.84rem;">
                <strong>${esc(a.admin_username)}</strong> · ${esc(a.action)} (${esc(a.target_type)} #${esc(a.target_id)})
              </div>
            `).join("") || `<p style="color:var(--text-secondary);">Записей пока нет.</p>`}
          </div>
        </div>
      `;
    } else if (activeTab === "users") {
      bodyHtml = `
        <div class="panel">
          <div class="panel-header">
            <h3 class="panel-title">Пользователи (${usersRes.users.length})</h3>
            <div style="display:flex;gap:8px;">
              <input class="input" id="adm-user-search" value="${esc(userSearch)}" placeholder="Поиск..." style="width:200px;" />
              <button class="btn btn-secondary btn-sm" id="adm-user-search-btn">Найти</button>
            </div>
          </div>
          <div class="data-table-wrap">
            <table class="data-table">
              <thead><tr><th>ID</th><th>Логин</th><th>Роль</th><th>Уровень</th><th>XP</th><th>BC</th><th>Статус</th><th></th></tr></thead>
              <tbody>
                ${usersRes.users.map((u) => `
                  <tr>
                    <td class="tabular-nums">${u.id}</td>
                    <td><strong>${esc(u.username)}</strong></td>
                    <td>${esc(u.role)}</td>
                    <td class="tabular-nums">${u.level ?? 1}</td>
                    <td class="tabular-nums">${formatNum(u.xp ?? 0)}</td>
                    <td class="tabular-nums">${formatNum(u.byte_coins ?? 0)}</td>
                    <td style="color:${u.is_blocked ? "var(--danger)" : "var(--success)"};">${u.is_blocked ? "Заблокирован" : "Активен"}</td>
                    <td>
                      ${u.id !== state.user.id ? `<button class="btn btn-secondary btn-sm" data-toggle-block="${u.id}" data-cur-block="${u.is_blocked ? "1" : "0"}">${u.is_blocked ? "Разблокировать" : "Блокировать"}</button>` : ""}
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (activeTab === "worlds") {
      bodyHtml = `
        <div class="panel data-table-wrap">
          <table class="data-table">
            <thead><tr><th>#</th><th>Название</th><th>Треб. уровень</th><th>Опубликован</th><th></th></tr></thead>
            <tbody>
              ${worldsRes.worlds.map((w) => `
                <tr>
                  <td class="tabular-nums">${w.order_index}</td>
                  <td><strong>${esc(w.title_ru)}</strong></td>
                  <td class="tabular-nums">${w.required_level}</td>
                  <td>${w.is_published ? "Да" : "Нет"}</td>
                  <td><button class="btn btn-secondary btn-sm" data-toggle-world="${w.id}" data-pub="${w.is_published ? "1" : "0"}">${w.is_published ? "Скрыть" : "Показать"}</button></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `;
    } else if (activeTab === "levels") {
      bodyHtml = `
        <div class="panel data-table-wrap">
          <table class="data-table">
            <thead><tr><th>Slug</th><th>Название</th><th>Мир</th><th>XP / BC</th><th></th></tr></thead>
            <tbody>
              ${levelsRes.levels.map((l) => `
                <tr>
                  <td style="font-family:var(--font-mono);font-size:0.82rem;">${esc(l.slug)}</td>
                  <td><strong>${esc(l.title_ru)}</strong></td>
                  <td class="tabular-nums">${l.world_id}</td>
                  <td class="tabular-nums">${l.xp_reward} / ${l.coin_reward}</td>
                  <td><button class="btn btn-secondary btn-sm" data-verify-lvl="${l.id}">Проверить автотест</button></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `;
    } else if (activeTab === "skins") {
      bodyHtml = `
        <div class="panel data-table-wrap">
          <table class="data-table">
            <thead><tr><th>Название</th><th>Редкость</th><th>Уровень</th><th>Цена</th><th>Доступен</th></tr></thead>
            <tbody>
              ${skinsRes.skins.map((s) => `
                <tr>
                  <td><strong>${esc(s.name)}</strong></td>
                  <td class="rarity-${esc(s.rarity)}">${esc(s.rarity)}</td>
                  <td class="tabular-nums">${s.required_level}</td>
                  <td class="tabular-nums">${formatNum(s.price)} BC</td>
                  <td>${s.is_available ? "Да" : "Нет"}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `;
    }

    const html = `
      <div class="panel-header" style="flex-wrap:wrap;margin-bottom:20px;">
        <div>
          <div class="section-kicker"><i data-lucide="shield"></i><span>Управление системой</span></div>
          <h2 style="font-size:1.7rem;">Панель администратора</h2>
        </div>
        <div class="segmented">
          <button class="seg-btn ${activeTab === "analytics" ? "active" : ""}" data-atab="analytics">Аналитика</button>
          <button class="seg-btn ${activeTab === "users" ? "active" : ""}" data-atab="users">Пользователи</button>
          <button class="seg-btn ${activeTab === "worlds" ? "active" : ""}" data-atab="worlds">Миры (${worldsRes.worlds.length})</button>
          <button class="seg-btn ${activeTab === "levels" ? "active" : ""}" data-atab="levels">Миссии (${levelsRes.levels.length})</button>
          <button class="seg-btn ${activeTab === "skins" ? "active" : ""}" data-atab="skins">Скины (${skinsRes.skins.length})</button>
        </div>
      </div>
      ${bodyHtml}
    `;

    root.innerHTML = renderWorkspaceShell(t("nav.admin"), html);
    renderIcons(root);

    root.querySelectorAll("[data-atab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.getAttribute("data-atab");
        loadAndRender();
      });
    });

    const runUserSearch = () => {
      userSearch = document.getElementById("adm-user-search")?.value || "";
      loadAndRender();
    };
    document.getElementById("adm-user-search-btn")?.addEventListener("click", runUserSearch);
    document.getElementById("adm-user-search")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        runUserSearch();
      }
    });

    root.querySelectorAll("[data-toggle-block]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const uid = btn.getAttribute("data-toggle-block");
        const cur = btn.getAttribute("data-cur-block") === "1";
        try {
          await api.patch(`/api/admin/users/${uid}`, { is_blocked: !cur });
          showToast("Обновлено", "Статус пользователя изменён.", "success");
          loadAndRender();
        } catch (err) {
          showToast("Ошибка", err.message, "error");
        }
      });
    });

    root.querySelectorAll("[data-toggle-world]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const wid = btn.getAttribute("data-toggle-world");
        const cur = btn.getAttribute("data-pub") === "1";
        try {
          await api.patch(`/api/admin/worlds/${wid}`, { is_published: !cur });
          showToast("Мир обновлён", "", "success");
          loadAndRender();
        } catch (err) {
          showToast("Ошибка", err.message, "error");
        }
      });
    });

    root.querySelectorAll("[data-verify-lvl]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const lid = btn.getAttribute("data-verify-lvl");
        try {
          const res = await api.post(`/api/admin/levels/${lid}/test`);
          showToast(res.verified ? "Тест миссии пройден" : "Тест не пройден", `Команд: ${res.result.commands_count}`, res.verified ? "success" : "error");
        } catch (err) {
          showToast("Ошибка", err.message, "error");
        }
      });
    });
  };

  await loadAndRender();
}
