import { esc, renderIcons } from "./dom.js";

export function showToast(title, message = "", variant = "info", duration = 3600) {
  const root = document.getElementById("toast-root");
  if (!root) return;

  const iconName =
    variant === "success" ? "check-circle-2" :
    variant === "error" ? "alert-triangle" :
    variant === "xp" ? "sparkles" : "info";

  const el = document.createElement("div");
  el.className = `toast toast-${variant}`;
  el.innerHTML = `
    <i data-lucide="${iconName}" aria-hidden="true"></i>
    <div style="flex:1;min-width:0;">
      <div style="font-weight:600;font-size:0.9rem;">${esc(title)}</div>
      ${message ? `<div style="font-size:0.82rem;color:var(--text-secondary);margin-top:2px;">${esc(message)}</div>` : ""}
    </div>
  `;
  root.appendChild(el);
  renderIcons(el);

  if (window.gsap && document.documentElement.getAttribute("data-reduced-motion") !== "true") {
    window.gsap.fromTo(el, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.24, ease: "power2.out" });
  }

  setTimeout(() => {
    if (window.gsap && document.documentElement.getAttribute("data-reduced-motion") !== "true") {
      window.gsap.to(el, {
        y: 12,
        opacity: 0,
        duration: 0.2,
        onComplete: () => el.remove(),
      });
    } else {
      el.remove();
    }
  }, duration);
}

export function celebrateRewards(res) {
  if (!res) return;
  const r = res.rewards;
  if (r && (r.xp_awarded > 0 || r.coins_awarded > 0)) {
    showToast("Награда получена!", `+${r.xp_awarded} XP · +${r.coins_awarded} ByteCoins`, "xp", 4200);
  }
  if (r && r.leveled_up) {
    showToast(`Новый уровень ${r.new_level}!`, `Ранг: ${r.new_rank}`, "xp", 4800);
  }
  if (Array.isArray(res.newly_unlocked_achievements)) {
    res.newly_unlocked_achievements.forEach((a) => {
      showToast(`Достижение: ${a.title || a.title_ru || ""}`, `+${a.xp_reward} XP · +${a.coin_reward} ByteCoins`, "success", 4800);
    });
  }
  if (Array.isArray(res.newly_unlocked_worlds)) {
    res.newly_unlocked_worlds.forEach((w) => {
      showToast("Открыт новый мир!", w, "success", 4500);
    });
  }
}
