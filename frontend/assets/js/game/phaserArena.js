import { sound } from "../utils/sound.js";
import { renderRobotSvg, getSkinSignature } from "../utils/robotSvg.js";

function hexToInt(hex, fallback = 0x7c5cff) {
  if (!hex || typeof hex !== "string") return fallback;
  const cleaned = hex.replace("#", "");
  const parsed = parseInt(cleaned, 16);
  return Number.isNaN(parsed) ? fallback : parsed;
}

const rasterCache = new Map();

function loadRobotRaster(skin, targetPx = 140) {
  const sig = `${getSkinSignature(skin)}|${targetPx}`;
  const existing = rasterCache.get(sig);
  if (existing?.loaded) return Promise.resolve(existing.canvas);
  if (existing?.promise) return existing.promise;

  const svgStr = renderRobotSvg(skin, targetPx, { animated: false }).trim();
  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;

  const promise = new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = targetPx;
      canvas.height = targetPx;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, targetPx, targetPx);
        ctx.drawImage(img, 0, 0, targetPx, targetPx);
      }
      rasterCache.set(sig, { loaded: true, canvas, sig });
      resolve(canvas);
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });

  rasterCache.set(sig, { loaded: false, promise, sig });
  return promise;
}

/**
 * Interactive 2D Grid Robot Simulator powered by Phaser 3
 * rendering the exact equipped player robot model & customization.
 */
export class PhaserArena {
  constructor(mountEl, level, equippedRobot = {}) {
    this.mountEl = mountEl;
    this.level = level;
    this.robotSkin = equippedRobot || {};
    this.speedMultiplier = 1;
    this.game = null;
    this.sceneRef = null;
    this.animTimer = null;
    this.dynamicObjects = [];
    this.crystalSprites = new Map();
    this.terminalObjects = new Map();
    this.doorSprites = new Map();
    this.trailNodes = [];
    this.gridCopy = [];
    this.robotRasterCanvas = null;
    this.currentPos = { x: level.start_x || 0, y: level.start_y || 0, dir: level.start_dir || 0 };
    if (this.mountEl) {
      this.mountEl.dataset.robotSignature = getSkinSignature(this.robotSkin);
    }
    this.init();
  }

  _resetGridCopy() {
    this.gridCopy = (this.level.grid || []).map((row) => row.split(""));
  }

  init() {
    this.destroy();
    this._resetGridCopy();
    this.mountEl.innerHTML = "";

    const cols = this.level.grid_width || (this.level.grid?.[0]?.length || 8);
    const rows = this.level.grid_height || (this.level.grid?.length || 6);
    const tileSize = Math.max(36, Math.min(58, Math.floor(480 / Math.max(cols, rows))));
    this.tileSize = tileSize;
    this.cols = cols;
    this.rows = rows;
    const width = cols * tileSize;
    const height = rows * tileSize;

    // Pre-warm exact SVG -> Canvas raster immediately
    loadRobotRaster(this.robotSkin, 140).then((canvas) => {
      if (!canvas) return;
      this.robotRasterCanvas = canvas;
      if (this.mountEl) {
        this.mountEl.dataset.robotReady = "1";
      }
      if (this.sceneRef && this.robotSpriteHost) {
        this._attachPhaserRobotSprite(this.sceneRef);
      } else if (this.fallbackCanvas) {
        this._renderFallback(this.currentPos.x, this.currentPos.y, this.currentPos.dir);
      }
    });

    if (!window.Phaser) {
      this._initCanvasFallback(width, height);
      return;
    }

    const self = this;
    class ArenaScene extends window.Phaser.Scene {
      constructor() {
        super("ArenaScene");
      }
      create() {
        self.sceneRef = this;
        self._drawPhaserGrid(this);
        self._drawPhaserRobot(this, self.level.start_x, self.level.start_y, self.level.start_dir);
      }
    }

    try {
      this.game = new window.Phaser.Game({
        type: window.Phaser.CANVAS,
        width,
        height,
        parent: this.mountEl,
        backgroundColor: "#090B10",
        scene: [ArenaScene],
        banner: false,
      });
    } catch {
      this._initCanvasFallback(width, height);
    }
  }

