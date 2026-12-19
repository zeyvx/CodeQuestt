import { api } from "../api.js";
import { state, refreshSession } from "../state.js";
import { t, localizedField } from "../i18n/index.js";
import { esc, renderIcons } from "../utils/dom.js";
import { renderRobotSvg } from "../utils/robotSvg.js";
import { sound } from "../utils/sound.js";
import { celebrateRewards, showToast } from "../utils/toast.js";
import { renderWorkspaceShell } from "../components/nav.js";
import { PhaserArena } from "../game/phaserArena.js";
import { CodeEditorWrapper } from "../game/codeEditor.js";
import { QuestGuidePanel } from "../game/questGuide.js";

let activeArena = null;
let activeEditor = null;
let arenaStartTime = Date.now();
let runSeq = 0;

const COMMAND_DOCS = {
  "move()": { group: "Робот", desc: "Шаг на 1 клетку вперёд (или move(n) на n шагов)." },
  "turn_left()": { group: "Робот", desc: "Поворот на 90° влево." },
  "turn_right()": { group: "Робот", desc: "Поворот на 90° вправо." },
  "collect()": { group: "Робот", desc: "Подобрать кристалл C на текущей клетке." },
  "interact()": { group: "Робот", desc: "Активировать терминал T рядом или под роботом." },
  "deliver()": { group: "Робот", desc: "Выгрузить собранные кристаллы на платформу B." },
  "front_clear()": { group: "Сенсоры", desc: "true, если клетка впереди свободна от стен и закрытых шлюзов." },
  "has_item()": { group: "Сенсоры", desc: "true, если под роботом лежит кристалл C." },
  "has_terminal()": { group: "Сенсоры", desc: "true, если робот на терминале T." },
  "at_goal()": { group: "Сенсоры", desc: "true, если робот дошёл до зелёной цели G." },
  "scan()": { group: "Сенсоры", desc: "Определяет тип клетки впереди ('wall', 'hazard', 'crystal', 'door', 'goal', 'clear')." },
  "facing()": { group: "Сенсоры", desc: "Возвращает текущее направление: 'N', 'E', 'S' или 'W'." },
  "let x = ...": { group: "Данные", desc: "Создание переменной: let steps = 5." },
  "read_data()": { group: "Данные", desc: "Получить входной пакет данных текущей миссии." },
  "send()": { group: "Данные", desc: "Отправить вычисленный ответ на проверку." },
  "say()": { group: "Данные", desc: "Вывести отладочное сообщение в консоль: say(x)." },
  "when / orwhen / otherwise": { group: "Логика и циклы", desc: "Условный выбор ветки выполнения (if / elif / else)." },
  "repeat(n):": { group: "Логика и циклы", desc: "Повторить блок с отступом ровно n раз." },
  "each x in arr:": { group: "Логика и циклы", desc: "Перебрать все элементы списка или строки." },
  "during условие:": { group: "Логика и циклы", desc: "Повторять блок, пока условие истинно." },
  "stop / skip": { group: "Логика и циклы", desc: "stop завершает цикл, skip переходит к следующей итерации." },
  "task name():": { group: "Функции", desc: "Объявить собственную переиспользуемую команду." },
  "give значение": { group: "Функции", desc: "Вернуть результат из задачи task." },
  "guard / on_error": { group: "Надёжность", desc: "Перехват ошибок (ZeroDivisionError, IndexError, ValueError)." },
};

