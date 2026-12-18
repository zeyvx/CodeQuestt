import { esc } from "./dom.js";

/**
 * Bespoke architectural blueprints for all 40 CODEQUEST robot skins.
 * Each skin defines a distinct silhouette, helmet geometry, back hardware,
 * surface detailing, chest core emblem, and rarity aura.
 */
export const SKIN_BLUEPRINTS = {
  // === COMMON (8) ===
  "neon-rookie":    { head: "dome", body: "utility", back: "pack", detail: "stripe", emblem: "dot", legs: "biped" },
  "copper-byte":    { head: "rivet", body: "boiler", back: "pipes", detail: "rivets", emblem: "bolt", legs: "boots" },
  "forest-scout":   { head: "hood", body: "agile", back: "leafpack", detail: "chevron", emblem: "leaf", legs: "sprinter" },
  "cloud-pixel":    { head: "roundedBox", body: "modular", back: "antennas", detail: "cloud", emblem: "cloud", legs: "hover" },
  "arctic-shell":   { head: "visorDome", body: "insulated", back: "cryotank", detail: "frost", emblem: "snowflake", legs: "treads" },
  "sunset-runner":  { head: "aero", body: "sprinter", back: "fins", detail: "horizon", emblem: "sun", legs: "sprinter" },
  "mono-bot":       { head: "sphere", body: "minimal", back: "none", detail: "split", emblem: "ring", legs: "biped" },
  "circuit-lime":   { head: "chip", body: "pcb", back: "pins", detail: "traces", emblem: "chip", legs: "boots" },

  // === RARE (10) ===
  "deep-ocean":     { head: "bathysphere", body: "heavy", back: "turbines", detail: "porthole", emblem: "wave", legs: "treads" },
  "crimson-pulse":  { head: "horned", body: "tactical", back: "thrusters", detail: "slash", emblem: "pulse", legs: "sprinter" },
  "solar-drift":    { head: "radial", body: "solar", back: "solarwings", detail: "cells", emblem: "sunray", legs: "hover" },
  "ghost-protocol": { head: "stealth", body: "cloak", back: "shroud", detail: "stealth", emblem: "eye", legs: "hover" },
  "digital-camo":   { head: "bunker", body: "armored", back: "radar", detail: "camo", emblem: "reticle", legs: "boots" },
  "frost-circuit":  { head: "crystal", body: "prism", back: "shards", detail: "icicle", emblem: "gem", legs: "boots" },
  "amber-core":     { head: "hex", body: "reactor", back: "coils", detail: "vent", emblem: "hex", legs: "treads" },
  "synthwave":      { head: "wedge", body: "retro", back: "equalizer", detail: "grid", emblem: "triangle", legs: "sprinter" },
  "quantum-blue":   { head: "orbital", body: "tactical", back: "orbiters", detail: "lattice", emblem: "atom", legs: "hover" },
  "void-walker":    { head: "cowl", body: "agile", back: "rift", detail: "phase", emblem: "crescent", legs: "sprinter" },

  // === EPIC (8) ===
  "aurora-bot":     { head: "prism", body: "aurora", back: "ribbons", detail: "aurora", emblem: "wave", legs: "hover" },
  "toxic-neon":     { head: "gasmask", body: "hazard", back: "canisters", detail: "hazard", emblem: "bio", legs: "sprinter" },
  "plasma-knight":  { head: "knight", body: "pauldron", back: "cape", detail: "plate", emblem: "shield", legs: "boots" },
  "cyber-samurai":  { head: "kabuto", body: "samurai", back: "katana", detail: "oni", emblem: "crest", legs: "boots" },
  "holo-phantom":   { head: "holoframe", body: "hologram", back: "projectors", detail: "scanline", emblem: "diamond", legs: "hover" },
  "starforge":      { head: "furnace", body: "anvil", back: "smokestacks", detail: "molten", emblem: "star", legs: "treads" },
  "nebula-king":    { head: "crowned", body: "royal", back: "starmantle", detail: "nebula", emblem: "crown", legs: "boots" },
  "chrono-bot":     { head: "astrolabe", body: "clockwork", back: "gears", detail: "dial", emblem: "hourglass", legs: "hover" },

  // === LEGENDARY (6) ===
  "singularity":    { head: "blackhole", body: "voidplate", back: "eventhorizon", detail: "gravity", emblem: "singularity", legs: "hover" },
  "solar-emperor":  { head: "aureole", body: "imperial", back: "sunwings", detail: "filigree", emblem: "sol", legs: "boots" },
  "dark-matter":    { head: "eclipse", body: "singularity", back: "darkwings", detail: "fracture", emblem: "void", legs: "hover" },
  "galaxy-guardian":{ head: "sentinel", body: "pauldron", back: "wingblades", detail: "constellation", emblem: "shield", legs: "boots" },
  "titan-core":     { head: "juggernaut", body: "colossus", back: "cannons", detail: "hydraulic", emblem: "core", legs: "treads" },
  "infinity-engine":{ head: "seraph", body: "nexus", back: "infinityhalo", detail: "circuitgold", emblem: "infinity", legs: "hover" },

  // === SPECIAL (8) ===
  "sakura-circuit":   { head: "blossom", body: "kimono", back: "petals", detail: "sakura", emblem: "flower", legs: "sprinter" },
  "desert-mirage":    { head: "turban", body: "nomad", back: "scarf", detail: "sand", emblem: "oasis", legs: "sprinter" },
  "oceanic-explorer": { head: "diver", body: "submersible", back: "propeller", detail: "sonar", emblem: "anchor", legs: "treads" },
  "lunar-festival":   { head: "dragonhelm", body: "ceremonial", back: "lanterns", detail: "pagoda", emblem: "moon", legs: "boots" },
  "pixel-retro":      { head: "crt", body: "arcade", back: "cartridge", detail: "pixels", emblem: "heart", legs: "voxel" },
  "golden-syntax":    { head: "laurel", body: "paragon", back: "glyphs", detail: "braces", emblem: "braces", legs: "boots" },
  "glitch-specter":   { head: "corrupted", body: "glitch", back: "fragments", detail: "glitch", emblem: "bug", legs: "hover" },
  "aurora-crown":     { head: "sovereign", body: "regalia", back: "prismwings", detail: "spectrum", emblem: "crown", legs: "hover" },
};

