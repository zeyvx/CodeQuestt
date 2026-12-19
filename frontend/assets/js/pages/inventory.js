import { api } from "../api.js";
import { refreshSession } from "../state.js";
import { t, localizedField } from "../i18n/index.js";
import { esc, rarityLabel, renderIcons } from "../utils/dom.js";
import { renderRobotSvg } from "../utils/robotSvg.js";
import { showToast } from "../utils/toast.js";
import { renderWorkspaceShell } from "../components/nav.js";

export async function renderInventory(root) {
  root.innerHTML = renderWorkspaceShell(t("inventory.title"), `<div class="panel">${t("common.loading")}</div>`);

  const loadAndRender = async () => {
    let data;
    try {
      data = await api.get("/api/inventory");
    } catch (err) {
      root.innerHTML = renderWorkspaceShell(t("inventory.title"), `<div class="form-error">${esc(err.message)}</div>`);
      return;
    }

    const items = data.items || [];
    const eq = data.equipped || {};
    const cosmetics = data.cosmetics || {};

    let draftLook = {
      skin_id: eq.skin_id,
      glow_color: eq.glow_color || "#22D3EE",
      accessory_visor: eq.accessory_visor || "standard",
      accessory_crest: eq.accessory_crest || "none",
      trail_effect: eq.trail_effect || "pulse",
    };

    const currentSkinObj = items.find((i) => i.id === draftLook.skin_id) || eq;

    const html = `
      <div class="panel-header" style="flex-wrap:wrap;">
        <div>
          <div class="section-kicker"><i data-lucide="cpu"></i><span>Ангар кастомизации</span></div>
          <h2 style="font-size:1.7rem;">${esc(t("inventory.title"))}</h2>
          <p style="color:var(--text-secondary);font-size:0.92rem;">${esc(t("inventory.subtitle"))}</p>
        </div>
        <a href="/shop" data-link class="btn btn-secondary btn-sm">Открыть магазин</a>
      </div>

      <section class="panel customizer-grid" style="margin-bottom:26px;">
        <div style="display:flex;flex-direction:column;align-items:center;gap:14px;">
          <div class="robot-pedestal" style="width:100%;height:216px;">
            <div class="robot-idle-wrap" id="customizer-preview-svg">
              ${renderRobotSvg({ ...currentSkinObj, ...draftLook }, 182)}
            </div>
          </div>
          <div style="text-align:center;">
            <strong style="font-size:1.12rem;">${esc(eq.skin_name || "Neon Rookie")}</strong>
            <div class="meta-line" style="justify-content:center;margin-top:4px;">
              <span>Уровень ${data.player_level}</span>
              <span class="meta-sep">·</span>
              <span>Собрано скинов: ${items.length}</span>
            </div>
          </div>
          <button class="btn btn-primary" id="apply-custom-btn" style="width:100%;">${esc(t("inventory.applyLook"))}</button>
        </div>

        <div class="form-stack">
          <div>
            <div class="form-label" style="margin-bottom:10px;">${esc(t("inventory.glowColor"))}</div>
            <div class="swatch-row">
              ${(cosmetics.glow_colors || []).map((c) => `
                <button
                  class="swatch-btn ${draftLook.glow_color === c.value ? "active" : ""}"
                  style="background:${esc(c.value)};opacity:${c.unlocked ? "1" : "0.28"};"
                  data-glow="${esc(c.value)}"
                  ${c.unlocked ? "" : "disabled"}
                  title="${esc(c.label)} (Ур. ${c.required_level}+)"
                ></button>
              `).join("")}
            </div>
          </div>

          <div class="grid-3">
            <label class="form-field">
              <span class="form-label">${esc(t("inventory.visorStyle"))}</span>
              <select class="select" id="cust-visor">
                ${(cosmetics.visors || []).map((v) => `
                  <option value="${esc(v.value)}" ${draftLook.accessory_visor === v.value ? "selected" : ""} ${v.unlocked ? "" : "disabled"}>
                    ${esc(v.label)} ${v.unlocked ? "" : `(Ур. ${v.required_level})`}
                  </option>
                `).join("")}
              </select>
            </label>

            <label class="form-field">
              <span class="form-label">${esc(t("inventory.crestModule"))}</span>
              <select class="select" id="cust-crest">
                ${(cosmetics.crests || []).map((c) => `
                  <option value="${esc(c.value)}" ${draftLook.accessory_crest === c.value ? "selected" : ""} ${c.unlocked ? "" : "disabled"}>
                    ${esc(c.label)} ${c.unlocked ? "" : `(Ур. ${c.required_level})`}
                  </option>
                `).join("")}
              </select>
            </label>

            <label class="form-field">
              <span class="form-label">${esc(t("inventory.trailEffect"))}</span>
              <select class="select" id="cust-trail">
                ${(cosmetics.trails || []).map((tr) => `
                  <option value="${esc(tr.value)}" ${draftLook.trail_effect === tr.value ? "selected" : ""} ${tr.unlocked ? "" : "disabled"}>
                    ${esc(tr.label)} ${tr.unlocked ? "" : `(Ур. ${tr.required_level})`}
                  </option>
                `).join("")}
              </select>
            </label>
          </div>
        </div>
      </section>

      <h3 style="margin-bottom:14px;">${esc(t("inventory.skinsTab"))} (${items.length})</h3>
      <div class="skin-grid">
        ${items.map((s) => {
          const isEq = eq.skin_id === s.id;
          return `
            <article class="skin-card rarity-frame-${esc(s.rarity)} ${isEq ? "selected" : ""}">
              <div class="skin-preview-box">
                <div class="robot-idle-wrap">
                  ${renderRobotSvg(s, 114)}
                </div>
              </div>
              <div>
                <div class="meta-line">
                  <span class="rarity-${esc(s.rarity)}" style="font-weight:700;">${esc(rarityLabel(s.rarity))}</span>
                  <span class="meta-sep">·</span>
                  <span>${esc(s.chassis_shape)}</span>
                </div>
                <h4 style="margin:4px 0;">${esc(s.name)}</h4>
                <p style="font-size:0.84rem;color:var(--text-secondary);">${esc(localizedField(s, "description"))}</p>
              </div>
              <button class="btn ${isEq ? "btn-secondary" : "btn-primary"} btn-sm" data-equip-inv="${s.id}" ${isEq ? "disabled" : ""}>
                ${isEq ? esc(t("common.equipped")) : esc(t("common.equip"))}
              </button>
            </article>
          `;
        }).join("")}
      </div>
    `;

    root.innerHTML = renderWorkspaceShell(t("inventory.title"), html);
    renderIcons(root);

    const refreshPreview = () => {
      const box = document.getElementById("customizer-preview-svg");
      if (box) box.innerHTML = renderRobotSvg({ ...currentSkinObj, ...draftLook }, 182);
    };

    root.querySelectorAll("[data-glow]").forEach((btn) => {
      btn.addEventListener("click", () => {
        draftLook.glow_color = btn.getAttribute("data-glow");
        root.querySelectorAll("[data-glow]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        refreshPreview();
      });
    });

    document.getElementById("cust-visor")?.addEventListener("change", (e) => {
      draftLook.accessory_visor = e.target.value;
      refreshPreview();
    });
    document.getElementById("cust-crest")?.addEventListener("change", (e) => {
      draftLook.accessory_crest = e.target.value;
      refreshPreview();
    });
    document.getElementById("cust-trail")?.addEventListener("change", (e) => {
      draftLook.trail_effect = e.target.value;
      refreshPreview();
    });

    const applyBtn = document.getElementById("apply-custom-btn");
    applyBtn?.addEventListener("click", async () => {
      applyBtn.disabled = true;
      applyBtn.classList.add("is-loading");
      try {
        await api.post("/api/inventory/equip", draftLook);
        showToast("Кастомизация сохранена", "Новый облик робота активен на арене.", "success");
        await refreshSession();
        loadAndRender();
      } catch (err) {
        showToast("Ошибка", err.message, "error");
        applyBtn.disabled = false;
        applyBtn.classList.remove("is-loading");
      }
    });

    root.querySelectorAll("[data-equip-inv]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const sid = Number(btn.getAttribute("data-equip-inv"));
        btn.disabled = true;
        try {
          await api.post("/api/inventory/equip", { skin_id: sid });
          showToast("Скин надет", "Экипировка робота обновлена.", "success");
          await refreshSession();
          loadAndRender();
        } catch (err) {
          showToast("Ошибка", err.message, "error");
          btn.disabled = false;
        }
      });
    });
  };

  await loadAndRender();
}