function _describeCommand(cmd) {
  if (COMMAND_DOCS[cmd]) return COMMAND_DOCS[cmd];
  if (cmd.includes("add_item")) return { group: "Списки", desc: "add_item(arr, x) — добавить элемент x в конец списка." };
  if (cmd.includes("take_last")) return { group: "Списки", desc: "take_last(arr) — удалить и вернуть последний элемент." };
  if (cmd.includes("length")) return { group: "Данные", desc: "length(x) — длина списка или строки." };
  if (cmd.includes("text()") || cmd.includes("upper()") || cmd.includes("trim()")) {
    return { group: "Строки и типы", desc: "text(x) — перевод в строку; trim(s) — убрать пробелы; upper(s) — в верхний регистр." };
  }
  if (cmd.includes("get_val")) return { group: "Словари", desc: "get_val(d, key, default) — безопасно получить значение по ключу." };
  if (cmd.includes("keys") || cmd.includes("values") || cmd.includes("pairs")) {
    return { group: "Словари", desc: "keys(d) — ключи, values(d) — значения, pairs(d) — пары (ключ, значение)." };
  }
  if (cmd.includes("unique_items") || cmd.includes("common_items")) {
    return { group: "Коллекции", desc: "unique_items(arr) — убрать дубликаты; common_items(a, b) — общие элементы." };
  }
  if (cmd.includes("sort_up") || cmd.includes("sort_down")) {
    return { group: "Алгоритмы", desc: "sort_up(arr) — по возрастанию; sort_down(arr) — по убыванию." };
  }
  if (cmd.includes("smallest") || cmd.includes("largest")) {
    return { group: "Алгоритмы", desc: "smallest(arr) — минимум; largest(arr) — максимум." };
  }
  return { group: "Синтаксис", desc: "Доступная конструкция языка CODEQUEST для этой миссии." };
}

