import test from "node:test";
import assert from "node:assert/strict";
import { SKIN_BLUEPRINTS, renderRobotSvg, getSkinSignature } from "./robotSvg.js";

const EXPECTED_40_SLUGS = [
  "neon-rookie", "copper-byte", "forest-scout", "cloud-pixel", "arctic-shell",
  "sunset-runner", "mono-bot", "circuit-lime",
  "deep-ocean", "crimson-pulse", "solar-drift", "ghost-protocol", "digital-camo",
  "frost-circuit", "amber-core", "synthwave", "quantum-blue", "void-walker",
  "aurora-bot", "toxic-neon", "plasma-knight", "cyber-samurai", "holo-phantom",
  "starforge", "nebula-king", "chrono-bot",
  "singularity", "solar-emperor", "dark-matter", "galaxy-guardian", "titan-core",
  "infinity-engine",
  "sakura-circuit", "desert-mirage", "oceanic-explorer", "lunar-festival", "pixel-retro",
  "golden-syntax", "glitch-specter", "aurora-crown",
];

test("defines bespoke blueprints for all 40 seeded skins", () => {
  assert.equal(EXPECTED_40_SLUGS.length, 40);
  for (const slug of EXPECTED_40_SLUGS) {
    assert.ok(SKIN_BLUEPRINTS[slug], `Missing blueprint for ${slug}`);
    const svg = renderRobotSvg({ skin_slug: slug, primary_color: "#6D7CFF", secondary_color: "#1B2540", accent_color: "#22D3EE" }, 120);
    assert.ok(svg.includes(`data-skin-slug="${slug}"`), `SVG should carry skin slug ${slug}`);
    assert.ok(svg.includes("<svg") && svg.includes("</svg>"));
  }
});

test("distinct skins produce distinct visual SVG geometry", () => {
  const svgs = EXPECTED_40_SLUGS.map((slug) =>
    renderRobotSvg(
      { skin_slug: slug, primary_color: "#4F46E5", secondary_color: "#111827", accent_color: "#22D3EE", rarity: "epic" },
      120,
      { animated: false }
    )
  );
  const uniqueCount = new Set(svgs).size;
  assert.ok(uniqueCount >= 38, `Expected highly distinct models across 40 skins, got ${uniqueCount}`);
});

test("cosmetic overrides update SVG output and signature", () => {
  const base = { skin_slug: "cyber-samurai", primary_color: "#991B1B", secondary_color: "#18181B", accent_color: "#F87171" };
  const custom = { ...base, glow_color: "#34D399", accessory_crest: "crown", accessory_visor: "holo" };
  assert.notEqual(getSkinSignature(base), getSkinSignature(custom));
  const customSvg = renderRobotSvg(custom, 120);
  assert.ok(customSvg.includes("#34D399"));
  assert.ok(customSvg.includes("#F59E0B"));
});
