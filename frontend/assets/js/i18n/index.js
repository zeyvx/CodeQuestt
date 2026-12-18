import ru from "./ru.js";
import en from "./en.js";
import uz from "./uz.js";

const DICTS = { ru, en, uz };
let currentLang = localStorage.getItem("cq_lang") || "ru";

export function setLang(lang) {
  if (DICTS[lang]) {
    currentLang = lang;
    localStorage.setItem("cq_lang", lang);
    document.documentElement.lang = lang;
  }
}

export function getLang() {
  return currentLang;
}

export function t(key) {
  const parts = key.split(".");
  let obj = DICTS[currentLang] || ru;
  for (const p of parts) {
    if (obj && typeof obj === "object" && p in obj) {
      obj = obj[p];
    } else {
      let fallback = ru;
      for (const fp of parts) {
        fallback = fallback && typeof fallback === "object" ? fallback[fp] : undefined;
      }
      return fallback !== undefined ? fallback : key;
    }
  }
  return obj;
}

export function localizedField(item, base) {
  if (!item) return "";
  const lang = getLang();
  return item[`${base}_${lang}`] || item[`${base}_ru`] || item[`${base}_en`] || item[base] || "";
}