const ALL_SLUGS = Object.keys(SKIN_BLUEPRINTS);

function resolveSlug(skin) {
  const raw = skin.skin_slug || skin.slug || "";
  if (raw && SKIN_BLUEPRINTS[raw]) return raw;
  const nameKey = String(skin.name || skin.skin_name || "").toLowerCase().replace(/\s+/g, "-");
  if (nameKey && SKIN_BLUEPRINTS[nameKey]) return nameKey;
  if (skin.chassis_shape === "samurai") return "cyber-samurai";
  if (skin.chassis_shape === "singularity") return "singularity";
  if (skin.chassis_shape === "heavy") return "titan-core";
  if (skin.chassis_shape === "aero") return "aurora-bot";
  if (skin.chassis_shape === "box") return "cloud-pixel";
  return "neon-rookie";
}

export function getSkinSignature(skin = {}) {
  const slug = resolveSlug(skin);
  return [
    slug,
    skin.primary_color || "#2A3457",
    skin.secondary_color || "#18203B",
    skin.accent_color || "#22D3EE",
    skin.glow_color || "",
    skin.accessory_visor || skin.visor_style || "standard",
    skin.accessory_crest || "none",
    skin.rarity || skin.skin_rarity || "common",
  ].join("|");
}

function renderAuraLayer(rarity, glow, accent, anim) {
  if (rarity === "common") {
    return `<circle cx="70" cy="74" r="50" fill="${glow}" opacity="0.08"/>`;
  }
  if (rarity === "rare") {
    return `
      <circle cx="70" cy="74" r="54" fill="${glow}" opacity="0.12"/>
      <circle cx="70" cy="74" r="56" stroke="${accent}" stroke-width="1.2" stroke-dasharray="6 6" opacity="0.45"/>
    `;
  }
  if (rarity === "epic") {
    return `
      <circle cx="70" cy="74" r="58" fill="${glow}" opacity="0.14"/>
      <circle cx="70" cy="74" r="58" stroke="${glow}" stroke-width="1.6" stroke-dasharray="14 6 4 6" opacity="0.65" class="${anim ? "rb-spin-slow" : ""}"/>
      <polygon points="70,10 74,16 66,16" fill="${accent}" opacity="0.8"/>
    `;
  }
  if (rarity === "legendary") {
    return `
      <circle cx="70" cy="74" r="62" fill="${glow}" opacity="0.17"/>
      <circle cx="70" cy="74" r="62" stroke="${glow}" stroke-width="2" stroke-dasharray="18 5 3 5" opacity="0.82" class="${anim ? "rb-spin-slow" : ""}"/>
      <circle cx="70" cy="74" r="53" stroke="${accent}" stroke-width="1.2" stroke-dasharray="4 8" opacity="0.7" class="${anim ? "rb-spin-rev" : ""}"/>
      <path d="M12 74 L20 70 L20 78 Z M128 74 L120 70 L120 78 Z" fill="${glow}" opacity="0.9"/>
    `;
  }
  // special
  return `
    <circle cx="70" cy="74" r="59" fill="${glow}" opacity="0.15"/>
    <path d="M18 46 Q70 6 122 46" stroke="${accent}" stroke-width="1.8" stroke-dasharray="5 5" fill="none" opacity="0.68"/>
    <circle cx="24" cy="40" r="2.6" fill="${glow}"/>
    <circle cx="116" cy="40" r="2.6" fill="${accent}"/>
  `;
}

