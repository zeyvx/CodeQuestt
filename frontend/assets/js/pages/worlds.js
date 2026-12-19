import { api } from "../api.js";
import { state, refreshSession } from "../state.js";
import { navigate } from "../router.js";
import { t, localizedField } from "../i18n/index.js";
import { esc, renderIcons } from "../utils/dom.js";
import { sound } from "../utils/sound.js";
import { celebrateRewards, showToast } from "../utils/toast.js";
import { renderPublicShell, renderWorkspaceShell } from "../components/nav.js";

function renderShellAuto(title, html) {
  return state.user ? renderWorkspaceShell(title, html) : renderPublicShell(title, html);
}

function _bezierPath(x1Pct, y1Pct, x2Pct, y2Pct, w = 1000, h = 560, mode = "smooth") {
  const x1 = x1Pct * (w / 100);
  const y1 = y1Pct * (h / 100);
  const x2 = x2Pct * (w / 100);
  const y2 = y2Pct * (h / 100);
  const dx = x2 - x1;
  const dy = y2 - y1;
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;

  if (mode === "orbital-ring") {
    // Arc gently around the orbital center (460, 280)
    const mx = (cx + 460 * 0.16) / 1.16;
    const my = (cy + 280 * 0.16) / 1.16;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }

  if (mode === "delta-reactor") {
    // Clean circuit bend biased smoothly toward destination
    const c1x = x1 + dx * 0.42;
    const c1y = y1 + dy * 0.08;
    const c2x = x2 - dx * 0.42;
    const c2y = y2 - dy * 0.08;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }

  if (mode === "constellation-web") {
    // Crisp slight-arc star-chart links
    const nx = -dy * 0.06;
    const ny = dx * 0.06;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${(cx + nx).toFixed(1)} ${(cy + ny).toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }

  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx.toFixed(1)} ${y1.toFixed(1)}, ${cx.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

// Deterministic background star positions so constellation maps stay sharp without flicker
const STAR_POINTS = [
  [52, 48, 1.4, 0.42], [118, 92, 1.0, 0.3], [186, 42, 1.2, 0.36], [260, 88, 0.9, 0.28],
  [345, 58, 1.6, 0.44], [412, 118, 1.0, 0.26], [534, 46, 1.3, 0.38], [612, 92, 1.1, 0.3],
  [694, 52, 1.5, 0.45], [786, 86, 1.0, 0.32], [866, 48, 1.4, 0.4], [942, 108, 1.1, 0.32],
  [66, 204, 1.0, 0.28], [164, 248, 1.2, 0.3], [326, 208, 0.9, 0.24], [568, 224, 1.0, 0.26],
  [764, 206, 1.3, 0.34], [928, 246, 1.1, 0.32], [74, 382, 1.2, 0.34], [176, 444, 1.5, 0.4],
  [248, 512, 1.0, 0.28], [358, 496, 1.3, 0.34], [478, 522, 1.0, 0.26], [596, 488, 1.4, 0.38],
  [704, 518, 1.1, 0.3], [818, 464, 1.5, 0.42], [906, 412, 1.0, 0.3], [948, 502, 1.2, 0.34],
  [38, 512, 1.1, 0.28], [392, 344, 0.9, 0.25], [628, 356, 1.1, 0.28], [842, 326, 0.9, 0.26],
];

function _starsSvg(color) {
  return `<g class="map-starfield" aria-hidden="true">
    ${STAR_POINTS.map(([cx, cy, r, op], i) => {
      const fill = i % 5 === 0 ? color : "#ffffff";
      return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" fill-opacity="${op}" class="map-star-dot" />`;
    }).join("")}
  </g>`;
}

function _renderGalaxyBackdrop() {
  return `
    <g class="map-ambient-layer" aria-hidden="true">
      <line x1="20" y1="280" x2="980" y2="280" class="map-axis-line" />
      <line x1="460" y1="16" x2="460" y2="544" class="map-axis-line" />
      <ellipse cx="460" cy="280" rx="430" ry="236" class="map-ambient-ring is-dashed" />
      <ellipse cx="460" cy="280" rx="305" ry="178" class="map-ambient-ring" />
      <ellipse cx="460" cy="280" rx="172" ry="104" class="map-ambient-ring is-soft" />
      <ellipse cx="460" cy="280" rx="68" ry="68" class="map-ambient-ring is-accent" />
      <ellipse cx="460" cy="280" rx="370" ry="120" transform="rotate(-14 460 280)" class="map-ecliptic-arc" />
      <ellipse cx="460" cy="280" rx="370" ry="120" transform="rotate(14 460 280)" class="map-ecliptic-arc is-alt" />
      ${_starsSvg("#22D3EE")}
    </g>
  `;
}

function _renderSectorBackdrop(topoKey, color = "#22D3EE") {
  const safeColor = esc(color || "#22D3EE");
  if (topoKey === "twin-helix") {
    const waveA = "M 40 280 C 145 70, 265 70, 360 190 S 520 420, 630 220 S 815 95, 960 280";
    const waveB = "M 40 280 C 145 490, 265 490, 360 370 S 520 140, 630 340 S 815 465, 960 280";
    return `
      <g class="map-ambient-layer" aria-hidden="true" style="--ambient-color:${safeColor};">
        <line x1="40" y1="280" x2="960" y2="280" class="map-axis-line" />
        <path d="${waveA}" class="map-helix-strand is-a" />
        <path d="${waveB}" class="map-helix-strand is-b" />
        <circle cx="480" cy="280" r="88" class="map-ambient-ring is-accent" />
        <circle cx="480" cy="280" r="144" class="map-ambient-ring is-dashed" />
        <circle cx="920" cy="280" r="62" class="map-boss-halo" />
        ${_starsSvg(safeColor)}
      </g>
    `;
  }

  if (topoKey === "delta-reactor") {
    return `
      <g class="map-ambient-layer" aria-hidden="true" style="--ambient-color:${safeColor};">
        <line x1="40" y1="280" x2="960" y2="280" class="map-axis-line" />
        <line x1="460" y1="18" x2="460" y2="542" class="map-axis-line" />
        <polygon points="460,44 745,280 460,516 175,280" class="map-reactor-frame" />
        <polygon points="460,104 672,280 460,456 248,280" class="map-reactor-frame is-inner" />
        <circle cx="460" cy="280" r="220" class="map-ambient-ring is-dashed" />
        <circle cx="460" cy="280" r="134" class="map-ambient-ring is-accent" />
        <circle cx="460" cy="280" r="66" class="map-ambient-ring" />
        <circle cx="920" cy="280" r="62" class="map-boss-halo" />
        ${_starsSvg(safeColor)}
      </g>
    `;
  }

  if (topoKey === "orbital-ring") {
    return `
      <g class="map-ambient-layer" aria-hidden="true" style="--ambient-color:${safeColor};">
        <line x1="40" y1="280" x2="960" y2="280" class="map-axis-line" />
        <line x1="460" y1="18" x2="460" y2="542" class="map-axis-line" />
        <ellipse cx="460" cy="280" rx="390" ry="222" class="map-ambient-ring is-dashed" />
        <ellipse cx="460" cy="280" rx="285" ry="188" class="map-ambient-ring is-accent" />
        <ellipse cx="460" cy="280" rx="188" ry="128" class="map-ambient-ring" />
        <circle cx="460" cy="280" r="72" class="map-ambient-ring is-accent" />
        <circle cx="920" cy="280" r="62" class="map-boss-halo" />
        ${_starsSvg(safeColor)}
      </g>
    `;
  }

  // constellation-web (default neural star-chart)
  return `
    <g class="map-ambient-layer" aria-hidden="true" style="--ambient-color:${safeColor};">
      <line x1="40" y1="280" x2="960" y2="280" class="map-axis-line" />
      <line x1="410" y1="18" x2="410" y2="542" class="map-axis-line is-soft" />
      <line x1="600" y1="18" x2="600" y2="542" class="map-axis-line is-soft" />
      <circle cx="410" cy="280" r="142" class="map-ambient-ring is-dashed" />
      <circle cx="410" cy="280" r="66" class="map-ambient-ring is-accent" />
      <circle cx="600" cy="308" r="126" class="map-ambient-ring is-dashed" />
      <circle cx="600" cy="308" r="58" class="map-ambient-ring is-accent" />
      <circle cx="920" cy="280" r="62" class="map-boss-halo" />
      ${_starsSvg(safeColor)}
    </g>
  `;
}

function _bindEdgeHover(container, nodeAttr, edgeSelector) {
  const nodes = container.querySelectorAll(`[${nodeAttr}]`);
  const edges = container.querySelectorAll(edgeSelector);
  nodes.forEach((node) => {
    const id = node.getAttribute(nodeAttr);
    node.addEventListener("mouseenter", () => {
      edges.forEach((e) => {
        if (e.dataset.from === id || e.dataset.to === id) {
          e.classList.add("is-hover-highlight");
        }
      });
    });
    node.addEventListener("mouseleave", () => {
      edges.forEach((e) => e.classList.remove("is-hover-highlight"));
    });
  });
}

// ---------------------------------------------------------------------------
// 1. GALAXY CONSTELLATION ATLAS (/worlds)
// ---------------------------------------------------------------------------

export async function renderWorldsMap(root) {
  root.innerHTML = renderShellAuto(t("nav.worlds"), `<div class="panel"><div class="skeleton-line" style="width:45%;"></div></div>`);
  let worlds = [];
  let edges = [];
  let routeEdges = [];
  try {
    const res = await api.get("/api/worlds");
    worlds = res.worlds || [];
    edges = res.edges || [];
    routeEdges = res.route_edges || [];
  } catch (err) {
    root.innerHTML = renderShellAuto(t("nav.worlds"), `<div class="form-error">${esc(err.message)}</div>`);
    return;
  }

  const totalMissions = worlds.reduce((acc, w) => acc + (w.total_levels || 0), 0);
  const completedMissions = worlds.reduce((acc, w) => acc + (w.completed_levels || 0), 0);
  const totalStars = worlds.reduce((acc, w) => acc + (w.stars_earned || 0), 0);
  const maxStars = worlds.reduce((acc, w) => acc + (w.max_stars || 0), 0);

  let viewMode = localStorage.getItem("cq_worlds_view") || "constellation";
  const nextWorld =
    worlds.find((w) => w.is_unlocked && !w.boss_defeated) ||
    worlds.find((w) => w.is_unlocked) ||
    worlds[0];
  let selectedId = nextWorld ? nextWorld.id : null;

  function draw() {
    const byOrder = new Map(worlds.map((w) => [w.order_index, w]));
    const selected = worlds.find((w) => w.id === selectedId) || worlds[0];
    const selPct = selected && selected.total_levels > 0
      ? Math.round((selected.completed_levels / selected.total_levels) * 100)
      : 0;

    const constellationHtml = `
      <div class="galaxy-workspace">
        <div class="panel map-stage-panel">
          <div class="map-stage-topbar">
            <div class="meta-line">
              <span style="color:var(--cyan);font-weight:700;">Галактическое созвездие</span>
              <span class="meta-sep">·</span>
              <span>Победите босса сектора, чтобы открыть следующий</span>
            </div>
            <div class="map-legend">
              <span class="legend-item"><span class="legend-dot is-active"></span>Открыт</span>
              <span class="legend-item"><span class="legend-dot is-done"></span>Покорён</span>
              <span class="legend-item"><span class="legend-dot is-locked"></span>Закрыт</span>
              <span class="legend-item"><span class="legend-line"></span>Маршрут</span>
            </div>
          </div>

          <div class="map-stage-scroll">
            <div class="galaxy-stage" role="region" aria-label="Карта галактики миров">
              <svg class="map-conduit-svg" viewBox="0 0 1000 560" preserveAspectRatio="none" aria-hidden="true">
                ${_renderGalaxyBackdrop()}
                <g class="conduit-layer-web">
                  ${edges.map(([fromOrd, toOrd]) => {
                    const a = byOrder.get(fromOrd);
                    const b = byOrder.get(toOrd);
                    if (!a || !b) return "";
                    const isLive = a.boss_defeated || (a.is_unlocked && b.is_unlocked);
                    const isHighlight = selected && (selected.order_index === fromOrd || selected.order_index === toOrd);
                    return `<path d="${_bezierPath(a.x, a.y, b.x, b.y, 1000, 560, "constellation-web")}"
                      data-from="${a.id}" data-to="${b.id}"
                      class="conduit-path conduit-web ${isLive ? "is-live" : "is-locked"} ${isHighlight ? "is-highlight" : ""}"
                      style="--conduit-color:${esc(b.theme_color || "#22D3EE")};" />`;
                  }).join("")}
                </g>
                <g class="conduit-layer-route">
                  ${routeEdges.map(([fromOrd, toOrd]) => {
                    const a = byOrder.get(fromOrd);
                    const b = byOrder.get(toOrd);
                    if (!a || !b) return "";
                    const routeCls = a.boss_defeated
                      ? "is-done"
                      : (a.is_unlocked ? "is-active" : "is-locked");
                    return `<path d="${_bezierPath(a.x, a.y, b.x, b.y, 1000, 560, "smooth")}"
                      data-from="${a.id}" data-to="${b.id}"
                      class="conduit-path conduit-route ${routeCls}"
                      style="--conduit-color:${esc(a.theme_color || "#22D3EE")};" />`;
                  }).join("")}
                </g>
              </svg>

              ${worlds.map((w) => {
                const pct = w.total_levels > 0 ? Math.round((w.completed_levels / w.total_levels) * 100) : 0;
                const isSelected = selected && w.id === selected.id;
                const isNext = nextWorld && w.id === nextWorld.id && !w.boss_defeated && w.is_unlocked;
                const stateCls = w.boss_defeated ? "is-done" : (w.is_unlocked ? "is-unlocked" : "is-locked");
                return `
                  <button type="button"
                    class="galaxy-node ${stateCls} ${isNext ? "is-next" : ""} ${isSelected ? "is-selected" : ""}"
                    data-select-world="${w.id}"
                    style="left:${w.x}%;top:${w.y}%;--world-color:${esc(w.theme_color || "#7C5CFF")};"
                    aria-label="Сектор ${w.order_index}: ${esc(localizedField(w, "title"))}">
                    <span class="galaxy-node-ring">
                      <span class="galaxy-node-num">${String(w.order_index).padStart(2, "0")}</span>
                    </span>
                    <span class="galaxy-node-body">
                      <span class="galaxy-node-title">${esc(localizedField(w, "title"))}</span>
                      <span class="galaxy-node-meta tabular-nums">${w.completed_levels}/${w.total_levels} · ${pct}%</span>
                    </span>
                    ${w.boss_defeated
                      ? `<span class="node-corner-icon is-done" title="Босс побеждён"><i data-lucide="crown"></i></span>`
                      : (!w.is_unlocked
                        ? `<span class="node-corner-icon is-locked" title="Закрыт"><i data-lucide="lock"></i></span>`
                        : "")}
                  </button>
                `;
              }).join("")}
            </div>
          </div>
        </div>

        ${selected ? `
          <aside class="panel map-inspector-panel" style="--world-color:${esc(selected.theme_color || "#7C5CFF")};">
            <div class="inspector-header">
              <div class="world-sector-num">${String(selected.order_index).padStart(2, "0")}</div>
              <div style="min-width:0;">
                <div class="meta-line">
                  <span>${esc(selected.wing_label_ru || "Сектор")}</span>
                  <span class="meta-sep">·</span>
                  <span style="color:${selected.is_unlocked ? "var(--success)" : "var(--text-muted)"};font-weight:700;">
                    ${selected.boss_defeated ? "Покорён" : (selected.is_unlocked ? esc(t("common.unlocked")) : esc(t("common.locked")))}
                  </span>
                </div>
                <h3 style="font-size:1.35rem;margin-top:4px;">${esc(localizedField(selected, "title"))}</h3>
              </div>
            </div>

            <p style="color:var(--text-secondary);font-size:0.92rem;line-height:1.58;">${esc(localizedField(selected, "description"))}</p>

            <div class="inspector-topics">
              ${(selected.topics || []).map((tp) => `<span class="topic-chip">${esc(tp)}</span>`).join("")}
            </div>

            <div class="inspector-stats cols-2">
              <div class="inspector-stat">
                <span class="hud-metric-label">Миссии</span>
                <span class="tabular-nums" style="font-weight:700;">${selected.completed_levels} / ${selected.total_levels}</span>
              </div>
              <div class="inspector-stat">
                <span class="hud-metric-label">Звёзды</span>
                <span class="tabular-nums" style="font-weight:700;color:var(--warning);">${selected.stars_earned} ★</span>
              </div>
            </div>

            <div class="progress-track">
              <div class="progress-fill" style="width:${selPct}%;background:${esc(selected.theme_color || "var(--primary)")};"></div>
            </div>

            ${!selected.is_unlocked && selected.unlock_rule_ru ? `
              <div class="panel-subtle" style="font-size:0.84rem;color:var(--text-secondary);">
                <strong style="color:var(--text-main);">Условие открытия:</strong> ${esc(selected.unlock_rule_ru)}
              </div>
            ` : ""}

            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:auto;">
              <a href="/worlds/${selected.id}" data-link class="btn ${selected.is_unlocked ? "btn-primary" : "btn-secondary"}" style="flex:1;">
                <span>Открыть карту сектора</span>
                <i data-lucide="arrow-right"></i>
              </a>
            </div>
          </aside>
        ` : ""}
      </div>
    `;

    const gridHtml = `
      <div class="world-grid">
        ${worlds.map((w) => {
          const pct = w.total_levels > 0 ? Math.round((w.completed_levels / w.total_levels) * 100) : 0;
          return `
            <article class="world-card ${w.is_unlocked ? "" : "locked"}" style="--world-color:${esc(w.theme_color || "#7C5CFF")};">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px;">
                <div style="display:flex;align-items:center;gap:14px;min-width:0;">
                  <div class="world-sector-num">${String(w.order_index).padStart(2, "0")}</div>
                  <div style="min-width:0;">
                    <div class="meta-line">
                      <span>${esc(w.wing_label_ru || "Сектор")}</span>
                      <span class="meta-sep">·</span>
                      <span>${w.boss_defeated ? "Босс побеждён" : `Этап ${w.order_index}`}</span>
                    </div>
                    <h3 style="font-size:1.22rem;margin-top:4px;">${esc(localizedField(w, "title"))}</h3>
                  </div>
                </div>
                <span style="font-size:0.82rem;font-weight:700;color:${w.is_unlocked ? "var(--success)" : "var(--text-muted)"};white-space:nowrap;">
                  ${w.is_unlocked ? esc(t("common.unlocked")) : esc(t("common.locked"))}
                </span>
              </div>

              <p style="color:var(--text-secondary);font-size:0.92rem;">${esc(localizedField(w, "description"))}</p>

              <div class="progress-track">
                <div class="progress-fill" style="width:${pct}%;background:${esc(w.theme_color || "var(--primary)")};"></div>
              </div>

              <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
                <div class="meta-line tabular-nums">
                  <span>${w.completed_levels}/${w.total_levels} миссий</span>
                  <span class="meta-sep">·</span>
                  <span style="color:var(--warning);">${w.stars_earned} ★</span>
                </div>
                <a href="/worlds/${w.id}" data-link class="btn ${w.is_unlocked ? "btn-primary" : "btn-secondary"} btn-sm">
                  <span>Открыть сектор</span>
                  <i data-lucide="arrow-right"></i>
                </a>
              </div>
            </article>
          `;
        }).join("")}
      </div>
    `;

    const inner = `
      <div class="${state.user ? "" : "public-page-container"}">
        <section class="world-constellation-header">
          <div>
            <div class="section-kicker"><i data-lucide="compass"></i><span>Галактическая навигация</span></div>
            <h2 class="section-title" style="margin-bottom:6px;">${esc(t("landing.worldsTitle"))}</h2>
            <p class="section-sub">${esc(t("landing.worldsSub"))}</p>
          </div>
          <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;">
            <div class="hud-metric-strip" style="display:flex;">
              <div class="hud-metric"><span class="hud-metric-label">Миссии</span><span class="hud-metric-val tabular-nums">${completedMissions} / ${totalMissions}</span></div>
              <div class="hud-metric"><span class="hud-metric-label">Звёзды</span><span class="hud-metric-val tabular-nums" style="color:var(--warning);">${totalStars} / ${maxStars} ★</span></div>
            </div>
            <div class="view-toggle-group" role="tablist" aria-label="Вид карты миров">
              <button type="button" class="btn btn-sm ${viewMode === "constellation" ? "btn-primary" : "btn-secondary"}" data-worlds-view="constellation">
                <i data-lucide="git-fork"></i>
                <span>Карта секторов</span>
              </button>
              <button type="button" class="btn btn-sm ${viewMode === "list" ? "btn-primary" : "btn-secondary"}" data-worlds-view="list">
                <i data-lucide="layout-grid"></i>
                <span>Секторы</span>
              </button>
            </div>
          </div>
        </section>

        ${viewMode === "constellation" ? constellationHtml : gridHtml}
      </div>
    `;

    root.innerHTML = renderShellAuto(t("nav.worlds"), inner);
    renderIcons(root);

    root.querySelectorAll("[data-worlds-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        viewMode = btn.getAttribute("data-worlds-view") || "constellation";
        localStorage.setItem("cq_worlds_view", viewMode);
        draw();
      });
    });

    root.querySelectorAll("[data-select-world]").forEach((node) => {
      node.addEventListener("click", () => {
        const wid = Number(node.getAttribute("data-select-world"));
        if (wid === selectedId) {
          navigate(`/worlds/${wid}`);
          return;
        }
        selectedId = wid;
        draw();
      });
    });

    _bindEdgeHover(root, "data-select-world", ".conduit-web");
  }

  draw();
}

// ---------------------------------------------------------------------------
// 2. SECTOR CIRCUIT MAP (/worlds/:id) — sequential mission progression 01 -> 11
// ---------------------------------------------------------------------------

export async function renderWorldDetails(root, worldId) {
  root.innerHTML = renderShellAuto("Сектор", `<div class="panel">${t("common.loading")}</div>`);

  async function loadAndRender(preserveSelection = null) {
    let data;
    try {
      data = await api.get(`/api/worlds/${worldId}/levels`);
    } catch (err) {
      root.innerHTML = renderShellAuto("Сектор", `<div class="form-error">${esc(err.message)}</div>`);
      return;
    }

    const w = data.world;
    const levels = data.levels || [];
    const topology = data.topology || {
      key: "twin-helix",
      name_ru: "Двойная спираль",
      edges: [],
      route_edges: [],
      min_completed_for_boss: 10,
      boss_gate_any: [10],
      completed_count: 0,
    };
    const webEdges = topology.edges || [];
    const routeEdges = topology.route_edges || [];

    const byOrder = new Map(levels.map((l) => [l.order_index, l]));
    let viewMode = localStorage.getItem("cq_sector_view") || "circuit";

    const nextMission =
      levels.find((l) => l.status === "unlocked" && !l.is_boss) ||
      levels.find((l) => l.status === "unlocked") ||
      null;

    const defaultMission = nextMission || levels[0];
    let selectedItem = preserveSelection || (defaultMission ? { kind: "mission", order: defaultMission.order_index } : null);

    function draw() {
      const activeMission = selectedItem?.kind === "mission" ? byOrder.get(selectedItem.order) : null;

      const bossLevel = levels.find((l) => l.is_boss);
      const bossReady = bossLevel && bossLevel.status !== "locked";
      const remainingForBoss = Math.max(0, (topology.min_completed_for_boss || 10) - (topology.completed_count || 0));

      const circuitHtml = `
        <div class="sector-workspace" style="--world-color:${esc(w.theme_color || "#7C5CFF")};">
          <div class="panel map-stage-panel">
            <div class="map-stage-topbar">
              <div class="meta-line">
                <span style="color:var(--cyan);font-weight:700;">Топология: ${esc(topology.name_ru)}</span>
                <span class="meta-sep">·</span>
                <span>${bossReady
                  ? "Босс сектора разблокирован!"
                  : `Пошаговый маршрут: до Босса осталось миссий: ${remainingForBoss}`}</span>
              </div>
              <div class="map-legend">
                <span class="legend-item"><span class="legend-dot is-active"></span>Открыта</span>
                <span class="legend-item"><span class="legend-dot is-done"></span>Пройдена</span>
                <span class="legend-item"><span class="legend-dot is-locked"></span>Закрыта</span>
                <span class="legend-item"><span class="legend-line"></span>Маршрут</span>
              </div>
            </div>

            <div class="map-stage-scroll">
              <div class="sector-map-stage topo-${esc(topology.key || "twin-helix")}" role="region" aria-label="Схема миссий сектора">
                <svg class="map-conduit-svg" viewBox="0 0 1000 560" preserveAspectRatio="none" aria-hidden="true">
                  ${_renderSectorBackdrop(topology.key || "twin-helix", w.theme_color)}
                  <g class="conduit-layer-web">
                    ${webEdges.map(([fromOrd, toOrd]) => {
                      const a = byOrder.get(fromOrd);
                      const b = byOrder.get(toOrd);
                      if (!a || !b) return "";
                      const isLive = a.status === "completed" || (a.status !== "locked" && b.status !== "locked");
                      const isHighlight = activeMission && (activeMission.order_index === fromOrd || activeMission.order_index === toOrd);
                      return `<path d="${_bezierPath(a.x, a.y, b.x, b.y, 1000, 560, topology.key || "smooth")}"
                        data-from="${fromOrd}" data-to="${toOrd}"
                        class="conduit-path conduit-web ${isLive ? "is-live" : "is-locked"} ${isHighlight ? "is-highlight" : ""}"
                        style="--conduit-color:${esc(w.theme_color || "#22D3EE")};" />`;
                    }).join("")}
                  </g>
                  <g class="conduit-layer-route">
                    ${routeEdges.map(([fromOrd, toOrd]) => {
                      const a = byOrder.get(fromOrd);
                      const b = byOrder.get(toOrd);
                      if (!a || !b) return "";
                      const routeCls = (a.status === "completed" && b.status === "completed")
                        ? "is-done"
                        : ((a.status === "completed" && b.status === "unlocked")
                          ? "is-active"
                          : "is-locked");
                      return `<path d="${_bezierPath(a.x, a.y, b.x, b.y, 1000, 560, topology.key === "orbital-ring" ? "orbital-ring" : "smooth")}"
                        data-from="${fromOrd}" data-to="${toOrd}"
                        class="conduit-path conduit-route ${routeCls}"
                        style="--conduit-color:${esc(w.theme_color || "#22D3EE")};" />`;
                    }).join("")}
                  </g>
                </svg>

                ${levels.map((lvl) => {
                  const isLocked = lvl.status === "locked" || !state.user;
                  const isSelected = activeMission && activeMission.id === lvl.id;
                  const isNext = state.user && nextMission && lvl.id === nextMission.id;
                  const roleCls = lvl.is_boss ? "is-boss" : `role-${lvl.role || "branch"}`;
                  const statusCls = lvl.status === "completed" ? "is-done" : (isLocked ? "is-locked" : "is-unlocked");
                  const starsDots = [1, 2, 3].map((i) => `<span class="node-star ${i <= lvl.stars ? "lit" : ""}">★</span>`).join("");

                  return `
                    <button type="button"
                      class="sector-node ${roleCls} ${statusCls} ${isNext ? "is-next" : ""} ${isSelected ? "is-selected" : ""}"
                      data-node-mission="${lvl.order_index}"
                      style="left:${lvl.x}%;top:${lvl.y}%;"
                      aria-label="${lvl.is_boss ? "Босс" : `Миссия ${lvl.order_index}`}: ${esc(localizedField(lvl, "title"))}">
                      <span class="sector-node-badge">
                        ${lvl.is_boss ? `<i data-lucide="skull"></i>` : String(lvl.order_index).padStart(2, "0")}
                      </span>
                      <span class="sector-node-label">${esc(localizedField(lvl, "title"))}</span>
                      <span class="sector-node-stars">${starsDots}</span>
                    </button>
                  `;
                }).join("")}
              </div>
            </div>
          </div>

          <aside class="panel map-inspector-panel">
            ${_renderMissionInspector(activeMission, levels, topology, w)}
          </aside>
        </div>
      `;

      const listHtml = `
        <div class="level-list">
          ${levels.map((lvl) => {
            const isLocked = lvl.status === "locked" || !state.user;
            const starsHtml = [1, 2, 3].map((i) => `<span style="color:${i <= lvl.stars ? "var(--warning)" : "var(--text-muted)"};">★</span>`).join("");
            return `
              <article class="level-card ${lvl.is_boss ? "boss" : ""} ${isLocked ? "locked" : ""}">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <span class="meta-line">
                    <span style="${lvl.is_boss ? "color:var(--warning);font-weight:700;" : ""}">${lvl.is_boss ? esc(t("common.boss")) : `Миссия ${lvl.order_index}`}</span>
                    <span class="meta-sep">·</span>
                    <span>${esc(lvl.concept_tag)}</span>
                  </span>
                  <span style="font-size:0.98rem;">${starsHtml}</span>
                </div>
                <h3 style="font-size:1.08rem;">${esc(localizedField(lvl, "title"))}</h3>
                <p style="font-size:0.86rem;color:var(--text-secondary);flex:1;">${esc(lvl.goal_ru)}</p>
                <div class="meta-line tabular-nums">
                  <span>+${lvl.xp_reward} XP</span>
                  <span class="meta-sep">·</span>
                  <span>+${lvl.coin_reward} BC</span>
                  <span class="meta-sep">·</span>
                  <span>Par: ${lvl.par_commands}</span>
                </div>
                <div style="display:flex;gap:10px;margin-top:4px;flex-wrap:wrap;">
                  ${state.user
                    ? (lvl.status === "locked"
                      ? `<button class="btn btn-secondary btn-sm" disabled>${esc(t("common.locked"))}</button>`
                      : `<a href="/levels/${lvl.id}" data-link class="btn btn-secondary btn-sm">Брифинг</a>
                         <a href="/arena/${lvl.id}" data-link class="btn btn-primary btn-sm">${esc(t("common.play"))}</a>`)
                    : `<a href="/login" data-link class="btn btn-primary btn-sm">Войти для игры</a>`
                  }
                </div>
              </article>
            `;
          }).join("")}
        </div>
      `;

      const inner = `
        <div class="${state.user ? "" : "public-page-container"}">
          <div class="world-detail-hero" style="--world-color:${esc(w.theme_color || "#7C5CFF")};">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:18px;flex-wrap:wrap;position:relative;z-index:1;">
              <div>
                <div class="meta-line" style="margin-bottom:10px;">
                  <a href="/worlds" data-link style="color:var(--cyan);font-weight:600;">Галактика миров</a>
                  <span class="meta-sep">·</span>
                  <span>Сектор ${String(w.order_index).padStart(2, "0")}</span>
                  <span class="meta-sep">·</span>
                  <span>Топология: ${esc(topology.name_ru)}</span>
                </div>
                <h2 style="font-size:1.95rem;margin-bottom:10px;">${esc(localizedField(w, "title"))}</h2>
                <p style="color:var(--text-secondary);max-width:72ch;">${esc(localizedField(w, "description"))}</p>
                <div class="meta-line" style="margin-top:14px;">
                  ${(w.topics || []).map((tp) => `<span>${esc(tp)}</span>`).join('<span class="meta-sep">·</span>')}
                </div>
              </div>

              <div class="view-toggle-group">
                <button type="button" class="btn btn-sm ${viewMode === "circuit" ? "btn-primary" : "btn-secondary"}" data-sector-view="circuit">
                  <i data-lucide="network"></i>
                  <span>Нейрокарта</span>
                </button>
                <button type="button" class="btn btn-sm ${viewMode === "list" ? "btn-primary" : "btn-secondary"}" data-sector-view="list">
                  <i data-lucide="list"></i>
                  <span>Список</span>
                </button>
              </div>
            </div>
          </div>

          ${viewMode === "circuit" ? circuitHtml : listHtml}
        </div>
      `;

      root.innerHTML = renderShellAuto(localizedField(w, "title"), inner);
      renderIcons(root);

      root.querySelectorAll("[data-sector-view]").forEach((btn) => {
        btn.addEventListener("click", () => {
          viewMode = btn.getAttribute("data-sector-view") || "circuit";
          localStorage.setItem("cq_sector_view", viewMode);
          draw();
        });
      });

      root.querySelectorAll("[data-node-mission]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const order = Number(btn.getAttribute("data-node-mission"));
          selectedItem = { kind: "mission", order };
          draw();
        });
      });

      _bindEdgeHover(root, "data-node-mission", ".conduit-web");
    }

    draw();
  }

  await loadAndRender();
}

function _renderMissionInspector(lvl, levels, topology, world) {
  if (!lvl) {
    return `<p style="color:var(--text-secondary);">Выберите любой узел на схеме сектора.</p>`;
  }
  const isLocked = lvl.status === "locked" || !state.user;
  const starsHtml = [1, 2, 3].map((i) => `<span style="font-size:1.1rem;color:${i <= lvl.stars ? "var(--warning)" : "var(--text-muted)"};">★</span>`).join("");
  const prereqTitles = (lvl.prereqs || [])
    .map((ord) => levels.find((l) => l.order_index === ord))
    .filter(Boolean)
    .map((l) => `#${l.order_index} ${localizedField(l, "title")}`);

  return `
    <div class="inspector-header">
      <div class="world-sector-num">${lvl.is_boss ? "★" : String(lvl.order_index).padStart(2, "0")}</div>
      <div style="min-width:0;">
        <div class="meta-line">
          <span style="${lvl.is_boss ? "color:var(--warning);font-weight:700;" : "color:var(--cyan);font-weight:600;"}">
            ${lvl.is_boss ? esc(t("common.boss")) : `Миссия ${lvl.order_index}`}
          </span>
          <span class="meta-sep">·</span>
          <span>${esc(lvl.concept_tag)}</span>
        </div>
        <h3 style="font-size:1.28rem;margin-top:4px;">${esc(localizedField(lvl, "title"))}</h3>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;">
      <span style="font-size:0.84rem;color:${isLocked ? "var(--text-muted)" : (lvl.status === "completed" ? "var(--success)" : "var(--cyan)")};font-weight:700;">
        ${!state.user ? "Нужен вход в аккаунт" : (lvl.status === "completed" ? "Пройдено" : (lvl.status === "unlocked" ? "Доступно для запуска" : "Заблокировано"))}
      </span>
      <span>${starsHtml}</span>
    </div>

    <p style="color:var(--text-secondary);font-size:0.92rem;line-height:1.56;">${esc(lvl.goal_ru)}</p>

    <div class="inspector-stats">
      <div class="inspector-stat">
        <span class="hud-metric-label">Награда</span>
        <span class="tabular-nums" style="font-weight:700;color:var(--cyan);">+${lvl.xp_reward} XP</span>
      </div>
      <div class="inspector-stat">
        <span class="hud-metric-label">Монеты</span>
        <span class="tabular-nums" style="font-weight:700;color:var(--warning);">+${lvl.coin_reward} BC</span>
      </div>
      <div class="inspector-stat">
        <span class="hud-metric-label">Par</span>
        <span class="tabular-nums" style="font-weight:700;">${lvl.par_commands} ком.</span>
      </div>
    </div>

    ${isLocked ? `
      <div class="panel-subtle" style="font-size:0.84rem;color:var(--text-secondary);">
        ${!world.is_unlocked
          ? esc(world.unlock_rule_ru || "Сначала победите босса предыдущего сектора.")
          : (lvl.is_boss
            ? `Для вызова Босса пройдите предыдущие 10 миссий сектора (${topology.completed_count}/10).`
            : (prereqTitles.length
              ? `Откроется после прохождения миссии: ${esc(prereqTitles.join(", "))}.`
              : "Сначала откройте этот сектор."))}
      </div>
    ` : ""}

    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:auto;">
      ${state.user
        ? (lvl.status === "locked"
          ? `<button class="btn btn-secondary" style="width:100%;" disabled>${esc(t("common.locked"))}</button>`
          : `<a href="/levels/${lvl.id}" data-link class="btn btn-secondary" style="flex:1;">Брифинг</a>
             <a href="/arena/${lvl.id}" data-link class="btn btn-primary" style="flex:1;">
               <i data-lucide="play"></i>
               <span>${esc(t("common.play"))}</span>
             </a>`)
        : `<a href="/login" data-link class="btn btn-primary" style="width:100%;">Войти для запуска</a>`
      }
    </div>
  `;
}

