import { api } from "../api.js";
import { state, refreshSession } from "../state.js";
import { t, localizedField } from "../i18n/index.js";
import { esc, formatNum, rarityLabel, renderIcons } from "../utils/dom.js";
import { renderRobotSvg } from "../utils/robotSvg.js";
import { sound } from "../utils/sound.js";
import { celebrateRewards, showToast } from "../utils/toast.js";
import { renderPublicShell, renderWorkspaceShell } from "../components/nav.js";

function shell(title, html) {
  return state.user ? renderWorkspaceShell(title, html) : renderPublicShell(title, html);
}

export async function renderShop(root) {
  let activeTab = "catalog";
  let filterRarity = "all";
  let filterSearch = "";
  let sortMode = "level";
  let selectedSkinId = null;
  let searchTimer = null;

  root.innerHTML = shell(t("shop.title"), `<div class="panel">${t("common.loading")}</div>`);

  const loadAndRender = async () => {
    const prevSearch = document.getElementById("shop-search-input");
    const wasSearchFocused = prevSearch && document.activeElement === prevSearch;
    const selStart = wasSearchFocused ? prevSearch.selectionStart : null;
    const selEnd = wasSearchFocused ? prevSearch.selectionEnd : null;
    let data, historyData = { history: [] };
    try {
      const qs = new URLSearchParams({ sort: sortMode });
      if (filterRarity !== "all") qs.set("rarity", filterRarity);
      if (filterSearch.trim()) qs.set("search", filterSearch.trim());
      data = await api.get(`/api/shop?${qs.toString()}`);
      if (state.user && activeTab === "history") {
        historyData = await api.get("/api/shop/history");
      }
    } catch (err) {
      root.innerHTML = shell(t("shop.title"), `<div class="form-error">${esc(err.message)}</div>`);
      return;
    }

    const skins = data.skins || [];
    const activeSkin = skins.find((x) => x.id === selectedSkinId) || skins[0] || null;
    if (activeSkin) selectedSkinId = activeSkin.id;

    const inner = `
      <div class="${state.user ? "" : "public-page-container"}">
        <div class="panel-header" style="flex-wrap:wrap;margin-bottom:20px;">
          <div>
            <div class="section-kicker"><i data-lucide="sparkles"></i><span>Коллекция моделей</span></div>
            <h2 style="font-size:1.75rem;">${esc(t("shop.title"))}</h2>
            <p style="color:var(--text-secondary);font-size:0.94rem;">${esc(t("shop.subtitle"))}</p>
          </div>
          ${state.user ? `
            <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
              <div class="hud-metric-strip" style="display:flex;">
                <div class="hud-metric"><span class="hud-metric-label">Баланс</span><span class="hud-metric-val tabular-nums" style="color:var(--warning);">${formatNum(data.byte_coins)} BC</span></div>
                <div class="hud-metric"><span class="hud-metric-label">${esc(t("common.level"))}</span><span class="hud-metric-val tabular-nums">${data.player_level}</span></div>
              </div>
              <div class="segmented">
                <button class="seg-btn ${activeTab === "catalog" ? "active" : ""}" data-shop-tab="catalog">${esc(t("shop.catalogTab"))}</button>
                <button class="seg-btn ${activeTab === "history" ? "active" : ""}" data-shop-tab="history">${esc(t("shop.historyTab"))}</button>
              </div>
            </div>
          ` : ""}
        </div>

        ${activeTab === "history" ? _renderHistory(historyData.history || []) : `
          ${activeSkin ? `
            <section class="shop-showcase-banner rarity-frame-${esc(activeSkin.rarity)}" id="shop-stage-banner">
              <div class="robot-pedestal" style="height:220px;" id="shop-stage-pedestal">
                <div class="robot-idle-wrap robot-spawn-anim">
                  ${renderRobotSvg(activeSkin, 184)}
                </div>
              </div>
              <div>
                <div class="meta-line" style="margin-bottom:6px;">
                  <span class="rarity-${esc(activeSkin.rarity)}" style="font-weight:700;text-transform:uppercase;">${esc(rarityLabel(activeSkin.rarity))}</span>
                  <span class="meta-sep">·</span>
                  <span>Уровень ${activeSkin.required_level}+</span>
                  <span class="meta-sep">·</span>
                  <span>Корпус: ${esc(activeSkin.chassis_shape)}</span>
                  <span class="meta-sep">·</span>
                  <span>Визор: ${esc(activeSkin.visor_style)}</span>
                </div>
                <h3 id="shop-stage-name" style="font-size:1.7rem;margin-bottom:8px;">${esc(activeSkin.name)}</h3>
                <p id="shop-stage-desc" style="color:var(--text-secondary);max-width:60ch;margin-bottom:18px;">${esc(localizedField(activeSkin, "description"))}</p>
                <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;" id="shop-stage-actions">
                  <strong class="tabular-nums" style="font-size:1.2rem;font-family:var(--font-mono);color:var(--warning);">
                    ${activeSkin.price === 0 ? "Стартовая модель" : `${formatNum(activeSkin.price)} ByteCoins`}
                  </strong>
                  ${_renderBuyButton(activeSkin)}
                  <button class="btn btn-secondary btn-sm" data-preview-skin="${activeSkin.id}">Спецификация</button>
                </div>
              </div>
            </section>
          ` : ""}

          <div class="shop-toolbar">
            <div class="segmented">
              ${["all", "common", "rare", "epic", "legendary", "special"].map((r) => `
                <button class="seg-btn ${filterRarity === r ? "active" : ""}" data-rarity="${r}">
                  ${r === "all" ? esc(t("shop.all")) : rarityLabel(r)}
                </button>
              `).join("")}
            </div>
            <div class="shop-filter-controls">
              <input class="input shop-search-input" id="shop-search-input" type="search" value="${esc(filterSearch)}" placeholder="${esc(t("common.search"))}" />
              <select class="select shop-sort-select" id="shop-sort-select">
                <option value="level" ${sortMode === "level" ? "selected" : ""}>По уровню</option>
                <option value="price_asc" ${sortMode === "price_asc" ? "selected" : ""}>Сначала дешевле</option>
                <option value="price_desc" ${sortMode === "price_desc" ? "selected" : ""}>Сначала дороже</option>
                <option value="rarity" ${sortMode === "rarity" ? "selected" : ""}>По редкости</option>
              </select>
            </div>
          </div>

          <div class="skin-grid">
            ${skins.map((s) => `
              <article class="skin-card rarity-frame-${esc(s.rarity)} ${s.id === activeSkin?.id ? "selected" : ""}" data-select-skin="${s.id}">
                <div class="skin-preview-box">
                  <div class="robot-idle-wrap">
                    ${renderRobotSvg(s, 114)}
                  </div>
                  ${s.owned && state.user ? `
                    <button class="icon-btn" data-fav-skin="${s.id}" data-fav-val="${s.is_favorite ? "1" : "0"}" style="position:absolute;top:8px;right:8px;width:32px;height:32px;" title="Избранное">
                      <i data-lucide="heart" style="${s.is_favorite ? "color:#F472B6;fill:#F472B6;" : ""}"></i>
                    </button>
                  ` : ""}
                </div>
                <div>
                  <div class="meta-line">
                    <span class="rarity-${esc(s.rarity)}" style="font-weight:700;">${esc(rarityLabel(s.rarity))}</span>
                    <span class="meta-sep">·</span>
                    <span>Ур. ${s.required_level}+</span>
                  </div>
                  <h3 style="font-size:1.06rem;margin:4px 0;">${esc(s.name)}</h3>
                  <p style="font-size:0.84rem;color:var(--text-secondary);min-height:38px;">${esc(localizedField(s, "description"))}</p>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:auto;">
                  <strong class="tabular-nums" style="color:var(--warning);font-family:var(--font-mono);">
                    ${s.price === 0 ? "Стартовый" : `${formatNum(s.price)} BC`}
                  </strong>
                  <div style="display:flex;gap:8px;">
                    <button class="btn btn-secondary btn-sm" data-preview-skin="${s.id}">Обзор</button>
                    ${_renderBuyButton(s)}
                  </div>
                </div>
              </article>
            `).join("")}
          </div>
        `}
      </div>
    `;

    root.innerHTML = shell(t("shop.title"), inner);
    renderIcons(root);
    if (wasSearchFocused) {
      const nextSearch = document.getElementById("shop-search-input");
      if (nextSearch) {
        nextSearch.focus();
        if (typeof selStart === "number" && typeof selEnd === "number") {
          try { nextSearch.setSelectionRange(selStart, selEnd); } catch { /* ignore */ }
        }
      }
    }

    root.querySelectorAll("[data-select-skin]").forEach((card) => {
      card.addEventListener("click", (e) => {
        if (e.target.closest("button, a")) return;
        const sid = Number(card.getAttribute("data-select-skin"));
        if (sid && sid !== selectedSkinId) {
          selectedSkinId = sid;
          loadAndRender();
          document.getElementById("shop-stage-banner")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      });
    });

    root.querySelectorAll("[data-shop-tab]").forEach((b) => {
      b.addEventListener("click", () => {
        activeTab = b.getAttribute("data-shop-tab");
        loadAndRender();
      });
    });

    root.querySelectorAll("[data-rarity]").forEach((b) => {
      b.addEventListener("click", () => {
        filterRarity = b.getAttribute("data-rarity");
        loadAndRender();
      });
    });

    document.getElementById("shop-sort-select")?.addEventListener("change", (e) => {
      sortMode = e.target.value;
      loadAndRender();
    });

    const searchInput = document.getElementById("shop-search-input");
    searchInput?.addEventListener("input", (e) => {
      filterSearch = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(loadAndRender, 260);
    });

    root.querySelectorAll("[data-preview-skin]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sid = Number(btn.getAttribute("data-preview-skin"));
        const skin = skins.find((x) => x.id === sid);
        if (skin) _openSkinPreviewModal(skin, loadAndRender);
      });
    });

    root.querySelectorAll("[data-buy-skin]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const sid = Number(btn.getAttribute("data-buy-skin"));
        btn.disabled = true;
        btn.classList.add("is-loading");
        try {
          const res = await api.post("/api/shop/purchase", { skin_id: sid });
          sound.purchase();
          showToast("Покупка успешна!", `Скин «${res.purchased.name}» добавлен в инвентарь.`, "success");
          if (res.unlocked_achievements?.length) celebrateRewards({ newly_unlocked_achievements: res.unlocked_achievements });
          await refreshSession();
          loadAndRender();
        } catch (err) {
          showToast("Покупка не выполнена", err.message, "error");
          btn.disabled = false;
          btn.classList.remove("is-loading");
        }
      });
    });

    root.querySelectorAll("[data-equip-skin]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const sid = Number(btn.getAttribute("data-equip-skin"));
        try {
          await api.post("/api/inventory/equip", { skin_id: sid });
          showToast("Робот экипирован", "Внешний вид обновлён для арены и профиля.", "success");
          await refreshSession();
          loadAndRender();
        } catch (err) {
          showToast("Ошибка", err.message, "error");
        }
      });
    });

    root.querySelectorAll("[data-fav-skin]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const sid = Number(btn.getAttribute("data-fav-skin"));
        const cur = btn.getAttribute("data-fav-val") === "1";
        try {
          await api.post("/api/shop/favorite", { skin_id: sid, is_favorite: !cur });
          loadAndRender();
        } catch (err) {
          showToast("Ошибка", err.message, "error");
        }
      });
    });
  };

  await loadAndRender();
}