function renderBackHardware(back, primary, secondary, accent, glow) {
  switch (back) {
    case "pack":
      return `<rect x="33" y="76" width="74" height="24" rx="6" fill="${secondary}" stroke="${accent}" stroke-width="1.5"/>`;
    case "pipes":
      return `<path d="M36 74 L24 58 L28 54 L40 72 M104 74 L116 58 L112 54 L100 72" stroke="${accent}" stroke-width="4" stroke-linecap="round"/>
              <circle cx="25" cy="54" r="4" fill="${glow}"/>
              <circle cx="115" cy="54" r="4" fill="${glow}"/>`;
    case "leafpack":
      return `<path d="M40 74 C22 64 18 44 34 42 C42 44 46 58 46 74 Z" fill="${accent}" opacity="0.88"/>
              <path d="M100 74 C118 64 122 44 106 42 C98 44 94 58 94 74 Z" fill="${accent}" opacity="0.88"/>`;
    case "antennas":
      return `<line x1="34" y1="74" x2="26" y2="42" stroke="${accent}" stroke-width="2.5"/>
              <line x1="106" y1="74" x2="114" y2="42" stroke="${accent}" stroke-width="2.5"/>
              <circle cx="26" cy="40" r="3.5" fill="${glow}"/>
              <circle cx="114" cy="40" r="3.5" fill="${glow}"/>`;
    case "cryotank":
      return `<rect x="26" y="72" width="12" height="32" rx="6" fill="${accent}" stroke="${secondary}" stroke-width="2"/>
              <rect x="102" y="72" width="12" height="32" rx="6" fill="${accent}" stroke="${secondary}" stroke-width="2"/>`;
    case "fins":
    case "solarwings":
      return `<polygon points="38,76 10,56 18,90 40,94" fill="${accent}" stroke="${secondary}" stroke-width="1.8"/>
              <polygon points="102,76 130,56 122,90 100,94" fill="${accent}" stroke="${secondary}" stroke-width="1.8"/>
              <line x1="20" y1="68" x2="36" y2="80" stroke="${secondary}" stroke-width="1.5"/>
              <line x1="120" y1="68" x2="104" y2="80" stroke="${secondary}" stroke-width="1.5"/>`;
    case "pins":
      return `<path d="M36 74 H22 M36 84 H20 M36 94 H22 M104 74 H118 M104 84 H120 M104 94 H118" stroke="${glow}" stroke-width="3" stroke-linecap="round"/>`;
    case "turbines":
      return `<circle cx="28" cy="84" r="12" fill="${secondary}" stroke="${accent}" stroke-width="2"/>
              <circle cx="112" cy="84" r="12" fill="${secondary}" stroke="${accent}" stroke-width="2"/>
              <circle cx="28" cy="84" r="4" fill="${glow}"/>
              <circle cx="112" cy="84" r="4" fill="${glow}"/>`;
    case "thrusters":
      return `<path d="M36 74 L14 64 L22 92 Z" fill="${accent}"/>
              <path d="M104 74 L126 64 L118 92 Z" fill="${accent}"/>
              <path d="M22 92 L16 106 L28 96 Z" fill="${glow}"/>
              <path d="M118 92 L124 106 L112 96 Z" fill="${glow}"/>`;
    case "shroud":
    case "cape":
      return `<path d="M34 72 L16 116 L46 106 L70 118 L94 106 L124 116 L106 72 Z" fill="${secondary}" stroke="${accent}" stroke-width="1.6" opacity="0.92"/>`;
    case "radar":
      return `<path d="M98 66 Q124 44 116 26" stroke="${accent}" stroke-width="2.5" fill="none"/>
              <circle cx="114" cy="26" r="6" fill="${secondary}" stroke="${glow}" stroke-width="2"/>`;
    case "shards":
      return `<polygon points="36,74 14,48 26,86" fill="${accent}" opacity="0.9"/>
              <polygon points="104,74 126,48 114,86" fill="${accent}" opacity="0.9"/>
              <polygon points="44,64 26,32 48,54" fill="${glow}" opacity="0.7"/>
              <polygon points="96,64 114,32 92,54" fill="${glow}" opacity="0.7"/>`;
    case "coils":
    case "orbiters":
      return `<ellipse cx="70" cy="82" rx="52" ry="16" stroke="${glow}" stroke-width="2" fill="none" opacity="0.72"/>
              <circle cx="20" cy="82" r="4.5" fill="${accent}"/>
              <circle cx="120" cy="82" r="4.5" fill="${accent}"/>`;
    case "equalizer":
      return `<rect x="20" y="64" width="5" height="28" rx="2" fill="${glow}" opacity="0.85"/>
              <rect x="28" y="72" width="5" height="20" rx="2" fill="${accent}" opacity="0.85"/>
              <rect x="107" y="72" width="5" height="20" rx="2" fill="${accent}" opacity="0.85"/>
              <rect x="115" y="64" width="5" height="28" rx="2" fill="${glow}" opacity="0.85"/>`;
    case "rift":
    case "projectors":
      return `<path d="M22 52 L38 78 L22 104" stroke="${glow}" stroke-width="2.5" fill="none" stroke-dasharray="5 3"/>
              <path d="M118 52 L102 78 L118 104" stroke="${glow}" stroke-width="2.5" fill="none" stroke-dasharray="5 3"/>`;
    case "ribbons":
      return `<path d="M36 74 C12 58 8 92 26 108" stroke="${accent}" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.8"/>
              <path d="M104 74 C128 58 132 92 114 108" stroke="${glow}" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.8"/>`;
    case "canisters":
      return `<rect x="22" y="66" width="12" height="34" rx="4" fill="${glow}" stroke="${secondary}" stroke-width="2"/>
              <rect x="106" y="66" width="12" height="34" rx="4" fill="${glow}" stroke="${secondary}" stroke-width="2"/>`;
    case "katana":
      return `<line x1="22" y1="30" x2="108" y2="112" stroke="#E2E8F0" stroke-width="4" stroke-linecap="round"/>
              <rect x="18" y="26" width="10" height="5" rx="2" transform="rotate(-45 23 28)" fill="${accent}"/>
              <line x1="118" y1="30" x2="32" y2="112" stroke="#CBD5E1" stroke-width="3.5" stroke-linecap="round"/>`;
    case "smokestacks":
      return `<rect x="26" y="42" width="10" height="34" rx="3" fill="${secondary}" stroke="${accent}" stroke-width="2"/>
              <rect x="104" y="42" width="10" height="34" rx="3" fill="${secondary}" stroke="${accent}" stroke-width="2"/>
              <circle cx="31" cy="36" r="4" fill="${glow}" opacity="0.75"/>
              <circle cx="109" cy="36" r="4" fill="${glow}" opacity="0.75"/>`;
    case "starmantle":
    case "sunwings":
    case "wingblades":
    case "prismwings":
    case "darkwings":
      return `<polygon points="40,74 6,42 18,74 8,104 42,96" fill="${accent}" stroke="${glow}" stroke-width="1.5" opacity="0.88"/>
              <polygon points="100,74 134,42 122,74 132,104 98,96" fill="${accent}" stroke="${glow}" stroke-width="1.5" opacity="0.88"/>`;
    case "gears":
      return `<circle cx="24" cy="70" r="11" fill="none" stroke="${accent}" stroke-width="4" stroke-dasharray="4 3"/>
              <circle cx="116" cy="70" r="11" fill="none" stroke="${accent}" stroke-width="4" stroke-dasharray="4 3"/>`;
    case "eventhorizon":
      return `<circle cx="70" cy="64" r="48" fill="none" stroke="${glow}" stroke-width="3" opacity="0.55"/>
              <ellipse cx="70" cy="72" rx="60" ry="18" fill="none" stroke="${accent}" stroke-width="2.5" transform="rotate(-14 70 72)"/>`;
    case "cannons":
      return `<rect x="16" y="54" width="18" height="24" rx="4" fill="${primary}" stroke="${glow}" stroke-width="2"/>
              <rect x="106" y="54" width="18" height="24" rx="4" fill="${primary}" stroke="${glow}" stroke-width="2"/>
              <circle cx="25" cy="54" r="4" fill="${glow}"/>
              <circle cx="115" cy="54" r="4" fill="${glow}"/>`;
    case "infinityhalo":
      return `<path d="M24 62 C24 40 52 40 70 62 C88 84 116 84 116 62 C116 40 88 40 70 62 C52 84 24 84 24 62 Z" fill="none" stroke="${glow}" stroke-width="3" opacity="0.72"/>`;
    case "petals":
      return `<ellipse cx="24" cy="64" rx="10" ry="6" transform="rotate(-28 24 64)" fill="${accent}" opacity="0.9"/>
              <ellipse cx="116" cy="64" rx="10" ry="6" transform="rotate(28 116 64)" fill="${accent}" opacity="0.9"/>
              <ellipse cx="20" cy="86" rx="9" ry="5" transform="rotate(18 20 86)" fill="${glow}" opacity="0.75"/>
              <ellipse cx="120" cy="86" rx="9" ry="5" transform="rotate(-18 120 86)" fill="${glow}" opacity="0.75"/>`;
    case "scarf":
      return `<path d="M36 72 Q12 86 14 110 Q28 106 38 92" fill="${accent}" opacity="0.88"/>
              <path d="M104 72 Q128 86 126 110 Q112 106 102 92" fill="${accent}" opacity="0.88"/>`;
    case "propeller":
      return `<rect x="18" y="80" width="12" height="10" rx="3" fill="${accent}"/>
              <rect x="110" y="80" width="12" height="10" rx="3" fill="${accent}"/>`;
    case "lanterns":
      return `<circle cx="20" cy="70" r="8" fill="${glow}" stroke="${secondary}" stroke-width="2"/>
              <circle cx="120" cy="70" r="8" fill="${glow}" stroke="${secondary}" stroke-width="2"/>`;
    case "cartridge":
      return `<rect x="44" y="18" width="52" height="14" rx="2" fill="${accent}" stroke="${secondary}" stroke-width="2"/>`;
    case "glyphs":
      return `<text x="14" y="72" fill="${glow}" font-size="14" font-family="monospace" font-weight="bold">{</text>
              <text x="116" y="72" fill="${glow}" font-size="14" font-family="monospace" font-weight="bold">}</text>`;
    case "fragments":
      return `<rect x="14" y="54" width="12" height="5" fill="${glow}" opacity="0.85"/>
              <rect x="112" y="64" width="14" height="5" fill="#22D3EE" opacity="0.85"/>
              <rect x="18" y="92" width="10" height="4" fill="#F43F5E" opacity="0.85"/>`;
    default:
      return "";
  }
}

