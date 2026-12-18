import { api } from "../api.js";
import { t } from "../i18n/index.js";
import { esc, renderIcons } from "../utils/dom.js";
import { showToast } from "../utils/toast.js";

export class QuestGuidePanel {
  constructor(mountEl, levelId, initialHintsUsed = 0) {
    this.mountEl = mountEl;
    this.levelId = levelId;
    this.hintsUsed = initialHintsUsed;
    this.revealedHints = {};
    this.diagnosis = null;
    this.render();
  }

  setDiagnosis(diag) {
    this.diagnosis = diag;
    this.render();
  }

  async revealTier(tier) {
    try {
      const res = await api.post(`/api/levels/${this.levelId}/hint`, { tier });
      this.hintsUsed = res.hints_used;
      this.revealedHints[tier] = res.hint.text;
      this.render();
    } catch (err) {
      showToast("QuestGuide", err.message, "error");
    }
  }

  render() {
    this.mountEl.innerHTML = `
      <div class="questguide-box">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;font-weight:600;font-size:0.92rem;">
            <i data-lucide="bot" style="color:var(--cyan);"></i>
            <span>${t("arena.questGuide")}</span>
          </div>
          <div style="display:flex;gap:6px;">
            ${[1, 2, 3].map((tier) => `
              <button class="btn btn-secondary btn-sm" data-hint-tier="${tier}">
                ${t("arena.hintBtn")} ${tier}
              </button>
            `).join("")}
          </div>
        </div>

        ${this.diagnosis ? `
          <div style="padding:10px 12px;border-radius:var(--radius-sm);background:var(--panel);border:1px solid ${this.diagnosis.status === "passed" ? "rgba(54,211,153,0.4)" : "rgba(248,113,113,0.35)"};">
            <div style="font-weight:600;font-size:0.86rem;">${esc(this.diagnosis.diagnosis || this.diagnosis.headline || "")}</div>
            ${(this.diagnosis.suggestion || this.diagnosis.explanation) ? `<div style="font-size:0.83rem;color:var(--text-secondary);margin-top:4px;">${esc(this.diagnosis.suggestion || this.diagnosis.explanation)}</div>` : ""}
            ${(this.diagnosis.concept_tip || this.diagnosis.next_step) ? `<div style="font-size:0.82rem;color:var(--cyan);margin-top:4px;">${esc(this.diagnosis.concept_tip || this.diagnosis.next_step)}</div>` : ""}
          </div>
        ` : `<div style="font-size:0.84rem;color:var(--text-secondary);">Запустите код или запросите подсказку — QuestGuide проанализирует ваш алгоритм.</div>`}

        ${Object.keys(this.revealedHints).length > 0 ? `
          <div class="form-stack" style="gap:8px;">
            ${Object.entries(this.revealedHints).map(([tier, text]) => `
              <div style="padding:8px 12px;border-radius:var(--radius-sm);background:var(--panel);border:1px solid var(--border);font-size:0.84rem;">
                <strong style="color:var(--cyan);">Подсказка ${tier}:</strong> ${esc(text)}
              </div>
            `).join("")}
          </div>
        ` : ""}
      </div>
    `;
    renderIcons(this.mountEl);
    this.mountEl.querySelectorAll("[data-hint-tier]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.revealTier(Number(btn.getAttribute("data-hint-tier")));
      });
    });
  }
}
