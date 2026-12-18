import { api } from "../api.js";
import { state, refreshSession } from "../state.js";
import { renderIcons } from "../utils/dom.js";
import { renderRobotSvg } from "../utils/robotSvg.js";

export function maybeShowOnboarding(navigate) {
  const user = state.user;
  if (!user || !user.profile || user.profile.onboarding_completed) return;
  if (sessionStorage.getItem("cq_onboarding_dismissed") === String(user.id)) return;

  const root = document.getElementById("modal-root");
  if (!root || root.innerHTML.trim() !== "") return;

  let step = 0;
  const steps = [
    {
      title: "Добро пожаловать в CODEQUEST!",
      text: "Здесь вы осваиваете алгоритмы и логику на простом игровом языке CODEQUEST, управляя автономным роботом. Каждая строка кода превращается в действия на игровой арене.",
    },
    {
      title: "10 миров и 110 миссий",
      text: "Начните с базового синтаксиса в Мире 1, освойте циклы, условия, функции и словари — и побеждайте боссов, чтобы открывать новые миры.",
    },
    {
      title: "Награды, достижения и магазин",
      text: "За прохождение миссий вы получаете XP и ByteCoins. Открывайте 40 уникальных моделей роботов, кастомизируйте свечение и следите за прогрессом.",
    },
  ];

  const renderStep = () => {
    const s = steps[step];
    root.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card">
          <div style="display:flex;align-items:center;gap:16px;margin-bottom:16px;">
            <div class="robot-pedestal" style="width:88px;height:88px;flex-shrink:0;">
              <div class="robot-idle-wrap">
                ${renderRobotSvg(user.equipped_robot || {}, 72)}
              </div>
            </div>
            <div>
              <div class="meta-line"><span>Вводный брифинг</span><span class="meta-sep">·</span><span>Шаг ${step + 1} из ${steps.length}</span></div>
              <h2 style="font-size:1.35rem;margin-top:4px;">${s.title}</h2>
            </div>
          </div>
          <p style="color:var(--text-secondary);line-height:1.62;margin-bottom:24px;">${s.text}</p>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
            <button class="btn btn-ghost" id="ob-skip">Пропустить</button>
            <div style="display:flex;gap:10px;">
              ${step > 0 ? `<button class="btn btn-secondary" id="ob-prev">Назад</button>` : ""}
              ${step < steps.length - 1
                ? `<button class="btn btn-primary" id="ob-next">Далее</button>`
                : `<button class="btn btn-primary" id="ob-finish">Перейти к первой миссии</button>`}
            </div>
          </div>
        </div>
      </div>
    `;
    renderIcons(root);

    document.getElementById("ob-skip")?.addEventListener("click", async () => {
      sessionStorage.setItem("cq_onboarding_dismissed", String(user.id));
      root.innerHTML = "";
      try {
        await api.patch("/api/profile", { onboarding_completed: true });
        await refreshSession();
      } catch { /* ignore */ }
    });
    document.getElementById("ob-prev")?.addEventListener("click", () => {
      step = Math.max(0, step - 1);
      renderStep();
    });
    document.getElementById("ob-next")?.addEventListener("click", () => {
      step = Math.min(steps.length - 1, step + 1);
      renderStep();
    });
    document.getElementById("ob-finish")?.addEventListener("click", async () => {
      sessionStorage.setItem("cq_onboarding_dismissed", String(user.id));
      root.innerHTML = "";
      try {
        await api.patch("/api/profile", { onboarding_completed: true });
        await refreshSession();
      } catch { /* ignore */ }
      navigate("/arena/1");
    });
  };

  renderStep();
}