function _renderBuyButton(s) {
  if (!state.user) {
    return `<a href="/login" data-link class="btn btn-primary btn-sm">Войти</a>`;
  }
  if (s.equipped) {
    return `<button class="btn btn-secondary btn-sm" disabled>${esc(t("common.equipped"))}</button>`;
  }
  if (s.owned) {
    return `<button class="btn btn-success btn-sm" data-equip-skin="${s.id}">${esc(t("common.equip"))}</button>`;
  }
  if (!s.level_met) {
    return `<button class="btn btn-secondary btn-sm" disabled>Ур. ${s.required_level}</button>`;
  }
  if (!s.can_afford) {
    return `<button class="btn btn-secondary btn-sm" disabled>Мало BC</button>`;
  }
  return `<button class="btn btn-primary btn-sm" data-buy-skin="${s.id}">${esc(t("common.buy"))}</button>`;
}

function _renderHistory(history) {
  if (!history.length) {
    return `<div class="panel"><div class="empty-state"><i data-lucide="shopping-bag"></i><p>Вы ещё не совершали покупок в магазине.</p></div></div>`;
  }
  return `
    <div class="panel data-table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Скин</th>
            <th>Редкость</th>
            <th>Списано</th>
            <th>Баланс после</th>
            <th>Дата</th>
          </tr>
        </thead>
        <tbody>
          ${history.map((h) => `
            <tr>
              <td><strong>${esc(h.skin_name || h.description)}</strong></td>
              <td class="rarity-${esc(h.rarity || "common")}">${esc(rarityLabel(h.rarity || "common"))}</td>
              <td class="tabular-nums" style="color:var(--danger);">${h.amount} BC</td>
              <td class="tabular-nums">${formatNum(h.balance_after)} BC</td>
              <td style="color:var(--text-secondary);">${esc(h.created_at)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function _openSkinPreviewModal(s, onRefresh) {
  const modalRoot = document.getElementById("modal-root");
  if (!modalRoot) return;
  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="skin-preview-backdrop">
      <div class="modal-card">
        <div class="panel-header">
          <div>
            <div class="meta-line"><span class="rarity-${esc(s.rarity)}" style="font-weight:700;">${esc(rarityLabel(s.rarity))}</span><span class="meta-sep">·</span><span>Уровень ${s.required_level}+</span></div>
            <h3 style="font-size:1.4rem;margin-top:4px;">${esc(s.name)}</h3>
          </div>
          <button class="icon-btn" id="close-skin-preview" aria-label="Закрыть"><i data-lucide="x"></i></button>
        </div>
        <div class="robot-pedestal" style="height:210px;margin-bottom:16px;">
          <div class="robot-idle-wrap robot-spawn-anim">
            ${renderRobotSvg(s, 174)}
          </div>
        </div>
        <p style="color:var(--text-secondary);margin-bottom:18px;">${esc(localizedField(s, "description"))}</p>
        <div class="meta-line" style="margin-bottom:20px;">
          <span>Корпус: ${esc(s.chassis_shape)}</span>
          <span class="meta-sep">·</span>
          <span>Визор: ${esc(s.visor_style)}</span>
          <span class="meta-sep">·</span>
          <span class="tabular-nums" style="color:var(--warning);font-weight:700;">${s.price} ByteCoins</span>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:10px;">
          <button class="btn btn-secondary" id="cancel-skin-preview">${esc(t("common.close"))}</button>
          ${state.user && !s.owned && s.level_met && s.can_afford
            ? `<button class="btn btn-primary" id="modal-buy-btn">Купить за ${formatNum(s.price)} BC</button>`
            : ""
          }
        </div>
      </div>
    </div>
  `;
  renderIcons(modalRoot);
  const close = () => { modalRoot.innerHTML = ""; };
  document.getElementById("close-skin-preview")?.addEventListener("click", close);
  document.getElementById("cancel-skin-preview")?.addEventListener("click", close);
  document.getElementById("skin-preview-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "skin-preview-backdrop") close();
  });
  document.getElementById("modal-buy-btn")?.addEventListener("click", async () => {
    try {
      const res = await api.post("/api/shop/purchase", { skin_id: s.id });
      sound.purchase();
      showToast("Покупка успешна!", `Скин «${res.purchased.name}» добавлен в инвентарь.`, "success");
      close();
      await refreshSession();
      onRefresh();
    } catch (err) {
      showToast("Ошибка", err.message, "error");
    }
  });
}
