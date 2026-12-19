import { api } from "../api.js";
import { setUser } from "../state.js";
import { t } from "../i18n/index.js";
import { esc, renderIcons } from "../utils/dom.js";
import { renderRobotSvg } from "../utils/robotSvg.js";
import { renderPublicShell } from "../components/nav.js";
import { showToast } from "../utils/toast.js";

export function renderLogin(root, navigate) {
  const html = `
    <div class="auth-wrap">
      <div class="auth-split">
        <div class="auth-showcase-pane">
          <div>
            <div class="section-kicker"><i data-lucide="shield-check"></i><span>Доступ к мирам</span></div>
            <h2 style="font-size:1.7rem;margin-bottom:8px;">С возвращением в CODEQUEST</h2>
            <p style="color:var(--text-secondary);font-size:0.92rem;">Ваш программируемый робот, сохранённые скрипты и прогресс ждут на орбите.</p>
          </div>
          <div class="robot-pedestal" style="height:176px;">
            <div class="robot-idle-wrap">
              ${renderRobotSvg({ skin_slug: "quantum-blue", rarity: "rare", primary_color: "#4338CA", secondary_color: "#1E1B4B", accent_color: "#22D3EE", glow_color: "#22D3EE", accessory_crest: "antenna" }, 138)}
            </div>
          </div>
          <div class="meta-line">
            <span>10 миров</span><span class="meta-sep">·</span><span>110 миссий</span><span class="meta-sep">·</span><span>40 моделей роботов</span>
          </div>
        </div>

        <div class="auth-card">
          <h1 style="font-size:1.6rem;margin-bottom:6px;">${esc(t("auth.loginTitle"))}</h1>
          <p style="color:var(--text-secondary);font-size:0.92rem;margin-bottom:22px;">${esc(t("auth.loginSub"))}</p>

          <form id="login-form" class="form-stack">
            <div id="login-err" class="form-error" style="display:none;"></div>
            <label class="form-field">
              <span class="form-label">${esc(t("auth.username"))}</span>
              <input class="input" type="text" name="username" required autocomplete="username" placeholder="player_one" />
            </label>
            <label class="form-field">
              <span class="form-label">${esc(t("auth.password"))}</span>
              <input class="input" type="password" name="password" required autocomplete="current-password" placeholder="••••••" />
            </label>
            <button type="submit" class="btn btn-primary btn-lg" id="login-submit">${esc(t("auth.signInBtn"))}</button>
          </form>

          <div style="margin-top:20px;text-align:center;font-size:0.9rem;">
            <a href="/register" data-link style="color:var(--cyan);font-weight:500;">${esc(t("auth.noAccount"))}</a>
          </div>
        </div>
      </div>
    </div>
  `;

  root.innerHTML = renderPublicShell(t("auth.loginTitle"), html);
  renderIcons(root);

  const form = document.getElementById("login-form");
  const errEl = document.getElementById("login-err");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    errEl.style.display = "none";
    const fd = new FormData(form);
    const btn = document.getElementById("login-submit");
    btn.disabled = true;
    btn.classList.add("is-loading");
    try {
      const res = await api.post("/api/auth/login", {
        username: String(fd.get("username") || "").trim(),
        password: String(fd.get("password") || ""),
      });
      setUser(res.user);
      showToast("Добро пожаловать!", `Вход выполнен как ${res.user.username}`, "success");
      navigate("/dashboard");
    } catch (err) {
      errEl.textContent = err.message;
      errEl.style.display = "block";
    } finally {
      btn.disabled = false;
      btn.classList.remove("is-loading");
    }
  });
}

