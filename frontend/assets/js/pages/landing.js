import { api } from "../api.js";
import { state } from "../state.js";
import { t, localizedField } from "../i18n/index.js";
import { esc, renderIcons } from "../utils/dom.js";
import { renderRobotSvg } from "../utils/robotSvg.js";
import { renderPublicShell } from "../components/nav.js";

let heroResizeHandler = null;
let heroRafId = null;

export function cleanupLanding() {
  if (heroResizeHandler) {
    window.removeEventListener("resize", heroResizeHandler);
    heroResizeHandler = null;
  }
  if (heroRafId !== null) {
    cancelAnimationFrame(heroRafId);
    heroRafId = null;
  }
}

const HERO_MODELS = [
  {
    skin_slug: "neon-rookie",
    name: "Neon Rookie",
    rarity: "common",
    primary_color: "#2A3457",
    secondary_color: "#18203B",
    accent_color: "#22D3EE",
    glow_color: "#22D3EE",
    accessory_crest: "antenna",
    sector: "Мир 1 · Долина Синтаксиса",
    code: `repeat(4):
    when has_item():
        collect()
    move()`,
  },
  {
    skin_slug: "cyber-samurai",
    name: "Cyber Samurai",
    rarity: "epic",
    primary_color: "#991B1B",
    secondary_color: "#18181B",
    accent_color: "#F87171",
    glow_color: "#FB7185",
    visor_style: "slit",
    sector: "Мир 5 · Кузница Функций",
    code: `task breach_gate():
    during not at_goal():
        when scan() == "terminal":
            interact()
        move()`,
  },
  {
    skin_slug: "singularity",
    name: "Singularity",
    rarity: "legendary",
    primary_color: "#312E81",
    secondary_color: "#030712",
    accent_color: "#A855F7",
    glow_color: "#C084FC",
    visor_style: "mono",
    sector: "Мир 10 · Ядро Нексуса",
    code: `task solve_nexus(route):
    let visited = unique_items(route)
    each step in route:
        move()
    give length(visited)`,
  },
  {
    skin_slug: "sakura-circuit",
    name: "Sakura Circuit",
    rarity: "special",
    primary_color: "#BE185D",
    secondary_color: "#1F1226",
    accent_color: "#F9A8D4",
    glow_color: "#F472B6",
    visor_style: "visor",
    sector: "Специальная серия",
    code: `task collect_bloom(count):
    repeat(count):
        when has_item():
            collect()
        turn_right()`,
  },
];