function renderHeadShape(head, primary, secondary, accent, glow) {
  switch (head) {
    case "dome":
    case "visorDome":
      return `<path d="M36 52 C36 26 104 26 104 52 L100 68 L40 68 Z" fill="${primary}" stroke="${secondary}" stroke-width="3"/>`;
    case "rivet":
      return `<rect x="36" y="28" width="68" height="40" rx="10" fill="${primary}" stroke="${secondary}" stroke-width="3"/>
              <circle cx="43" cy="34" r="2" fill="${accent}"/><circle cx="97" cy="34" r="2" fill="${accent}"/>`;
    case "hood":
    case "stealth":
    case "cowl":
      return `<path d="M70 20 L106 38 L98 68 L42 68 L34 38 Z" fill="${primary}" stroke="${secondary}" stroke-width="3"/>`;
    case "roundedBox":
      return `<rect x="34" y="26" width="72" height="42" rx="16" fill="${primary}" stroke="${secondary}" stroke-width="2.5"/>`;
    case "aero":
    case "wedge":
      return `<path d="M40 28 Q70 18 100 28 L108 58 Q70 72 32 58 Z" fill="${primary}" stroke="${secondary}" stroke-width="3"/>`;
    case "sphere":
    case "bathysphere":
      return `<circle cx="70" cy="48" r="24" fill="${primary}" stroke="${secondary}" stroke-width="3"/>`;
    case "chip":
      return `<rect x="38" y="26" width="64" height="42" rx="6" fill="${primary}" stroke="${glow}" stroke-width="2.5"/>
              <line x1="48" y1="20" x2="48" y2="26" stroke="${glow}" stroke-width="3"/>
              <line x1="70" y1="20" x2="70" y2="26" stroke="${glow}" stroke-width="3"/>
              <line x1="92" y1="20" x2="92" y2="26" stroke="${glow}" stroke-width="3"/>`;
    case "horned":
      return `<path d="M32 18 L46 32 L94 32 L108 18 L102 66 L38 66 Z" fill="${primary}" stroke="${secondary}" stroke-width="3"/>`;
    case "crystal":
    case "prism":
      return `<polygon points="70,16 102,36 94,68 46,68 38,36" fill="${primary}" stroke="${accent}" stroke-width="2.8"/>`;
    case "hex":
      return `<polygon points="50,24 90,24 106,46 90,68 50,68 34,46" fill="${primary}" stroke="${secondary}" stroke-width="3"/>`;
    case "orbital":
      return `<circle cx="70" cy="46" r="22" fill="${primary}" stroke="${accent}" stroke-width="2.5"/>
              <ellipse cx="70" cy="46" rx="34" ry="8" fill="none" stroke="${glow}" stroke-width="2" transform="rotate(-15 70 46)"/>`;
    case "gasmask":
      return `<rect x="36" y="26" width="68" height="40" rx="14" fill="${primary}" stroke="${secondary}" stroke-width="3"/>
              <circle cx="52" cy="60" r="6" fill="${secondary}" stroke="${glow}" stroke-width="1.8"/>
              <circle cx="88" cy="60" r="6" fill="${secondary}" stroke="${glow}" stroke-width="1.8"/>`;
    case "knight":
      return `<path d="M40 28 L70 18 L100 28 L102 66 L70 72 L38 66 Z" fill="${primary}" stroke="${accent}" stroke-width="2.8"/>
              <path d="M70 18 L70 38" stroke="${glow}" stroke-width="3"/>`;
    case "kabuto":
      return `<path d="M24 38 L46 28 L94 28 L116 38 L100 66 L40 66 Z" fill="${primary}" stroke="${secondary}" stroke-width="3"/>
              <path d="M46 28 L34 14 L58 26 M94 28 L106 14 L82 26" stroke="${accent}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    case "holoframe":
      return `<polygon points="44,24 96,24 106,48 94,68 46,68 34,48" fill="${primary}" fill-opacity="0.72" stroke="${glow}" stroke-width="2.5"/>`;
    case "furnace":
    case "juggernaut":
      return `<rect x="32" y="24" width="76" height="44" rx="8" fill="${primary}" stroke="${secondary}" stroke-width="3.5"/>`;
    case "crowned":
    case "sovereign":
      return `<path d="M42 28 L52 14 L70 24 L88 14 L98 28 L102 66 L38 66 Z" fill="${primary}" stroke="${accent}" stroke-width="2.5"/>`;
    case "astrolabe":
      return `<circle cx="70" cy="46" r="24" fill="${secondary}" stroke="${accent}" stroke-width="3"/>
              <circle cx="70" cy="46" r="18" fill="${primary}" stroke="${glow}" stroke-width="1.5"/>`;
    case "blackhole":
    case "eclipse":
      return `<circle cx="70" cy="46" r="23" fill="#05060C" stroke="${glow}" stroke-width="3"/>
              <circle cx="70" cy="46" r="29" fill="none" stroke="${accent}" stroke-width="1.5" stroke-dasharray="10 4"/>`;
    case "aureole":
    case "seraph":
      return `<path d="M40 30 Q70 14 100 30 L102 64 L38 64 Z" fill="${primary}" stroke="${glow}" stroke-width="2.6"/>
              <circle cx="70" cy="18" r="7" fill="none" stroke="${glow}" stroke-width="2.5"/>`;
    case "sentinel":
      return `<path d="M38 26 L70 16 L102 26 L100 66 L40 66 Z" fill="${primary}" stroke="${glow}" stroke-width="2.5"/>`;
    case "blossom":
      return `<circle cx="70" cy="46" r="22" fill="${primary}" stroke="${accent}" stroke-width="2.5"/>
              <circle cx="46" cy="30" r="7" fill="${accent}"/>
              <circle cx="94" cy="30" r="7" fill="${accent}"/>`;
    case "turban":
      return `<path d="M34 42 C34 18 106 18 106 42 L100 66 L40 66 Z" fill="${accent}" stroke="${secondary}" stroke-width="2.5"/>
              <rect x="38" y="38" width="64" height="28" rx="10" fill="${primary}"/>`;
    case "diver":
      return `<circle cx="70" cy="46" r="25" fill="${primary}" stroke="${secondary}" stroke-width="3"/>
              <circle cx="70" cy="46" r="16" fill="#07131B" stroke="${accent}" stroke-width="2.5"/>`;
    case "dragonhelm":
      return `<path d="M30 34 L48 20 L70 28 L92 20 L110 34 L100 66 L40 66 Z" fill="${primary}" stroke="${accent}" stroke-width="2.5"/>`;
    case "crt":
      return `<rect x="34" y="24" width="72" height="44" rx="4" fill="${primary}" stroke="${secondary}" stroke-width="3"/>
              <rect x="41" y="30" width="58" height="32" rx="2" fill="#090D16" stroke="${accent}" stroke-width="1.5"/>`;
    case "laurel":
      return `<rect x="38" y="26" width="64" height="40" rx="14" fill="${primary}" stroke="${accent}" stroke-width="2.5"/>
              <path d="M34 52 Q26 36 38 24 M106 52 Q114 36 102 24" stroke="${glow}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
    case "corrupted":
      return `<polygon points="36,26 98,24 108,42 94,68 42,66 30,44" fill="${primary}" stroke="${glow}" stroke-width="2.5"/>
              <rect x="32" y="34" width="22" height="4" fill="#22D3EE" opacity="0.8"/>`;
    default:
      return `<rect x="36" y="26" width="68" height="42" rx="12" fill="${primary}" stroke="${secondary}" stroke-width="3"/>`;
  }
}

