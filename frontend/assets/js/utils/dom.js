export function esc(val) {
  return String(val ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function formatNum(num) {
  return Number(num || 0).toLocaleString("ru-RU");
}

export function formatDuration(seconds) {
  const s = Number(seconds || 0);
  if (s < 60) return `${s} сек`;
  const mins = Math.floor(s / 60);
  if (mins < 60) return `${mins} мин`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs} ч ${rem} мин`;
}

export function renderIcons(root = document) {
  if (window.lucide && typeof window.lucide.createIcons === "function") {
    try {
      window.lucide.createIcons({ root });
    } catch {
      window.lucide.createIcons();
    }
  }
}

export function rarityLabel(rarity) {
  const map = {
    common: "Common",
    rare: "Rare",
    epic: "Epic",
    legendary: "Legendary",
    special: "Special",
  };
  return map[rarity] || rarity || "Common";
}