// ---------------------------------------------------------------------------
// 4. MISSION BRIEFING (/levels/:id)
// ---------------------------------------------------------------------------

export async function renderLevelDetails(root, levelId) {
  root.innerHTML = renderWorkspaceShell("Миссия", `<div class="panel">${t("common.loading")}</div>`);
  let res;
  try {
    res = await api.get(`/api/levels/${levelId}`);
  } catch (err) {
    root.innerHTML = renderWorkspaceShell("Миссия", `<div class="form-error">${esc(err.message)}</div>`);
    return;
  }

  const lvl = res.level;
  const prog = res.progress;

  const html = `
    <div class="panel" style="max-width:880px;margin:0 auto;">
      <div class="section-kicker"><i data-lucide="file-code-2"></i><span>Брифинг миссии</span></div>
      <div class="meta-line" style="margin-bottom:10px;">
        <a href="/worlds/${lvl.world_id}" data-link style="color:var(--cyan);font-weight:600;">${esc(localizedField(lvl, "world_title") || lvl.world_title_ru)}</a>
        <span class="meta-sep">·</span>
        <span>${lvl.is_boss ? esc(t("common.boss")) : `Узел ${lvl.order_index}`}</span>
        <span class="meta-sep">·</span>
        <span>${esc(lvl.concept_tag)}</span>
      </div>
      <h2 style="font-size:1.9rem;margin-bottom:10px;">${esc(localizedField(lvl, "title"))}</h2>
      <p style="color:var(--text-secondary);margin-bottom:20px;line-height:1.65;">${esc(lvl.story_ru)}</p>

      <div class="grid-2" style="margin-bottom:22px;">
        <div class="panel-subtle">
          <div style="font-weight:700;margin-bottom:6px;">${esc(t("arena.goal"))}</div>
          <p style="color:var(--text-secondary);font-size:0.92rem;">${esc(lvl.goal_ru)}</p>
          ${lvl.instructions_ru ? `<p style="color:var(--cyan);font-size:0.86rem;margin-top:8px;">${esc(lvl.instructions_ru)}</p>` : ""}
        </div>
        <div class="panel-subtle">
          <div style="font-weight:700;margin-bottom:6px;">${esc(t("arena.commands"))}</div>
          <div style="font-family:var(--font-mono);font-size:0.84rem;color:var(--cyan);display:flex;flex-wrap:wrap;gap:8px;">
            ${(lvl.allowed_commands || []).map((c) => `<code>${esc(c)}</code>`).join("")}
          </div>
          <div class="meta-line tabular-nums" style="margin-top:14px;">
            <span>Награда: +${lvl.xp_reward} XP · +${lvl.coin_reward} BC</span>
            <span class="meta-sep">·</span>
            <span>Рекорд команд: ${prog.best_commands ?? "—"}</span>
          </div>
        </div>
      </div>

      <div style="display:flex;gap:12px;flex-wrap:wrap;">
        <a href="/arena/${lvl.id}" data-link class="btn btn-primary btn-lg">
          <i data-lucide="play"></i>
          <span>Запустить игровую арену</span>
        </a>
        <a href="/worlds/${lvl.world_id}" data-link class="btn btn-secondary btn-lg">${esc(t("common.back"))}</a>
      </div>
    </div>
  `;

  root.innerHTML = renderWorkspaceShell(localizedField(lvl, "title"), html);
  renderIcons(root);
}