function renderTorsoAndLimbs(body, primary, secondary, accent, glow, legs) {
  let torso = `<rect x="40" y="72" width="60" height="36" rx="10" fill="${secondary}" stroke="${primary}" stroke-width="2.8"/>`;
  let shoulders = `
    <rect x="24" y="74" width="12" height="24" rx="5" fill="${primary}" stroke="${secondary}" stroke-width="1.8"/>
    <rect x="104" y="74" width="12" height="24" rx="5" fill="${primary}" stroke="${secondary}" stroke-width="1.8"/>`;

  if (body === "agile" || body === "sprinter") {
    torso = `<polygon points="38,72 102,72 90,108 50,108" fill="${secondary}" stroke="${accent}" stroke-width="2.4"/>`;
  } else if (body === "pauldron" || body === "colossus" || body === "imperial" || body === "royal") {
    torso = `<path d="M36 72 L104 72 L96 109 L44 109 Z" fill="${secondary}" stroke="${accent}" stroke-width="2.8"/>`;
    shoulders = `
      <polygon points="18,74 38,68 38,94 20,96" fill="${primary}" stroke="${accent}" stroke-width="2"/>
      <polygon points="122,74 102,68 102,94 120,96" fill="${primary}" stroke="${accent}" stroke-width="2"/>`;
  } else if (body === "samurai" || body === "ceremonial" || body === "kimono") {
    torso = `<path d="M38 72 L102 72 L96 108 L44 108 Z" fill="${secondary}" stroke="${primary}" stroke-width="2.5"/>
             <line x1="46" y1="74" x2="88" y2="106" stroke="${accent}" stroke-width="3"/>
             <line x1="94" y1="74" x2="52" y2="106" stroke="${accent}" stroke-width="2"/>`;
  } else if (body === "arcade" || body === "modular") {
    torso = `<rect x="38" y="72" width="64" height="36" rx="4" fill="${secondary}" stroke="${accent}" stroke-width="2.5"/>`;
  } else if (body === "voidplate" || body === "singularity" || body === "nexus") {
    torso = `<polygon points="42,70 98,70 106,88 86,108 54,108 34,88" fill="${secondary}" stroke="${glow}" stroke-width="2.5"/>`;
  }

  let feet = `
    <rect x="47" y="108" width="16" height="12" rx="4" fill="${primary}"/>
    <rect x="77" y="108" width="16" height="12" rx="4" fill="${primary}"/>`;
  if (legs === "hover") {
    feet = `
      <path d="M46 109 L94 109 L84 120 L56 120 Z" fill="${primary}" stroke="${glow}" stroke-width="1.5"/>
      <ellipse cx="70" cy="124" rx="18" ry="3.5" fill="${glow}" opacity="0.65"/>`;
  } else if (legs === "treads") {
    feet = `
      <rect x="40" y="108" width="24" height="13" rx="6" fill="${secondary}" stroke="${accent}" stroke-width="2"/>
      <rect x="76" y="108" width="24" height="13" rx="6" fill="${secondary}" stroke="${accent}" stroke-width="2"/>`;
  } else if (legs === "voxel") {
    feet = `
      <rect x="46" y="108" width="16" height="12" rx="0" fill="${primary}" stroke="${accent}" stroke-width="1.5"/>
      <rect x="78" y="108" width="16" height="12" rx="0" fill="${primary}" stroke="${accent}" stroke-width="1.5"/>`;
  }

  return `${shoulders}${torso}${feet}`;
}

