import * as CM from "/assets/vendor/codemirror6.mjs";

function insertQuestNewline(view) {
  const { state } = view;
  const main = state.selection.main;
  const line = state.doc.lineAt(main.from);
  const beforeCursor = line.text.slice(0, main.from - line.from);
  const indentMatch = line.text.match(/^ */);
  const baseIndent = indentMatch ? indentMatch[0] : "";
  const extraIndent = beforeCursor.trimEnd().endsWith(":") ? "    " : "";
  const insertText = "\n" + baseIndent + extraIndent;
  const nextPos = main.from + insertText.length;
  view.dispatch({
    changes: { from: main.from, to: main.to, insert: insertText },
    selection: { anchor: nextPos, head: nextPos },
    scrollIntoView: true,
    userEvent: "input",
  });
  return true;
}

export class CodeEditorWrapper {
  constructor(mountEl, initialCode, draftKey) {
    this.mountEl = mountEl;
    this.draftKey = draftKey;
    this.view = null;
    this.textarea = null;
    this.themeComp = new CM.Compartment();

    const saved = draftKey ? localStorage.getItem(draftKey) : null;
    const startValue = saved !== null ? saved : (initialCode || "");
    this.init(startValue);
  }

  _buildTheme() {
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    return CM.EditorView.theme(
      {
        "&": {
          backgroundColor: isLight ? "#F8FAFE" : "#0A0E1C",
          color: isLight ? "#0F172A" : "#F4F6FF",
          fontSize: "14px",
        },
        ".cm-scroller": {
          overflow: "auto",
          fontFamily: "'JetBrains Mono', monospace",
          lineHeight: "1.58",
        },
        ".cm-content": {
          fontFamily: "'JetBrains Mono', monospace",
          whiteSpace: "pre",
          padding: "12px 0",
          minHeight: "260px",
          caretColor: "#22D3EE",
        },
        ".cm-gutters": {
          backgroundColor: isLight ? "#E9EFF9" : "#0F1425",
          color: isLight ? "#64748B" : "#6C7A99",
          borderRight: "1px solid rgba(154,167,194,0.16)",
        },
        ".cm-activeLine": {
          backgroundColor: isLight ? "rgba(79,93,255,0.06)" : "rgba(109,124,255,0.09)",
        },
        "&.cm-focused .cm-cursor": {
          borderLeftColor: "#22D3EE",
        },
        "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground": {
          backgroundColor: isLight ? "rgba(79,93,255,0.18)" : "rgba(34,211,238,0.22)",
        },
      },
      { dark: !isLight }
    );
  }

  init(startValue) {
    this.mountEl.innerHTML = "";
    try {
      const questKeymap = CM.keymap.of([
        { key: "Enter", run: insertQuestNewline, preventDefault: true },
        { key: "Shift-Enter", run: insertQuestNewline, preventDefault: true },
        CM.indentWithTab,
      ]);

      const state = CM.EditorState.create({
        doc: startValue,
        extensions: [
          questKeymap,
          CM.minimalSetup,
          CM.lineNumbers(),
          CM.highlightActiveLineGutter(),
          CM.highlightActiveLine(),
          CM.indentUnit.of("    "),
          this.themeComp.of(this._buildTheme()),
          CM.EditorView.updateListener.of((u) => {
            if (u.docChanged && this.draftKey) {
              localStorage.setItem(this.draftKey, u.state.doc.toString());
            }
          }),
        ],
      });

      this.view = new CM.EditorView({
        state,
        parent: this.mountEl,
      });

      let handledEnterInKeydown = false;
      this.view.contentDOM.addEventListener("keydown", (e) => {
        const isEnter = e.key === "Enter" || e.code === "Enter" || e.code === "NumpadEnter" || e.keyCode === 13;
        if (isEnter && !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing) {
          e.preventDefault();
          e.stopPropagation();
          handledEnterInKeydown = true;
          setTimeout(() => { handledEnterInKeydown = false; }, 0);
          insertQuestNewline(this.view);
        }
      }, { capture: true });

      this.view.contentDOM.addEventListener("beforeinput", (e) => {
        const isNewlineInput =
          e.inputType === "insertParagraph" ||
          e.inputType === "insertLineBreak" ||
          (e.inputType === "insertText" && e.data === "\n");
        if (isNewlineInput) {
          e.preventDefault();
          e.stopPropagation();
          if (!handledEnterInKeydown) {
            insertQuestNewline(this.view);
          }
          handledEnterInKeydown = false;
        }
      }, { capture: true });

      this.mountEl.addEventListener("mousedown", (e) => {
        if (!this.view) return;
        const lines = this.view.contentDOM.querySelectorAll(".cm-line");
        const lastLine = lines.length ? lines[lines.length - 1] : null;
        const clickedBelowLines = Boolean(
          e.target.closest(".cm-content") &&
          lastLine &&
          e.clientY > lastLine.getBoundingClientRect().bottom
        );
        if (!e.target.closest(".cm-editor") || clickedBelowLines) {
          e.preventDefault();
          const endPos = this.view.state.doc.length;
          this.view.dispatch({ selection: { anchor: endPos, head: endPos } });
          this.view.focus();
        }
      });
    } catch {
      const ta = document.createElement("textarea");
      ta.className = "editor-fallback-ta";
      ta.value = startValue;
      ta.spellcheck = false;
      ta.addEventListener("keydown", (e) => {
        if (e.key === "Tab") {
          e.preventDefault();
          const start = ta.selectionStart;
          const end = ta.selectionEnd;
          ta.value = ta.value.slice(0, start) + "    " + ta.value.slice(end);
          ta.selectionStart = ta.selectionEnd = start + 4;
          if (this.draftKey) localStorage.setItem(this.draftKey, ta.value);
        }
      });
      ta.addEventListener("input", () => {
        if (this.draftKey) localStorage.setItem(this.draftKey, ta.value);
      });
      this.mountEl.appendChild(ta);
      this.textarea = ta;
    }
  }

  getValue() {
    if (this.view) return this.view.state.doc.toString();
    return this.textarea ? this.textarea.value : "";
  }

  setValue(text) {
    if (this.draftKey) localStorage.setItem(this.draftKey, text);
    if (this.view) {
      this.view.dispatch({
        changes: { from: 0, to: this.view.state.doc.length, insert: text },
      });
    } else if (this.textarea) {
      this.textarea.value = text;
    }
  }

  undo() {
    if (this.view) CM.undo(this.view);
  }

  redo() {
    if (this.view) CM.redo(this.view);
  }

  formatCode() {
    const lines = this.getValue().replace(/\t/g, "    ").split("\n").map((l) => l.replace(/\s+$/, ""));
    this.setValue(lines.join("\n"));
  }

  destroy() {
    if (this.view) {
      this.view.destroy();
      this.view = null;
    }
  }
}
