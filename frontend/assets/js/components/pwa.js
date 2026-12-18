import { state, notifyState } from "../state.js";
import { t } from "../i18n/index.js";
import { showToast } from "../utils/toast.js";

export function initPwa() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/service-worker.js?v=8")
      .then((reg) => { reg.update().catch(() => {}); })
      .catch(() => {});
  }

  window.addEventListener("online", () => {
    state.online = true;
    notifyState();
    showToast("Подключение восстановлено", "Все функции CODEQUEST снова активны.", "success");
  });

  window.addEventListener("offline", () => {
    state.online = false;
    notifyState();
  });
}

export function renderOfflineBanner() {
  if (state.online) return "";
  return `
    <div class="offline-banner" role="status">
      <i data-lucide="wifi-off" aria-hidden="true"></i>
      <span>${t("common.offlineNotice")}</span>
    </div>
  `;
}