function renderVisor(visor, glow, accent) {
  switch (visor) {
    case "cyber":
    case "slit":
      return `<rect x="42" y="42" width="56" height="10" rx="3" fill="#070910"/>
              <rect x="46" y="45" width="48" height="4" rx="2" fill="${glow}"/>`;
    case "tactical":
    case "dual":
      return `<rect x="43" y="39" width="23" height="14" rx="4" fill="#070910"/>
              <rect x="74" y="39" width="23" height="14" rx="4" fill="#070910"/>
              <rect x="47" y="43" width="15" height="6" rx="2" fill="${glow}"/>
              <rect x="78" y="43" width="15" height="6" rx="2" fill="${glow}"/>`;
    case "holo":
    case "halo":
      return `<rect x="42" y="38" width="56" height="18" rx="8" fill="#070910" stroke="${glow}" stroke-width="1.6"/>
              <polygon points="54,47 70,40 86,47 70,54" fill="${glow}" opacity="0.92"/>`;
    case "grid":
      return `<rect x="43" y="38" width="54" height="16" rx="4" fill="#070910"/>
              <rect x="48" y="42" width="8" height="8" rx="1" fill="${glow}"/>
              <rect x="66" y="42" width="8" height="8" rx="1" fill="${accent}"/>
              <rect x="84" y="42" width="8" height="8" rx="1" fill="${glow}"/>`;
    case "mono":
      return `<circle cx="70" cy="46" r="11" fill="#070910" stroke="${accent}" stroke-width="1.8"/>
              <circle cx="70" cy="46" r="5" fill="${glow}"/>`;
    case "crown":
      return `<rect x="42" y="40" width="56" height="14" rx="6" fill="#070910" stroke="${accent}" stroke-width="1.5"/>
              <polygon points="50,47 57,42 64,47 57,51" fill="${glow}"/>
              <polygon points="76,47 83,42 90,47 83,51" fill="${glow}"/>`;
    default:
      return `<rect x="44" y="39" width="52" height="16" rx="7" fill="#070910"/>
              <circle cx="57" cy="47" r="4" fill="${glow}"/>
              <circle cx="83" cy="47" r="4" fill="${glow}"/>`;
  }
}