export async function renderLanding(root, navigate) {
  let worlds = [];
  try {
    const res = await api.get("/api/worlds");
    worlds = res.worlds || [];
  } catch {
    worlds = [];
  }

  const demoHref = state.user ? "/arena/1" : "/register";
  let activeModelIdx = 0;

  const html = `
    <section class="landing-hero">
      <div class="landing-hero-bg" aria-hidden="true"></div>
      <div class="landing-hero-scrim" aria-hidden="true"></div>
      <canvas id="hero-particles" aria-hidden="true"></canvas>

      <div class="landing-hero-inner">
        <div>
          <div class="section-kicker">
            <i data-lucide="sparkles"></i>
            <span>${esc(t("landing.eyebrow"))}</span>
          </div>
          <h1 class="hero-title">CODEQUEST</h1>
          <p class="hero-subtitle">${esc(t("slogan"))}</p>
          <p class="hero-desc">${esc(t("landing.heroDesc"))}</p>
          <div class="hero-actions">
            <a href="${state.user ? "/dashboard" : "/register"}" data-link class="btn btn-primary btn-lg">
              <i data-lucide="play"></i>
              <span>${esc(t("landing.ctaStart"))}</span>
            </a>
            <a href="${demoHref}" data-link class="btn btn-secondary btn-lg">
              <i data-lucide="terminal"></i>
              <span>${esc(t("landing.ctaDemo"))}</span>
            </a>
            <a href="/worlds" data-link class="btn btn-ghost btn-lg">
              <span>${esc(t("landing.ctaWorlds"))}</span>
              <i data-lucide="arrow-right"></i>
            </a>
          </div>
          <div class="meta-line">
            <span>10 миров</span>
            <span class="meta-sep">·</span>
            <span>110 миссий</span>
            <span class="meta-sep">·</span>
            <span>40 уникальных моделей роботов</span>
            <span class="meta-sep">·</span>
            <span>100% бесплатно</span>
          </div>
        </div>

        <div class="hero-robot-showcase">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;">
            <div>
              <div class="meta-line">
                <span id="hero-model-rarity" class="rarity-${HERO_MODELS[0].rarity}" style="font-weight:700;text-transform:uppercase;">${HERO_MODELS[0].rarity}</span>
                <span class="meta-sep">·</span>
                <span id="hero-model-sector">${esc(HERO_MODELS[0].sector)}</span>
              </div>
              <div id="hero-model-name" style="font-family:var(--font-display);font-weight:700;font-size:1.25rem;margin-top:4px;">${esc(HERO_MODELS[0].name)}</div>
            </div>
            <div class="robot-pedestal" style="width:128px;height:128px;flex-shrink:0;" id="hero-robot-stage">
              <div class="robot-idle-wrap">
                ${renderRobotSvg(HERO_MODELS[0], 106)}
              </div>
            </div>
          </div>

          <pre class="hero-code-preview"><code id="hero-code-block">${esc(HERO_MODELS[0].code)}</code></pre>

          <div class="hero-bot-switcher" role="tablist" aria-label="Предпросмотр моделей роботов">
            ${HERO_MODELS.map((m, idx) => `
              <button class="seg-btn ${idx === 0 ? "active" : ""}" data-hero-bot="${idx}">
                ${esc(m.name)}
              </button>
            `).join("")}
          </div>
        </div>
      </div>
    </section>

    <section class="landing-section">
      <div class="section-header">
        <div class="section-kicker"><i data-lucide="layers"></i><span>Игровая механика</span></div>
        <h2 class="section-title">${esc(t("landing.howTitle"))}</h2>
        <p class="section-sub">${esc(t("landing.howSub"))}</p>
      </div>
      <div class="bento-grid-3">
        <article class="panel" style="background:linear-gradient(155deg, var(--panel) 0%, var(--panel-elevated) 100%);border-color:var(--border-strong);">
          <i data-lucide="code-2" style="color:var(--cyan);margin-bottom:14px;"></i>
          <h3 style="font-size:1.24rem;margin-bottom:10px;">1. Управляйте роботом на языке CODEQUEST</h3>
          <p style="color:var(--text-secondary);">Простые и понятные команды move(), turn_left(), repeat(), when и task без лишнего синтаксического шума — плюс безопасный серверный движок.</p>
        </article>
        <article class="panel">
          <i data-lucide="cpu" style="color:var(--primary);margin-bottom:14px;"></i>
          <h3 style="font-size:1.15rem;margin-bottom:10px;">2. Живая 2D-симуляция Phaser 3</h3>
          <p style="color:var(--text-secondary);">Ваш выбранный и кастомизированный скин робота исполняет каждый шаг алгоритма прямо на игровой сетке.</p>
        </article>
        <article class="panel">
          <i data-lucide="award" style="color:var(--warning);margin-bottom:14px;"></i>
          <h3 style="font-size:1.15rem;margin-bottom:10px;">3. Прокачивайте коллекцию</h3>
          <p style="color:var(--text-secondary);">Зарабатывайте XP, ByteCoins, 32 достижения и открывайте 40 моделей роботов с уникальными силуэтами.</p>
        </article>
      </div>
    </section>

    <section class="landing-section-alt">
      <div class="landing-section">
        <div class="section-header">
          <div class="section-kicker"><i data-lucide="globe-2"></i><span>Цифровая вселенная</span></div>
          <h2 class="section-title">${esc(t("landing.worldsTitle"))}</h2>
          <p class="section-sub">${esc(t("landing.worldsSub"))}</p>
        </div>
        <div class="world-grid">
          ${worlds.slice(0, 10).map((w) => `
            <div class="world-card" style="--world-color:${esc(w.theme_color || "#7C5CFF")};padding:20px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:14px;">
                <div style="display:flex;align-items:center;gap:14px;min-width:0;">
                  <div class="world-sector-num">${String(w.order_index).padStart(2, "0")}</div>
                  <div style="min-width:0;">
                    <div class="meta-line">
                      <span>${w.total_levels} миссий</span>
                      <span class="meta-sep">·</span>
                      <span>Уровень ${w.required_level}+</span>
                    </div>
                    <h3 style="font-size:1.1rem;margin-top:3px;">${esc(localizedField(w, "title"))}</h3>
                  </div>
                </div>
                <a href="/worlds/${w.id}" data-link class="btn btn-secondary btn-sm">Открыть</a>
              </div>
              <p style="font-size:0.88rem;color:var(--text-secondary);">${esc(localizedField(w, "description"))}</p>
            </div>
          `).join("")}
        </div>
      </div>
    </section>

    <section class="landing-section">
      <div class="grid-2" style="align-items:center;gap:36px;">
        <div>
          <div class="section-kicker"><i data-lucide="terminal"></i><span>Тактическая арена</span></div>
          <h2 class="section-title">${esc(t("landing.arenaTitle"))}</h2>
          <p class="section-sub" style="margin-bottom:20px;">${esc(t("landing.arenaSub"))}</p>
          <div class="form-stack" style="gap:10px;color:var(--text-secondary);margin-bottom:26px;">
            <div>Пошаговая симуляция на сетке с кристаллами, терминалами, шлюзами и ловушками.</div>
            <div>Умный наставник QuestGuide с диагностикой ошибок и 3 уровнями подсказок.</div>
            <div>Ваш экипированный робот со свечением и аксессуарами оживает прямо на арене.</div>
          </div>
          <a href="${demoHref}" data-link class="btn btn-primary btn-lg">Попробовать игровую арену</a>
        </div>
        <div class="landing-img-frame" style="aspect-ratio:16/10;">
          <img src="/assets/images/arena-preview.jpg" alt="Превью игровой арены CODEQUEST" />
        </div>
      </div>
    </section>

    <section class="landing-section-alt">
      <div class="landing-section">
        <div class="grid-2" style="align-items:center;gap:36px;">
          <div class="landing-img-frame" style="aspect-ratio:16/10;">
            <img src="/assets/images/world-nexus.jpg" alt="Миры CODEQUEST" />
          </div>
          <div>
            <div class="section-kicker"><i data-lucide="cpu"></i><span>Ангар моделей</span></div>
            <h2 class="section-title">${esc(t("landing.shopTitle"))}</h2>
            <p class="section-sub" style="margin-bottom:20px;">${esc(t("landing.shopSub"))}</p>
            <div style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:26px;">
              <div class="robot-pedestal" style="width:94px;height:94px;"><div class="robot-idle-wrap">${renderRobotSvg({ skin_slug: "frost-circuit", rarity: "rare", primary_color: "#0EA5E9", secondary_color: "#0C4A6E", accent_color: "#BAE6FD", glow_color: "#22D3EE" }, 78)}</div></div>
              <div class="robot-pedestal" style="width:94px;height:94px;"><div class="robot-idle-wrap">${renderRobotSvg({ skin_slug: "plasma-knight", rarity: "epic", primary_color: "#4F46E5", secondary_color: "#1E1B4B", accent_color: "#38BDF8", glow_color: "#C084FC" }, 78)}</div></div>
              <div class="robot-pedestal" style="width:94px;height:94px;"><div class="robot-idle-wrap">${renderRobotSvg({ skin_slug: "solar-emperor", rarity: "legendary", primary_color: "#B45309", secondary_color: "#1C1917", accent_color: "#FDE047", glow_color: "#F59E0B" }, 78)}</div></div>
              <div class="robot-pedestal" style="width:94px;height:94px;"><div class="robot-idle-wrap">${renderRobotSvg({ skin_slug: "glitch-specter", rarity: "special", primary_color: "#0F172A", secondary_color: "#020617", accent_color: "#F43F5E", glow_color: "#F472B6" }, 78)}</div></div>
            </div>
            <a href="/shop" data-link class="btn btn-secondary btn-lg">Открыть каталог из 40 роботов</a>
          </div>
        </div>
      </div>
    </section>

    <section class="landing-section">
      <div class="section-header">
        <div class="section-kicker"><i data-lucide="help-circle"></i><span>Вопросы</span></div>
        <h2 class="section-title">${esc(t("landing.faqTitle"))}</h2>
      </div>
      <div class="faq-list">
        <details class="faq-item" open>
          <summary>Платформа CODEQUEST действительно полностью бесплатна?</summary>
          <p>Да. Все 10 миров, 110 миссий, магазин из 40 скинов и кастомизация доступны бесплатно. Внутриигровые ByteCoins можно заработать только за обучение, квесты и победы.</p>
        </details>
        <details class="faq-item">
          <summary>Нужен ли опыт программирования для старта?</summary>
          <p>Нет. Мир 1 начинается с самых простых команд move() и turn_right(), а затем постепенно знакомит с циклами repeat(), переменными let, условиями when, задачами task и структурами данных.</p>
        </details>
        <details class="faq-item">
          <summary>Как проверяется и исполняется код на сервере?</summary>
          <p>Ваш код на игровом языке CODEQUEST разбирается собственным безопасным интерпретатором без eval() и exec(), с лимитом шагов, защитой от бесконечных циклов и проверкой скрытых тестов.</p>
        </details>
      </div>
    </section>

    <footer class="site-footer">
      <div class="site-footer-inner">
        <div>
          <strong class="brand-wordmark">CODEQUEST</strong>
          <span class="meta-sep" style="margin:0 8px;">·</span>
          <span>${esc(t("slogan"))}</span>
        </div>
        <div style="display:flex;gap:18px;flex-wrap:wrap;">
          <a href="/worlds" data-link>Миры</a>
          <a href="/shop" data-link>Магазин</a>
          <a href="/leaderboard" data-link>Рейтинг</a>
          <a href="/login" data-link>Вход</a>
        </div>
      </div>
    </footer>
  `;

  root.innerHTML = renderPublicShell("CODEQUEST", html);
  renderIcons(root);
  _startHeroParticles();

  root.querySelectorAll("[data-hero-bot]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeModelIdx = Number(btn.getAttribute("data-hero-bot")) || 0;
      const m = HERO_MODELS[activeModelIdx];
      root.querySelectorAll("[data-hero-bot]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      const stage = document.getElementById("hero-robot-stage");
      const nameEl = document.getElementById("hero-model-name");
      const rarEl = document.getElementById("hero-model-rarity");
      const secEl = document.getElementById("hero-model-sector");
      const codeEl = document.getElementById("hero-code-block");
      if (stage) {
        stage.innerHTML = `<div class="robot-idle-wrap robot-spawn-anim">${renderRobotSvg(m, 106)}</div>`;
      }
      if (nameEl) nameEl.textContent = m.name;
      if (rarEl) {
        rarEl.className = `rarity-${m.rarity}`;
        rarEl.textContent = m.rarity.toUpperCase();
      }
      if (secEl) secEl.textContent = m.sector;
      if (codeEl) codeEl.textContent = m.code;
    });
  });
}

function _startHeroParticles() {
  cleanupLanding();
  const canvas = document.getElementById("hero-particles");
  if (!canvas || document.documentElement.getAttribute("data-reduced-motion") === "true") return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  heroResizeHandler = () => {
    if (!document.body.contains(canvas)) {
      cleanupLanding();
      return;
    }
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
  };
  heroResizeHandler();
  window.addEventListener("resize", heroResizeHandler, { passive: true });

  const pts = Array.from({ length: 30 }, (_, i) => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    vx: (Math.random() - 0.5) * 0.42,
    vy: (Math.random() - 0.5) * 0.42,
    r: 1.4 + Math.random() * 2.1,
    c: i % 3 === 0 ? "rgba(124, 92, 255, 0.45)" : "rgba(34, 211, 238, 0.4)",
  }));

  const tick = () => {
    if (!document.body.contains(canvas)) {
      cleanupLanding();
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of pts) {
      p.x = (p.x + p.vx + canvas.width) % canvas.width;
      p.y = (p.y + p.vy + canvas.height) % canvas.height;
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    heroRafId = requestAnimationFrame(tick);
  };
  heroRafId = requestAnimationFrame(tick);
}