function _openCommandsModal(lvl) {
  const modalRoot = document.getElementById("modal-root");
  if (!modalRoot) return;
  const cmds = lvl.allowed_commands || [];
  const itemsHtml = cmds.map((cmd) => {
    const info = _describeCommand(cmd);
    return `
      <div class="cmd-ref-card">
        <div class="cmd-ref-head">
          <code class="cmd-ref-code">${esc(cmd)}</code>
          <span class="cmd-ref-group">${esc(info.group)}</span>
        </div>
        <p class="cmd-ref-desc">${esc(info.desc)}</p>
      </div>
    `;
  }).join("");

  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="cmds-modal-backdrop">
      <div class="modal-card cmd-ref-modal" role="dialog" aria-modal="true" aria-labelledby="cmds-modal-title">
        <div class="panel-header" style="margin-bottom:12px;">
          <div>
            <div class="section-kicker" style="margin-bottom:4px;"><i data-lucide="terminal"></i><span>Справочник миссии ${lvl.order_index}</span></div>
            <h2 id="cmds-modal-title" style="font-size:1.35rem;">Доступные команды</h2>
          </div>
          <button type="button" class="icon-btn" id="cmds-close-x" aria-label="Закрыть"><i data-lucide="x"></i></button>
        </div>
        <p style="color:var(--text-secondary);font-size:0.88rem;margin-bottom:14px;">
          Используйте эти команды и конструкции языка CODEQUEST в редакторе справа. Блоки после двоеточия <code>:</code> пишутся с отступом 4 пробела.
        </p>
        <div class="cmd-ref-grid">
          ${itemsHtml}
        </div>
        <div style="display:flex;justify-content:flex-end;margin-top:18px;">
          <button type="button" class="btn btn-primary" id="cmds-close-btn">${esc(t("common.close"))}</button>
        </div>
      </div>
    </div>
  `;
  renderIcons(modalRoot);
  const close = () => { modalRoot.innerHTML = ""; };
  document.getElementById("cmds-close-x")?.addEventListener("click", close);
  document.getElementById("cmds-close-btn")?.addEventListener("click", close);
  document.getElementById("cmds-modal-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "cmds-modal-backdrop") close();
  });
}

export function cleanupArena() {
  runSeq += 1;
  if (activeArena) {
    activeArena.destroy();
    activeArena = null;
  }
  if (activeEditor) {
    activeEditor.destroy();
    activeEditor = null;
  }
}

export async function renderArena(root, levelId, navigate) {
  cleanupArena();
  arenaStartTime = Date.now();
  root.innerHTML = renderWorkspaceShell(t("common.loading"), `<div class="panel">${t("common.loading")}</div>`, { isArena: true });

  let data;
  try {
    data = await api.get(`/api/levels/${levelId}`);
  } catch (err) {
    root.innerHTML = renderWorkspaceShell("Арена", `<div class="form-error">${esc(err.message)}</div>`, { isArena: true });
    return;
  }

  const lvl = data.level;
  const prog = data.progress;
  const draftKey = `cq_qs_draft_${state.user?.id || 0}_${lvl.id}`;
  const isLegacyDraft = (code) =>
    Boolean(code && (/\brobot\./.test(code) || /^\s*(def|for|while|if|elif|else|try|except|import)\b/m.test(code)));
  const safeLastCode = prog.last_code && !isLegacyDraft(prog.last_code) ? prog.last_code : null;
  const initialCode = safeLastCode || lvl.starter_code || "";
  const eqRobot = state.user?.equipped_robot || {};

  const html = `
    <div class="arena-shell">
      <div class="arena-header-bar">
        <div>
          <div class="meta-line">
            <a href="/worlds/${lvl.world_id}" data-link style="color:var(--cyan);font-weight:600;">${esc(localizedField(lvl, "world_title") || lvl.world_title_ru)}</a>
            <span class="meta-sep">·</span>
            <span>${lvl.is_boss ? esc(t("common.boss")) : `Миссия ${lvl.order_index}`}</span>
            <span class="meta-sep">·</span>
            <span class="tabular-nums">Par: ${lvl.par_commands} команд</span>
          </div>
          <h2 style="font-size:1.25rem;margin-top:4px;">${esc(localizedField(lvl, "title"))}</h2>
        </div>

        <div class="arena-header-actions">
          <a href="/inventory" data-link class="arena-bot-pill" title="Сменить скин робота">
            ${renderRobotSvg(eqRobot, 26, { animated: false })}
            <span>${esc(eqRobot.skin_name || "Neon Rookie")}</span>
          </a>
          <div class="segmented" aria-label="Скорость симуляции">
            <button class="seg-btn active" data-speed="1">1x</button>
            <button class="seg-btn" data-speed="2">2x</button>
            <button class="seg-btn" data-speed="3">3x</button>
          </div>
          <a href="/levels/${lvl.id}" data-link class="btn btn-secondary btn-sm">Инструкция</a>
        </div>
      </div>

      <div class="arena-workspace">
        <div class="arena-stage-col">
          <div class="arena-canvas-card">
            <div class="arena-stage-goalbar">
              <div style="font-size:0.9rem;color:var(--text-secondary);"><strong>${esc(t("arena.goal"))}:</strong> ${esc(lvl.goal_ru)}</div>
              <div class="arena-stage-goal-actions">
                <div class="meta-line tabular-nums"><span>+${lvl.xp_reward} XP</span><span class="meta-sep">·</span><span>+${lvl.coin_reward} BC</span></div>
                <button type="button" class="btn btn-secondary btn-sm" id="open-commands-btn" title="Открыть доступные команды">
                  <i data-lucide="book-open"></i>
                  <span>Команды</span>
                </button>
              </div>
            </div>
            <div id="phaser-mount" class="phaser-mount" data-testid="arena-stage"></div>
          </div>

          <div id="questguide-mount"></div>
        </div>

        <div class="arena-editor-col">
          <div class="editor-panel">
            <div class="editor-toolbar">
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button class="btn btn-primary btn-sm" id="run-code-btn">
                  <i data-lucide="play"></i>
                  <span>${esc(t("arena.runCode"))}</span>
                </button>
                <button class="btn btn-secondary btn-sm" id="reset-code-btn">
                  <i data-lucide="rotate-ccw"></i>
                  <span>${esc(t("arena.resetCode"))}</span>
                </button>
                <button class="btn btn-ghost btn-sm" id="format-code-btn">${esc(t("arena.formatCode"))}</button>
                <button class="btn btn-ghost btn-sm" id="clear-code-btn">${esc(t("arena.clearCode"))}</button>
              </div>
              <div style="display:flex;gap:6px;">
                <button class="btn btn-ghost btn-sm" id="undo-btn" title="Undo"><i data-lucide="undo-2"></i></button>
                <button class="btn btn-ghost btn-sm" id="redo-btn" title="Redo"><i data-lucide="redo-2"></i></button>
              </div>
            </div>
            <div id="editor-mount" class="editor-mount"></div>
          </div>

          <div class="console-panel">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:0.9rem;">${esc(t("arena.console"))}</strong>
              <span id="run-stats-line" class="meta-line tabular-nums"></span>
            </div>
            <div id="console-output" class="console-output">Готов к запуску. Нажмите «${esc(t("arena.runCode"))}».</div>
            <div id="test-report-list" class="form-stack" style="gap:6px;"></div>
          </div>
        </div>
      </div>
    </div>
  `;

  root.innerHTML = renderWorkspaceShell(localizedField(lvl, "title"), html, { isArena: true });
  renderIcons(root);

  const phaserEl = document.getElementById("phaser-mount");
  const editorEl = document.getElementById("editor-mount");
  const qgEl = document.getElementById("questguide-mount");

  activeArena = new PhaserArena(phaserEl, lvl, eqRobot);
  activeEditor = new CodeEditorWrapper(editorEl, initialCode, draftKey);
  const qg = new QuestGuidePanel(qgEl, lvl.id, prog.hints_used || 0);

  document.getElementById("open-commands-btn")?.addEventListener("click", () => {
    _openCommandsModal(lvl);
  });

  root.querySelectorAll("[data-speed]").forEach((btn) => {
    btn.addEventListener("click", () => {
      root.querySelectorAll("[data-speed]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      if (activeArena) activeArena.speedMultiplier = Number(btn.getAttribute("data-speed")) || 1;
    });
  });

  document.getElementById("undo-btn")?.addEventListener("click", () => activeEditor?.undo());
  document.getElementById("redo-btn")?.addEventListener("click", () => activeEditor?.redo());
  document.getElementById("format-code-btn")?.addEventListener("click", () => activeEditor?.formatCode());
  document.getElementById("clear-code-btn")?.addEventListener("click", () => {
    runSeq += 1;
    activeEditor?.setValue("");
    activeArena?.reset();
  });
  document.getElementById("reset-code-btn")?.addEventListener("click", () => {
    runSeq += 1;
    localStorage.removeItem(draftKey);
    activeEditor?.setValue(lvl.starter_code || "");
    activeArena?.reset();
    document.getElementById("console-output").textContent = "Код сброшен к стартовому шаблону.";
    document.getElementById("test-report-list").innerHTML = "";
  });

  const runBtn = document.getElementById("run-code-btn");
  runBtn?.addEventListener("click", async () => {
    if (!activeEditor || !activeArena) return;
    const mySeq = ++runSeq;
    runBtn.disabled = true;
    runBtn.classList.add("is-loading");
    const consoleEl = document.getElementById("console-output");
    const statsEl = document.getElementById("run-stats-line");
    const testsEl = document.getElementById("test-report-list");

    consoleEl.innerHTML = `<span class="console-line-info">Выполнение кода на сервере...</span>`;
    testsEl.innerHTML = "";

    const deltaSec = Math.min(60, Math.max(1, Math.round((Date.now() - arenaStartTime) / 1000)));
    arenaStartTime = Date.now();

    try {
      const res = await api.post(`/api/levels/${lvl.id}/run`, {
        code: activeEditor.getValue(),
        hints_used: qg.hintsUsed || 0,
        study_seconds_delta: deltaSec,
      });

      if (mySeq !== runSeq || !activeArena) return;

      qg.setDiagnosis(res.questguide);
      statsEl.textContent = `Команд: ${res.commands_count} · Тестов: ${res.passed_tests}/${res.total_tests}`;

      const lines = [];
      if (Array.isArray(res.logs) && res.logs.length > 0) {
        res.logs.forEach((l) => lines.push(`<span class="console-line-info">${esc(l)}</span>`));
      }
      if (res.error) {
        lines.push(`<span class="console-line-err">[${esc(res.error.type)}]${res.error.line ? ` строка ${res.error.line}:` : ""} ${esc(res.error.message)}</span>`);
      } else if (res.success) {
        lines.push(`<span class="console-line-ok">${esc(t("arena.victory"))} ★ ${res.stars}/3</span>`);
      } else if (res.failure_reason) {
        lines.push(`<span class="console-line-err">${esc(res.failure_reason)}</span>`);
      }
      consoleEl.innerHTML = lines.join("\n") || "Готово.";

      testsEl.innerHTML = (res.tests || []).map((tr) => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;border-radius:var(--radius-sm);background:var(--bg-secondary);font-size:0.82rem;">
          <span>${esc(tr.name)}</span>
          <span style="color:${tr.passed ? "var(--success)" : "var(--danger)"};font-weight:700;">
            ${tr.passed ? "PASS" : "FAIL"}
          </span>
        </div>
      `).join("");

      activeArena.playTrace(res.trace, async () => {
        if (mySeq !== runSeq || !activeArena) return;
        if (res.success) {
          sound.win();
          celebrateRewards(res);
          await refreshSession();
          if (mySeq !== runSeq) return;
          _showVictoryModal(res, lvl, navigate);
        } else {
          sound.error();
        }
      });
    } catch (err) {
      if (mySeq !== runSeq) return;
      consoleEl.innerHTML = `<span class="console-line-err">${esc(err.message)}</span>`;
      showToast("Ошибка запуска", err.message, "error");
    } finally {
      if (mySeq === runSeq) {
        runBtn.disabled = false;
        runBtn.classList.remove("is-loading");
      }
    }
  });
}