export function renderRegister(root, navigate) {
  const html = `
    <div class="auth-wrap">
      <div class="auth-split">
        <div class="auth-showcase-pane">
          <div>
            <div class="section-kicker"><i data-lucide="cpu"></i><span>Стартовый ангар</span></div>
            <h2 style="font-size:1.7rem;margin-bottom:8px;">Соберите своего робота</h2>
            <p style="color:var(--text-secondary);font-size:0.92rem;">При создании профиля вы получаете стартовую модель Neon Rookie и доступ к Долине Синтаксиса.</p>
          </div>
          <div class="robot-pedestal" style="height:176px;">
            <div class="robot-idle-wrap">
              ${renderRobotSvg({ skin_slug: "neon-rookie", rarity: "common", primary_color: "#2A3457", secondary_color: "#18203B", accent_color: "#22D3EE", glow_color: "#22D3EE", accessory_crest: "antenna" }, 138)}
            </div>
          </div>
          <div class="meta-line">
            <span>Бесплатно навсегда</span><span class="meta-sep">·</span><span>Без eval()</span><span class="meta-sep">·</span><span>Подсказки QuestGuide</span>
          </div>
        </div>

        <div class="auth-card">
          <h1 style="font-size:1.6rem;margin-bottom:6px;">${esc(t("auth.registerTitle"))}</h1>
          <p style="color:var(--text-secondary);font-size:0.92rem;margin-bottom:22px;">${esc(t("auth.registerSub"))}</p>

          <form id="register-form" class="form-stack">
            <div id="reg-err" class="form-error" style="display:none;"></div>
            <label class="form-field">
              <span class="form-label">${esc(t("auth.username"))}</span>
              <input class="input" type="text" name="username" required pattern="[a-zA-Z0-9_]{3,24}" placeholder="alex_coder" />
            </label>
            <label class="form-field">
              <span class="form-label">${esc(t("auth.emailOptional"))}</span>
              <input class="input" type="email" name="email" placeholder="alex@example.com" />
            </label>
            <label class="form-field">
              <span class="form-label">${esc(t("auth.password"))}</span>
              <input class="input" type="password" name="password" required minlength="6" placeholder="Минимум 6 символов" />
            </label>
            <label class="form-field">
              <span class="form-label">${esc(t("auth.confirmPassword"))}</span>
              <input class="input" type="password" name="confirm_password" required minlength="6" placeholder="Повторите пароль" />
            </label>
            <label style="display:flex;align-items:flex-start;gap:10px;font-size:0.86rem;color:var(--text-secondary);cursor:pointer;">
              <input type="checkbox" name="accept_terms" required style="margin-top:3px;" />
              <span>${esc(t("auth.acceptTerms"))}</span>
            </label>
            <button type="submit" class="btn btn-primary btn-lg" id="reg-submit">${esc(t("auth.signUpBtn"))}</button>
          </form>

          <div style="margin-top:20px;text-align:center;font-size:0.9rem;">
            <a href="/login" data-link style="color:var(--cyan);font-weight:500;">${esc(t("auth.hasAccount"))}</a>
          </div>
        </div>
      </div>
    </div>
  `;

  root.innerHTML = renderPublicShell(t("auth.registerTitle"), html);
  renderIcons(root);

  const form = document.getElementById("register-form");
  const errEl = document.getElementById("reg-err");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    errEl.style.display = "none";
    const fd = new FormData(form);
    const pw = String(fd.get("password") || "");
    const cpw = String(fd.get("confirm_password") || "");
    if (pw !== cpw) {
      errEl.textContent = "Пароли не совпадают.";
      errEl.style.display = "block";
      return;
    }
    const btn = document.getElementById("reg-submit");
    btn.disabled = true;
    btn.classList.add("is-loading");
    try {
      const emailRaw = String(fd.get("email") || "").trim();
      const res = await api.post("/api/auth/register", {
        username: String(fd.get("username") || "").trim(),
        email: emailRaw || null,
        password: pw,
        confirm_password: cpw,
        accept_terms: fd.get("accept_terms") === "on",
      });
      setUser(res.user);
      showToast("Аккаунт создан!", "Добро пожаловать в CODEQUEST!", "success");
      navigate("/dashboard");
    } catch (err) {
      errEl.textContent = err.message;
      errEl.style.display = "block";
    } finally {
      btn.disabled = false;
      btn.classList.remove("is-loading");
    }
  });
}