function renderCoreEmblem(emblem, glow, accent) {
  switch (emblem) {
    case "infinity":
      return `<path d="M59 90 C59 85 65 85 70 90 C75 95 81 95 81 90 C81 85 75 85 70 90 C65 95 59 95 59 90 Z" fill="none" stroke="${glow}" stroke-width="2.4"/>`;
    case "crown":
      return `<path d="M60 95 L63 84 L70 89 L77 84 L80 95 Z" fill="${glow}"/>`;
    case "shield":
      return `<path d="M62 82 H78 V91 L70 98 L62 91 Z" fill="${glow}" opacity="0.9"/>`;
    case "star":
    case "sol":
      return `<polygon points="70,80 73,87 80,87 74,91 76,98 70,94 64,98 66,91 60,87 67,87" fill="${glow}"/>`;
    case "flower":
      return `<circle cx="70" cy="90" r="3" fill="#FFF"/>
              <circle cx="70" cy="84" r="3.2" fill="${accent}"/>
              <circle cx="75" cy="88" r="3.2" fill="${accent}"/>
              <circle cx="65" cy="88" r="3.2" fill="${accent}"/>
              <circle cx="67" cy="95" r="3.2" fill="${accent}"/>
              <circle cx="73" cy="95" r="3.2" fill="${accent}"/>`;
    case "heart":
      return `<path d="M70 96 L62 88 A4 4 0 0 1 70 84 A4 4 0 0 1 78 88 Z" fill="${glow}"/>`;
    case "braces":
      return `<text x="70" y="94" text-anchor="middle" fill="${glow}" font-size="13" font-family="monospace" font-weight="bold">{}</text>`;
    case "atom":
      return `<ellipse cx="70" cy="90" rx="10" ry="4" stroke="${glow}" stroke-width="1.6" fill="none"/>
              <ellipse cx="70" cy="90" rx="4" ry="10" stroke="${accent}" stroke-width="1.6" fill="none"/>
              <circle cx="70" cy="90" r="2.5" fill="${glow}"/>`;
    default:
      return `<circle cx="70" cy="90" r="8.5" fill="#070910" stroke="${glow}" stroke-width="2"/>
              <circle cx="70" cy="90" r="4" fill="${glow}"/>`;
  }
}