function _showVictoryModal(res, lvl, navigate) {
  const root = document.getElementById("modal-root");
  if (!root) return;
  const stars = [1, 2, 3].map((i) => `<span style="font-size:1.85rem;color:${i <= res.stars ? "var(--warning)" : "var(--text-muted)"};">★</span>`).join("");
  const nextId = res.next_level_id || lvl.next_level_id;
  const r = res.rewards || {};

  root.innerHTML = `
    <div class="modal-backdrop" id="victory-backdrop">
      <div class="modal-card" style="text-align:center;">
        <div style="margin-bottom:8px;">${stars}</div>
        <h2 style="font-size:1.65rem;margin-bottom:6px;">${esc(t("arena.victory"))}</h2>
        <p style="color:var(--text-secondary);margin-bottom:18px;">${esc(t("arena.victorySub"))}</p>

        <div class="grid-3" style="margin-bottom:22px;text-align:center;">
          <div class="panel-subtle">
            <div class="kpi-label">Команд</div>
            <div class="tabular-nums" style="font-size:1.25rem;font-weight:700;">${res.commands_count}</div>
          </div>
          <div class="panel-subtle">
            <div class="kpi-label">XP</div>
            <div class="tabular-nums" style="font-size:1.25rem;font-weight:700;color:var(--cyan);">+${r.xp_awarded || 0}</div>
          </div>
          <div class="panel-subtle">
            <div class="kpi-label">ByteCoins</div>
            <div class="tabular-nums" style="font-size:1.25rem;font-weight:700;color:var(--warning);">+${r.coins_awarded || 0}</div>
          </div>
        </div>

        <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;">
          <button class="btn btn-secondary" id="victory-replay">${esc(t("common.retry"))}</button>
          <a href="/worlds/${lvl.world_id}" data-link class="btn btn-secondary" id="victory-world">К списку миссий</a>
          ${nextId ? `<button class="btn btn-primary" id="victory-next">${esc(t("common.nextLevel"))}</button>` : ""}
        </div>
      </div>
    </div>
  `;

  const close = () => { root.innerHTML = ""; };
  document.getElementById("victory-replay")?.addEventListener("click", close);
  document.getElementById("victory-world")?.addEventListener("click", close);
  document.getElementById("victory-next")?.addEventListener("click", () => {
    close();
    navigate(`/arena/${nextId}`);
  });
  document.getElementById("victory-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "victory-backdrop") close();
  });
}