  _drawPhaserGrid(scene) {
    this.dynamicObjects.forEach((o) => o?.destroy?.());
    this.dynamicObjects = [];
    this.crystalSprites.clear();
    this.terminalObjects.clear();
    this.doorSprites.clear();
    this.trailNodes = [];
    scene.children.removeAll();

    const ts = this.tileSize;
    const themeColor = hexToInt(this.level.world_theme_color || "#7C5CFF");
    const reducedMotion = document.documentElement.getAttribute("data-reduced-motion") === "true";

    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const ch = this.gridCopy[y][x];
        const cx = x * ts + ts / 2;
        const cy = y * ts + ts / 2;

        const isWall = ch === "#";
        const floor = scene.add.rectangle(cx, cy, ts - 2, ts - 2, isWall ? 0x171a26 : 0x0e111a);
        floor.setStrokeStyle(1, isWall ? 0x2b3148 : 0x1b2030);

        if (isWall) {
          const wall = scene.add.rectangle(cx, cy, ts - 10, ts - 10, 0x23283b);
          wall.setStrokeStyle(1.5, 0x3b4464);
          scene.add.rectangle(cx, cy - ts * 0.14, ts - 16, 3, themeColor, 0.35);
        } else if (ch === "G") {
          const ring = scene.add.circle(cx, cy, ts * 0.34, 0x34d399, 0.18);
          ring.setStrokeStyle(2, 0x34d399);
          scene.add.text(cx, cy, "G", {
            fontFamily: "JetBrains Mono, monospace",
            fontSize: `${Math.round(ts * 0.36)}px`,
            color: "#34D399",
            fontStyle: "bold",
          }).setOrigin(0.5);
          if (scene.tweens && !reducedMotion) {
            scene.tweens.add({
              targets: ring,
              scale: { from: 0.92, to: 1.08 },
              alpha: { from: 0.25, to: 0.6 },
              duration: 1300,
              yoyo: true,
              repeat: -1,
            });
          }
        } else if (ch === "B") {
          const drop = scene.add.rectangle(cx, cy, ts * 0.68, ts * 0.68, 0x22d3ee, 0.14);
          drop.setStrokeStyle(2, 0x22d3ee);
          scene.add.text(cx, cy, "B", {
            fontFamily: "JetBrains Mono, monospace",
            fontSize: `${Math.round(ts * 0.34)}px`,
            color: "#22D3EE",
          }).setOrigin(0.5);
        } else if (ch === "C") {
          const gem = scene.add.polygon(
            cx,
            cy,
            [0, -ts * 0.27, ts * 0.22, 0, 0, ts * 0.27, -ts * 0.22, 0],
            0x22d3ee,
            0.92
          );
          gem.setStrokeStyle(1.5, 0xffffff, 0.85);
          gem.setData("tileKey", `${x},${y}`);
          this.crystalSprites.set(`${x},${y}`, gem);
          this.dynamicObjects.push(gem);
          if (scene.tweens && !reducedMotion) {
            scene.tweens.add({
              targets: gem,
              scaleX: { from: 0.88, to: 1.06 },
              scaleY: { from: 0.88, to: 1.06 },
              duration: 1000,
              yoyo: true,
              repeat: -1,
            });
          }
        } else if (ch === "T" || ch === "t") {
          const active = ch === "t";
          const term = scene.add.rectangle(cx, cy, ts * 0.64, ts * 0.64, active ? 0x34d399 : 0xf59e0b, 0.22);
          term.setStrokeStyle(2, active ? 0x34d399 : 0xf59e0b);
          const termLabel = scene.add.text(cx, cy, "T", {
            fontFamily: "JetBrains Mono, monospace",
            fontSize: `${Math.round(ts * 0.34)}px`,
            color: active ? "#34D399" : "#F59E0B",
            fontStyle: "bold",
          }).setOrigin(0.5);
          this.terminalObjects.set(`${x},${y}`, { rect: term, label: termLabel });
        } else if (ch === "D") {
          const door = scene.add.rectangle(cx, cy, ts - 6, ts - 6, 0x9333ea, 0.34);
          door.setStrokeStyle(2, 0xc084fc);
          door.setData("doorKey", `${x},${y}`);
          this.doorSprites.set(`${x},${y}`, door);
          this.dynamicObjects.push(door);
        } else if (ch === "X") {
          const haz = scene.add.rectangle(cx, cy, ts * 0.72, ts * 0.72, 0xfb7185, 0.22);
          haz.setStrokeStyle(2, 0xfb7185);
          scene.add.text(cx, cy, "!", {
            fontFamily: "JetBrains Mono, monospace",
            fontSize: `${Math.round(ts * 0.38)}px`,
            color: "#FB7185",
            fontStyle: "bold",
          }).setOrigin(0.5);
        }

        if (x === this.level.start_x && y === this.level.start_y) {
          const pad = scene.add.circle(cx, cy, ts * 0.28, themeColor, 0.14);
          pad.setStrokeStyle(1, themeColor, 0.45);
          scene.add.text(cx, cy, "S", {
            fontFamily: "JetBrains Mono, monospace",
            fontSize: `${Math.round(ts * 0.26)}px`,
            color: "#94A3B8",
            fontStyle: "bold",
          }).setOrigin(0.5).setAlpha(0.65);
        }
      }
    }
  }

  _drawPhaserRobot(scene, gx, gy, dir) {
    this.currentPos = { x: gx, y: gy, dir };
    if (this.robotContainer) {
      this.robotContainer.destroy();
    }
    const ts = this.tileSize;
    const cx = gx * ts + ts / 2;
    const cy = gy * ts + ts / 2;
    const glow = hexToInt(this.robotSkin.glow_color || this.robotSkin.accent_color || "#22D3EE");

    const container = scene.add.container(cx, cy);
    container.setDepth(20);

    // Directional compass ring (rotates toward facing direction without flipping robot upside-down)
    const dirRing = scene.add.container(0, 0);
    const orbit = scene.add.circle(0, 0, ts * 0.42, glow, 0.08);
    orbit.setStrokeStyle(1.5, glow, 0.65);
    const arrow = scene.add.triangle(0, -ts * 0.44, -5, 6, 5, 6, 0, -4, glow, 1);
    dirRing.add([orbit, arrow]);
    dirRing.setAngle(dir * 90);

    // Shadow under floating bot
    const shadow = scene.add.ellipse(0, ts * 0.32, ts * 0.46, ts * 0.14, 0x000000, 0.45);

    // Upright sprite host where exact SVG texture mounts
    const spriteHost = scene.add.container(0, -1);

    container.add([shadow, dirRing, spriteHost]);

    this.robotContainer = container;
    this.robotDirRing = dirRing;
    this.robotSpriteHost = spriteHost;

    this._attachPhaserRobotSprite(scene);

    const reducedMotion = document.documentElement.getAttribute("data-reduced-motion") === "true";
    if (scene.tweens && !reducedMotion) {
      scene.tweens.add({
        targets: spriteHost,
        y: { from: -2.5, to: 1.5 },
        duration: 1100,
        ease: "Sine.easeInOut",
        yoyo: true,
        repeat: -1,
      });
    }
  }

  _attachPhaserRobotSprite(scene) {
    if (!this.robotSpriteHost || !scene?.textures) return;
    this.robotSpriteHost.removeAll(true);
    const ts = this.tileSize;
    const drawSize = Math.round(ts * 0.88);

    if (this.robotRasterCanvas) {
      const texKey = `cq-bot-${getSkinSignature(this.robotSkin)}`;
      if (!scene.textures.exists(texKey)) {
        scene.textures.addCanvas(texKey, this.robotRasterCanvas);
      }
      const img = scene.add.image(0, 0, texKey);
      img.setDisplaySize(drawSize, drawSize);
      this.robotSpriteHost.add(img);
    } else {
      const primary = hexToInt(this.robotSkin.primary_color || "#7C5CFF");
      const glow = hexToInt(this.robotSkin.glow_color || this.robotSkin.accent_color || "#22D3EE");
      const placeholder = scene.add.rectangle(0, 0, ts * 0.56, ts * 0.56, primary, 1);
      placeholder.setStrokeStyle(2, glow);
      this.robotSpriteHost.add(placeholder);
    }
  }

  _spawnStepTrail(scene, gx, gy) {
    const ts = this.tileSize;
    const cx = gx * ts + ts / 2;
    const cy = gy * ts + ts / 2;
    const glow = hexToInt(this.robotSkin.glow_color || this.robotSkin.accent_color || "#22D3EE");
    const trailType = this.robotSkin.trail_effect || "pulse";

    let node;
    if (trailType === "spark") {
      node = scene.add.star(cx, cy, 4, 2, 6, glow, 0.85);
    } else if (trailType === "matrix") {
      node = scene.add.rectangle(cx, cy, ts * 0.22, ts * 0.22, glow, 0.72);
    } else if (trailType === "plasma") {
      node = scene.add.circle(cx, cy, ts * 0.22, glow, 0.45);
      node.setStrokeStyle(1.5, glow, 0.9);
    } else {
      node = scene.add.circle(cx, cy, ts * 0.14, glow, 0.58);
    }
    node.setDepth(10);
    this.trailNodes.push(node);

    const reducedMotion = document.documentElement.getAttribute("data-reduced-motion") === "true";
    if (scene.tweens && !reducedMotion) {
      scene.tweens.add({
        targets: node,
        alpha: 0,
        scale: 0.35,
        duration: 620,
        onComplete: () => node.destroy(),
      });
    }
  }

  _spawnBurstFx(scene, gx, gy, colorHex) {
    const reducedMotion = document.documentElement.getAttribute("data-reduced-motion") === "true";
    if (!scene?.tweens || reducedMotion) return;
    const ts = this.tileSize;
    const cx = gx * ts + ts / 2;
    const cy = gy * ts + ts / 2;
    const ring = scene.add.circle(cx, cy, ts * 0.18, colorHex, 0.35);
    ring.setStrokeStyle(2, colorHex, 0.95);
    ring.setDepth(25);
    scene.tweens.add({
      targets: ring,
      scale: 2.1,
      alpha: 0,
      duration: 380,
      ease: "Cubic.easeOut",
      onComplete: () => ring.destroy(),
    });
  }

  _initCanvasFallback(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    this.mountEl.appendChild(canvas);
    this.fallbackCanvas = canvas;
    this._renderFallback(this.level.start_x, this.level.start_y, this.level.start_dir);
  }

  _renderFallback(rx, ry, rdir) {
    this.currentPos = { x: rx, y: ry, dir: rdir };
    if (!this.fallbackCanvas) return;
    const ctx = this.fallbackCanvas.getContext("2d");
    const ts = this.tileSize;
    ctx.fillStyle = "#090B10";
    ctx.fillRect(0, 0, this.fallbackCanvas.width, this.fallbackCanvas.height);

    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const ch = this.gridCopy[y][x];
        ctx.fillStyle = ch === "#" ? "#1D2234" : "#0E111A";
        ctx.fillRect(x * ts + 1, y * ts + 1, ts - 2, ts - 2);
        if (ch === "G") {
          ctx.fillStyle = "#34D399";
          ctx.font = `bold ${Math.round(ts * 0.36)}px monospace`;
          ctx.fillText("G", x * ts + ts * 0.38, y * ts + ts * 0.62);
        } else if (ch === "C") {
          ctx.fillStyle = "#22D3EE";
          ctx.beginPath();
          ctx.arc(x * ts + ts / 2, y * ts + ts / 2, ts * 0.22, 0, Math.PI * 2);
          ctx.fill();
        } else if (ch === "T") {
          ctx.fillStyle = "#F59E0B";
          ctx.fillRect(x * ts + ts * 0.25, y * ts + ts * 0.25, ts * 0.5, ts * 0.5);
        } else if (ch === "D") {
          ctx.fillStyle = "#A855F7";
          ctx.fillRect(x * ts + 4, y * ts + 4, ts - 8, ts - 8);
        } else if (ch === "X") {
          ctx.fillStyle = "#FB7185";
          ctx.fillText("!", x * ts + ts * 0.42, y * ts + ts * 0.64);
        }
      }
    }

    const cx = rx * ts + ts / 2;
    const cy = ry * ts + ts / 2;
    const glow = this.robotSkin.glow_color || this.robotSkin.accent_color || "#22D3EE";

    // Draw directional collar
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((rdir * Math.PI) / 2);
    ctx.strokeStyle = glow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, ts * 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.moveTo(0, -ts * 0.48);
    ctx.lineTo(-5, -ts * 0.35);
    ctx.lineTo(5, -ts * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Draw exact upright robot skin raster
    if (this.robotRasterCanvas) {
      const sz = ts * 0.86;
      ctx.drawImage(this.robotRasterCanvas, cx - sz / 2, cy - sz / 2, sz, sz);
    } else {
      ctx.fillStyle = this.robotSkin.primary_color || "#7C5CFF";
      ctx.fillRect(cx - ts * 0.26, cy - ts * 0.26, ts * 0.52, ts * 0.52);
    }
  }

  reset() {
    if (this.animTimer) {
      clearTimeout(this.animTimer);
      this.animTimer = null;
    }
    this._resetGridCopy();
    if (this.sceneRef) {
      this._drawPhaserGrid(this.sceneRef);
      this._drawPhaserRobot(this.sceneRef, this.level.start_x, this.level.start_y, this.level.start_dir);
    } else if (this.fallbackCanvas) {
      this._renderFallback(this.level.start_x, this.level.start_y, this.level.start_dir);
    }
  }

  playTrace(trace, onComplete) {
    this.reset();
    if (!Array.isArray(trace) || trace.length === 0) {
      onComplete?.();
      return;
    }

    const reducedMotion = document.documentElement.getAttribute("data-reduced-motion") === "true";
    const stepDelay = reducedMotion ? 45 : Math.max(55, Math.round(200 / this.speedMultiplier));
    let idx = 0;

    const advance = () => {
      if (idx >= trace.length) {
        onComplete?.();
        return;
      }
      const ev = trace[idx++];
      if (ev.action === "collect") {
        this.gridCopy[ev.y][ev.x] = ".";
        sound.collect();
      } else if (ev.action === "interact") {
        if (ev.ty !== undefined && ev.tx !== undefined) {
          this.gridCopy[ev.ty][ev.tx] = "t";
        }
        if (Array.isArray(ev.opened_doors)) {
          ev.opened_doors.forEach(([dx, dy]) => {
            if (this.gridCopy[dy]) this.gridCopy[dy][dx] = ".";
          });
        }
        sound.collect();
      } else if (ev.action === "move") {
        sound.step();
      } else if (ev.action === "bump" || ev.action === "blocked" || ev.action === "hazard") {
        sound.error();
      }

      if (this.sceneRef) {
        if (ev.action === "move") {
          this._spawnStepTrail(this.sceneRef, this.currentPos.x, this.currentPos.y);
        }

        if (ev.action === "collect") {
          const key = `${ev.x},${ev.y}`;
          const gem = this.crystalSprites.get(key);
          if (gem) {
            gem.destroy();
            this.crystalSprites.delete(key);
          }
          this._spawnBurstFx(this.sceneRef, ev.x, ev.y, 0x22d3ee);
        } else if (ev.action === "interact") {
          if (ev.ty !== undefined && ev.tx !== undefined) {
            const termObj = this.terminalObjects.get(`${ev.tx},${ev.ty}`);
            if (termObj) {
              termObj.rect.setFillStyle(0x34d399, 0.22);
              termObj.rect.setStrokeStyle(2, 0x34d399);
              termObj.label.setColor("#34D399");
            }
          }
          if (Array.isArray(ev.opened_doors)) {
            ev.opened_doors.forEach(([dx, dy]) => {
              const dKey = `${dx},${dy}`;
              const door = this.doorSprites.get(dKey);
              if (door) {
                door.destroy();
                this.doorSprites.delete(dKey);
              }
            });
          }
          this._spawnBurstFx(this.sceneRef, ev.x, ev.y, 0x34d399);
        }

        if (this.robotContainer) {
          const ts = this.tileSize;
          const nx = ev.x * ts + ts / 2;
          const ny = ev.y * ts + ts / 2;
          this.currentPos = { x: ev.x, y: ev.y, dir: ev.dir };

          if (this.sceneRef.tweens && !reducedMotion) {
            this.sceneRef.tweens.add({
              targets: this.robotContainer,
              x: nx,
              y: ny,
              duration: Math.max(40, stepDelay - 20),
              ease: "Quad.easeOut",
            });
            if (this.robotDirRing) {
              this.sceneRef.tweens.add({
                targets: this.robotDirRing,
                angle: ev.dir * 90,
                duration: Math.max(35, stepDelay - 25),
                ease: "Quad.easeOut",
              });
            }
          } else {
            this.robotContainer.setPosition(nx, ny);
            this.robotDirRing?.setAngle(ev.dir * 90);
          }

          if (ev.action === "bump" || ev.action === "blocked" || ev.action === "hazard") {
            this._spawnBurstFx(this.sceneRef, ev.x, ev.y, 0xfb7185);
          }
        }
      } else if (this.fallbackCanvas) {
        this._renderFallback(ev.x, ev.y, ev.dir);
      }

      this.animTimer = setTimeout(advance, stepDelay);
    };

    advance();
  }

  destroy() {
    if (this.animTimer) {
      clearTimeout(this.animTimer);
      this.animTimer = null;
    }
    this.trailNodes = [];
    if (this.game) {
      try {
        this.game.destroy(true);
      } catch { /* ignore */ }
      this.game = null;
      this.sceneRef = null;
    }
  }
}