function renderAccessoryCrest(crest, accent, glow, secondary) {
  if (crest === "antenna") {
    return `<line x1="70" y1="8" x2="70" y2="24" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
            <circle cx="70" cy="7" r="4" fill="${glow}"/>`;
  }
  if (crest === "wings") {
    return `<path d="M32 42 L12 24 L24 50 Z" fill="${glow}" opacity="0.88"/>
            <path d="M108 42 L128 24 L116 50 Z" fill="${glow}" opacity="0.88"/>`;
  }
  if (crest === "crown") {
    return `<path d="M50 24 L56 9 L70 18 L84 9 L90 24 Z" fill="#F59E0B" stroke="${secondary}" stroke-width="1.5"/>`;
  }
  if (crest === "halo") {
    return `<ellipse cx="70" cy="11" rx="24" ry="5" fill="none" stroke="${glow}" stroke-width="2.6"/>`;
  }
  return "";
}

/**
 * Generates bespoke animated inline SVG for any of the 40 robot skins.
 * Used identically across Shop, Inventory, Profile, Dashboard, Leaderboard, and Phaser 3 Arena.
 */
export function renderRobotSvg(skin = {}, size = 120, options = {}) {
  const slug = resolveSlug(skin);
  const bp = SKIN_BLUEPRINTS[slug] || SKIN_BLUEPRINTS["neon-rookie"];
  const primary = esc(skin.primary_color || "#2A3457");
  const secondary = esc(skin.secondary_color || "#18203B");
  const accent = esc(skin.accent_color || "#22D3EE");
  const glow = esc(skin.glow_color || skin.accent_color || "#22D3EE");
  const rarity = esc(skin.rarity || skin.skin_rarity || "common");
  const visor = skin.accessory_visor || skin.visor_style || "standard";
  const crest = skin.accessory_crest || "none";
  const anim = options.animated !== false;

  return `
    <svg width="${size}" height="${size}" viewBox="0 0 140 136" fill="none" xmlns="http://www.w3.org/2000/svg" data-skin-slug="${esc(slug)}" aria-hidden="true">
      ${anim ? `
        <style>
          .rb-spin-slow { transform-origin: 70px 74px; animation: rbSpin 14s linear infinite; }
          .rb-spin-rev { transform-origin: 70px 74px; animation: rbSpin 10s linear reverse infinite; }
          .rb-pulse { animation: rbPulse 2.4s ease-in-out infinite; }
          @keyframes rbSpin { to { transform: rotate(360deg); } }
          @keyframes rbPulse { 0%, 100% { opacity: 0.85; } 50% { opacity: 1; } }
        </style>
      ` : ""}
      ${renderAuraLayer(rarity, glow, accent, anim)}
      ${renderBackHardware(bp.back, primary, secondary, accent, glow)}
      ${renderAccessoryCrest(crest, accent, glow, secondary)}
      ${renderTorsoAndLimbs(bp.body, primary, secondary, accent, glow, bp.legs)}
      ${renderHeadShape(bp.head, primary, secondary, accent, glow)}
      ${renderVisor(visor, glow, accent)}
      <g class="${anim ? "rb-pulse" : ""}">
        ${renderCoreEmblem(bp.emblem, glow, accent)}
      </g>
    </svg>
  `;
}
